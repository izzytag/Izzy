export const CATALOGUE_PHOTO_LIMIT = 4;
export const CATALOGUE_IMAGE_BYTES = 2 * 1024 * 1024;

/** Longest side a processed catalogue photo is allowed to keep. */
export const CATALOGUE_MAX_DIMENSION = 800;

/**
 * Target size for a compressed catalogue photo (~150 KB). Dish cards
 * show ~170-360 px on phone, so 800 px / 150 KB is enough and halves
 * customer QR-menu photo bytes vs the old 1200 px / 300 KB
 * (cleaner-faster audit 2026-12-16). Photos already under this size
 * (and within the dimension cap) are uploaded untouched.
 */
export const CATALOGUE_TARGET_BYTES = 150 * 1024;

/** Logos show at 40-64 px, so they are stored far smaller. */
export const LOGO_MAX_DIMENSION = 256;
export const LOGO_TARGET_BYTES = 30 * 1024;

export type PhotoProcessOptions = {
  maxDimension?: number;
  targetBytes?: number;
};

/** Options for logo/avatar uploads (Profile + onboarding). */
export const LOGO_PHOTO_OPTIONS: PhotoProcessOptions = {
  maxDimension: LOGO_MAX_DIMENSION,
  targetBytes: LOGO_TARGET_BYTES,
};

/** Storage path extension + content type for a processed photo blob. */
export function photoUploadMeta(blob: Blob): { ext: string; contentType: string } {
  if (blob.type === "image/webp") return { ext: "webp", contentType: "image/webp" };
  if (blob.type === "image/png") return { ext: "png", contentType: "image/png" };
  return { ext: "jpg", contentType: "image/jpeg" };
}

/**
 * Catalogue rows Izzy sells: product rows only. Service rows stay in
 * the database but are never shown, counted, or creatable — the
 * storefront, the dashboard list, and analytics all filter through
 * this one check.
 */
export function isCatalogueProduct(link: { kind?: string | null }): boolean {
  return link.kind === "product";
}

export function validateCataloguePhoto(count: number) {
  if (count >= CATALOGUE_PHOTO_LIMIT) return "You can add up to 4 photos per item.";
  return null;
}

const UNREADABLE_PHOTO_ERROR = "This photo couldn't be read — try a JPG or PNG photo.";

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

/**
 * Decode a picked photo file in the browser. Phone photos are often
 * larger than the storage limit or in formats the old uploader rejected
 * outright, so decoding here lets us shrink them instead of refusing.
 * Throws the plain-language unreadable error when the browser cannot
 * decode the file at all (e.g. HEIC in a browser without HEIC support).
 */
async function decodeCatalogueImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, cleanup: () => bitmap.close() };
    } catch {
      try {
        const bitmap = await createImageBitmap(file);
        return { source: bitmap, width: bitmap.width, height: bitmap.height, cleanup: () => bitmap.close() };
      } catch {
        // Fall through to the <img> decoder below.
      }
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, cleanup: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(UNREADABLE_PHOTO_ERROR);
  }
}

/**
 * Prepare a picked photo for upload: decode it, downscale it to at most
 * CATALOGUE_MAX_DIMENSION px on the longest side, and re-encode it as
 * WebP (JPEG fallback where WebP encoding is unsupported) at quality
 * ~0.8, stepping quality — then size — down toward
 * CATALOGUE_TARGET_BYTES. Photos already small enough (under the target
 * size and within the dimension cap) are returned untouched. Any
 * compression failure after a successful decode falls back to the
 * original file so a seller is never blocked; only a photo the browser
 * cannot decode at all (e.g. HEIC without support) still errors.
 */
export async function processCataloguePhoto(file: File, options: PhotoProcessOptions = {}): Promise<Blob> {
  const maxDimension = options.maxDimension ?? CATALOGUE_MAX_DIMENSION;
  const targetBytes = options.targetBytes ?? CATALOGUE_TARGET_BYTES;
  const decoded = await decodeCatalogueImage(file);
  try {
    if (!decoded.width || !decoded.height) throw new Error(UNREADABLE_PHOTO_ERROR);
    const withinCap = Math.max(decoded.width, decoded.height) <= maxDimension;
    if (withinCap && file.size <= targetBytes) return file;
    let scale = Math.min(1, maxDimension / Math.max(decoded.width, decoded.height));
    let quality = 0.8;
    let best: Blob | null = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      const w = Math.max(1, Math.round(decoded.width * scale));
      const h = Math.max(1, Math.round(decoded.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      // Flatten onto white, not black (JPEG fallback has no transparency).
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(decoded.source, 0, 0, w, h);
      let blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (!blob || blob.type !== "image/webp") {
        blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      }
      if (blob) {
        if (!best || blob.size < best.size) best = blob;
        if (blob.size <= targetBytes) return blob.size < file.size ? blob : file;
      }
      if (quality > 0.45) quality = Math.max(0.4, quality - 0.15);
      else scale *= 0.75;
    }
    // Never block the seller: use the smallest encode we got if it beats
    // the original, otherwise the original itself.
    return best && best.size < file.size ? best : file;
  } finally {
    decoded.cleanup();
  }
}
