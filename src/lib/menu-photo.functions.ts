import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CATALOGUE_IMAGE_BYTES } from "@/lib/catalogue";
import type { AiImageInput } from "@/lib/ai-catalogue";
import {
  fetchMenuPhotoDraft,
  MENU_PHOTO_MAX,
  type MenuPhotoResult,
} from "@/lib/menu-photo";

/**
 * Photo se Menu server function: the browser uploads 1–4 menu-card
 * photos to the catalogue bucket and sends the signed URLs; the
 * server fetches them (Supabase origin only, same guard as the AI
 * catalogue) and asks Gemini to read the printed menu. GEMINI_API_KEY
 * stays server-side; without it the UI offers manual entry + sample.
 */
const AI_TOTAL_BUDGET_MS = 55_000;

function supabaseOrigin(): string | null {
  const raw = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}


const AI_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Only the caller's own catalogue uploads may be fetched. */
function ownCataloguePath(parsed: URL, userId: string): boolean {
  const prefix = `/storage/v1/object/sign/catalogue/${userId}/`;
  return parsed.pathname.startsWith(prefix) && parsed.pathname.length > prefix.length;
}

async function readCapped(res: Response, cap: number): Promise<Buffer | null> {
  const declared = Number(res.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > cap) return null;
  if (!res.body) return null;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > cap) { await reader.cancel().catch(() => {}); return null; }
    chunks.push(value);
  }
  return total === 0 ? null : Buffer.concat(chunks);
}

async function fetchPhoto(url: string, origin: string, userId: string): Promise<AiImageInput | null> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.origin !== origin || !ownCataloguePath(parsed, userId)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, { signal: controller.signal, redirect: "error" });
    if (!res.ok) return null;
    const mimeType = (res.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
    if (!AI_IMAGE_MIME.has(mimeType)) return null;
    const buf = await readCapped(res, CATALOGUE_IMAGE_BYTES);
    if (!buf) return null;
    return { mimeType, base64: buf.toString("base64") };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const createMenuFromPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { photoUrls?: string[] }) => ({
    photoUrls: Array.isArray(d?.photoUrls)
      ? d.photoUrls.filter((u): u is string => typeof u === "string").slice(0, MENU_PHOTO_MAX)
      : [],
  }))
  .handler(async ({ context, data }): Promise<MenuPhotoResult> => {
    const startedAt = Date.now();
    const apiKey = process.env["GEMINI_API_KEY"];
    if (!apiKey) return { ok: false, reason: "not_configured" };
    if (data.photoUrls.length === 0) return { ok: false, reason: "invalid" };
    const origin = supabaseOrigin();
    if (!origin)
      return { ok: false, reason: "unavailable", detail: "SUPABASE_URL not set" };
    const fetched = await Promise.all(
      data.photoUrls.map((url) => fetchPhoto(url, origin, context.userId)),
    );
    const images: AiImageInput[] = [];
    for (const img of fetched) {
      if (!img)
        return {
          ok: false,
          reason: "unavailable",
          detail: "a menu photo could not be fetched from storage",
        };
      images.push(img);
    }
    return fetchMenuPhotoDraft({
      apiKey,
      images,
      deadlineAt: startedAt + AI_TOTAL_BUDGET_MS,
    });
  });
