export const CATALOGUE_PHOTO_LIMIT = 4;
export const CATALOGUE_IMAGE_BYTES = 2 * 1024 * 1024;

/** Longest side a processed catalogue photo is allowed to keep. */
export const CATALOGUE_MAX_DIMENSION = 1200;

/**
 * Target size for a compressed catalogue photo (~150–300 KB). Photos
 * already under this size (and within the dimension cap) are uploaded
 * untouched; larger ones are re-encoded down toward it. Keeps roughly
 * 8x more shops inside the free storage tier and buyer pages fast.
 */
export const CATALOGUE_TARGET_BYTES = 300 * 1024;

/**
 * Longest side of the small copy made only for the AI catalogue draft.
 * Gemini counts image tokens in 768×768 tiles (258 tokens each), so a
 * stored 1200px photo costs ~4 tiles (~1032 tokens) while a 768px copy
 * costs 1 tile (258 tokens) — roughly 4x cheaper per photo, with no
 * visible difference for naming/grouping dishes and products. The
 * stored product photo stays at CATALOGUE_MAX_DIMENSION; only the copy
 * sent to Gemini shrinks.
 */
export const AI_PHOTO_MAX_DIMENSION = 768;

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
export async function processCataloguePhoto(file: File): Promise<Blob> {
  const decoded = await decodeCatalogueImage(file);
  try {
    if (!decoded.width || !decoded.height) throw new Error(UNREADABLE_PHOTO_ERROR);
    const withinCap = Math.max(decoded.width, decoded.height) <= CATALOGUE_MAX_DIMENSION;
    if (withinCap && file.size <= CATALOGUE_TARGET_BYTES) return file;
    let scale = Math.min(1, CATALOGUE_MAX_DIMENSION / Math.max(decoded.width, decoded.height));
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
        if (blob.size <= CATALOGUE_TARGET_BYTES) return blob.size < file.size ? blob : file;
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

/**
 * Make the small copy of a picked photo that is sent to Gemini for the
 * AI catalogue draft: decoded, capped at AI_PHOTO_MAX_DIMENSION px on
 * the longest side, encoded as JPEG (the server declares image/jpeg,
 * and JPEG encodes on every browser). The stored product photo is
 * untouched — this copy exists only to cut Gemini image tokens.
 * Returns null on any failure; the caller then falls back to sending
 * the stored photo URL, exactly as before.
 */
export async function processAiCataloguePhoto(file: File): Promise<Blob | null> {
  let decoded: DecodedImage;
  try {
    decoded = await decodeCatalogueImage(file);
  } catch {
    return null;
  }
  try {
    if (!decoded.width || !decoded.height) return null;
    const scale = Math.min(
      1,
      AI_PHOTO_MAX_DIMENSION / Math.max(decoded.width, decoded.height),
    );
    const w = Math.max(1, Math.round(decoded.width * scale));
    const h = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    // Flatten onto white, not black (JPEG has no transparency).
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(decoded.source, 0, 0, w, h);
    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
  } catch {
    return null;
  } finally {
    decoded.cleanup();
  }
}
