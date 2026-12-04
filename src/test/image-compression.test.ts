import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_PHOTO_MAX_DIMENSION,
  CATALOGUE_MAX_DIMENSION,
  CATALOGUE_TARGET_BYTES,
  photoUploadMeta,
  processAiCataloguePhoto,
  processCataloguePhoto,
} from "@/lib/catalogue";

/**
 * Auto image compression (2026-12-03): photos are capped at 1200px and
 * re-encoded (WebP, JPEG fallback) toward ~300 KB before upload, so
 * roughly 8x more shops fit in free storage. Small photos pass through
 * untouched; any compression failure falls back to the original file.
 */

function makeFile(bytes: number, type = "image/jpeg"): File {
  return new File([new Uint8Array(bytes)], "photo.jpg", { type });
}

function mockBitmap(width: number, height: number) {
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width, height, close: vi.fn() })));
}

type ToBlobImpl = (cb: (b: Blob | null) => void, type?: string, quality?: number) => void;

function mockCanvas(toBlob: ToBlobImpl, getContext: () => unknown = () => ({ fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() })) {
  const sizes: Array<{ w: number; h: number }> = [];
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    if (tag !== "canvas") throw new Error(`unexpected createElement ${tag}`);
    const canvas: { width: number; height: number; getContext: () => unknown; toBlob: ToBlobImpl } = {
      width: 0,
      height: 0,
      getContext,
      toBlob: (cb, type, quality) => {
        sizes.push({ w: canvas.width, h: canvas.height });
        toBlob(cb, type, quality);
      },
    };
    return canvas;
  }) as typeof document.createElement);
  return sizes;
}

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("processCataloguePhoto compression", () => {
  it("caps the longest side at 1200px and encodes WebP", async () => {
    mockBitmap(4000, 3000);
    const sizes = mockCanvas((cb, type) => cb(new Blob([new Uint8Array(200 * 1024)], { type: type ?? "image/webp" })));
    const out = await processCataloguePhoto(makeFile(3 * 1024 * 1024));
    expect(out.type).toBe("image/webp");
    expect(out.size).toBeLessThanOrEqual(CATALOGUE_TARGET_BYTES);
    expect(sizes[0].w).toBe(CATALOGUE_MAX_DIMENSION);
    expect(sizes[0].h).toBe(900);
  });

  it("skips compression for already-small photos within the cap", async () => {
    mockBitmap(1000, 800);
    const createSpy = vi.spyOn(document, "createElement");
    const file = makeFile(200 * 1024);
    const out = await processCataloguePhoto(file);
    expect(out).toBe(file);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("falls back to JPEG when WebP encoding is unsupported", async () => {
    mockBitmap(2400, 1600);
    mockCanvas((cb, type) => {
      // Safari-style: WebP request returns a PNG-typed blob.
      cb(new Blob([new Uint8Array(180 * 1024)], { type: type === "image/webp" ? "image/png" : "image/jpeg" }));
    });
    const out = await processCataloguePhoto(makeFile(2 * 1024 * 1024));
    expect(out.type).toBe("image/jpeg");
  });

  it("falls back to the original file when canvas is unavailable", async () => {
    mockBitmap(3000, 2000);
    mockCanvas((cb) => cb(null), () => null);
    const file = makeFile(2 * 1024 * 1024);
    const out = await processCataloguePhoto(file);
    expect(out).toBe(file);
  });

  it("falls back to the original file when every encode fails", async () => {
    mockBitmap(3000, 2000);
    mockCanvas((cb) => cb(null));
    const file = makeFile(2 * 1024 * 1024);
    const out = await processCataloguePhoto(file);
    expect(out).toBe(file);
  });

  it("keeps the original when compression would make it bigger", async () => {
    mockBitmap(1500, 1500);
    mockCanvas((cb, type) => cb(new Blob([new Uint8Array(900 * 1024)], { type: type ?? "image/webp" })));
    const file = makeFile(400 * 1024);
    const out = await processCataloguePhoto(file);
    expect(out).toBe(file);
  });
});

describe("processAiCataloguePhoto (small copy for Gemini only)", () => {
  it("caps the longest side at 768px and encodes JPEG", async () => {
    mockBitmap(4000, 3000);
    const sizes = mockCanvas((cb, type) => cb(new Blob([new Uint8Array(90 * 1024)], { type: type ?? "image/jpeg" })));
    const out = await processAiCataloguePhoto(makeFile(3 * 1024 * 1024));
    expect(out?.type).toBe("image/jpeg");
    expect(sizes[0].w).toBe(AI_PHOTO_MAX_DIMENSION);
    expect(sizes[0].h).toBe(576);
  });

  it("keeps small photos at their own size (no upscale)", async () => {
    mockBitmap(600, 400);
    const sizes = mockCanvas((cb, type) => cb(new Blob([new Uint8Array(40 * 1024)], { type: type ?? "image/jpeg" })));
    const out = await processAiCataloguePhoto(makeFile(120 * 1024));
    expect(out?.type).toBe("image/jpeg");
    expect(sizes[0].w).toBe(600);
    expect(sizes[0].h).toBe(400);
  });

  it("returns null when canvas is unavailable (caller falls back to the stored photo)", async () => {
    mockBitmap(3000, 2000);
    mockCanvas((cb) => cb(null), () => null);
    const out = await processAiCataloguePhoto(makeFile(2 * 1024 * 1024));
    expect(out).toBeNull();
  });

  it("returns null when the encode fails", async () => {
    mockBitmap(3000, 2000);
    mockCanvas((cb) => cb(null));
    const out = await processAiCataloguePhoto(makeFile(2 * 1024 * 1024));
    expect(out).toBeNull();
  });
});

describe("photoUploadMeta", () => {
  it("maps blob types to storage extension and content type", () => {
    expect(photoUploadMeta(new Blob([], { type: "image/webp" }))).toEqual({ ext: "webp", contentType: "image/webp" });
    expect(photoUploadMeta(new Blob([], { type: "image/jpeg" }))).toEqual({ ext: "jpg", contentType: "image/jpeg" });
    expect(photoUploadMeta(new Blob([], { type: "image/png" }))).toEqual({ ext: "png", contentType: "image/png" });
  });
});
