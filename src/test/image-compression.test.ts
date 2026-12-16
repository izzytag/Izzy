import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CATALOGUE_MAX_DIMENSION,
  CATALOGUE_TARGET_BYTES,
  LOGO_MAX_DIMENSION,
  LOGO_PHOTO_OPTIONS,
  photoUploadMeta,
  processCataloguePhoto,
} from "@/lib/catalogue";

/**
 * Auto image compression: dish photos are capped at 800px and
 * re-encoded (WebP, JPEG fallback) toward ~150 KB before upload;
 * logos at 256px / ~30 KB (cleaner-faster audit 2026-12-16). Small
 * photos pass through untouched; any compression failure falls back
 * to the original file.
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
  it("caps the longest side at 800px and encodes WebP", async () => {
    mockBitmap(4000, 3000);
    const sizes = mockCanvas((cb, type) => cb(new Blob([new Uint8Array(120 * 1024)], { type: type ?? "image/webp" })));
    const out = await processCataloguePhoto(makeFile(3 * 1024 * 1024));
    expect(out.type).toBe("image/webp");
    expect(out.size).toBeLessThanOrEqual(CATALOGUE_TARGET_BYTES);
    expect(sizes[0].w).toBe(CATALOGUE_MAX_DIMENSION);
    expect(sizes[0].h).toBe(600);
  });

  it("skips compression for already-small photos within the cap", async () => {
    mockBitmap(700, 500);
    const createSpy = vi.spyOn(document, "createElement");
    const file = makeFile(100 * 1024);
    const out = await processCataloguePhoto(file);
    expect(out).toBe(file);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("falls back to JPEG when WebP encoding is unsupported", async () => {
    mockBitmap(2400, 1600);
    mockCanvas((cb, type) => {
      // Safari-style: WebP request returns a PNG-typed blob.
      cb(new Blob([new Uint8Array(120 * 1024)], { type: type === "image/webp" ? "image/png" : "image/jpeg" }));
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

describe("logo photo options", () => {
  it("caps logos at 256px", async () => {
    mockBitmap(2000, 2000);
    const sizes = mockCanvas((cb, type) => cb(new Blob([new Uint8Array(20 * 1024)], { type: type ?? "image/webp" })));
    const out = await processCataloguePhoto(makeFile(2 * 1024 * 1024), LOGO_PHOTO_OPTIONS);
    expect(out.type).toBe("image/webp");
    expect(sizes[0].w).toBe(LOGO_MAX_DIMENSION);
    expect(sizes[0].h).toBe(LOGO_MAX_DIMENSION);
  });
});

describe("photoUploadMeta", () => {
  it("maps blob types to storage extension and content type", () => {
    expect(photoUploadMeta(new Blob([], { type: "image/webp" }))).toEqual({ ext: "webp", contentType: "image/webp" });
    expect(photoUploadMeta(new Blob([], { type: "image/jpeg" }))).toEqual({ ext: "jpg", contentType: "image/jpeg" });
    expect(photoUploadMeta(new Blob([], { type: "image/png" }))).toEqual({ ext: "png", contentType: "image/png" });
  });
});
