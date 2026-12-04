import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CATALOGUE_IMAGE_BYTES } from "@/lib/catalogue";
import {
  AI_MAX_PHOTOS,
  fetchAiCatalogueGroups,
  fitImagesToBudget,
  type AiCatalogueResult,
  type AiImageInput,
} from "@/lib/ai-catalogue";
import { MENU_CATEGORIES } from "@/lib/shop-type";

/**
 * AI catalogue draft (server function).
 *
 * The browser sends the signed URLs of photos it already uploaded to
 * the `catalogue` bucket plus up to 10 existing product names (style
 * examples). The server fetches those photos, sends them in ONE
 * Gemini request, and returns draft groups (name, category,
 * description — never a price). GEMINI_API_KEY is read from the
 * server environment only; it is never sent to the browser and never
 * committed. Until the key is set in Vercel, this returns
 * `not_configured` and the UI falls back to manual grouping.
 *
 * Photo URLs are accepted only when their origin matches this
 * project's Supabase origin, so the server can never be pointed at
 * arbitrary addresses. The client sends the small AI copies it made
 * at upload time (JPEG, at most 768px — see AI_PHOTO_MAX_DIMENSION
 * in src/lib/catalogue.ts) so Gemini image tokens stay low; photos
 * without an AI copy fall back to the stored photo (at most 1200px,
 * under 2MB each). As many leading
 * photos as fit the total byte budget are sent in the one request —
 * the budget counts RAW bytes, and base64 inflates them by a third,
 * so 12MB raw stays near 16MB on the wire, comfortably under
 * Gemini's 20MB request limit (the old 16MB raw budget could cross
 * it and fail the whole draft) — and any photos beyond the budget
 * stay in the seller's pool for manual grouping instead of failing
 * the whole draft.
 *
 * Time budget: the whole handler — photo fetching plus Gemini
 * attempts — must finish inside the hosting function's limit
 * (60s maxDuration, see nitro.config.ts). The old code allowed
 * 15s of photo fetching plus up to 120s of Gemini waiting, so the
 * platform killed the function mid-request and the seller only ever
 * saw "AI could not build a draft". Now one 55s deadline covers
 * everything and each Gemini attempt gets what is left.
 */

const MAX_TOTAL_BYTES = 12 * 1024 * 1024;
const AI_TOTAL_BUDGET_MS = 55_000;
const PHOTO_FETCH_TIMEOUT_MS = 10_000;

function supabaseOrigin(): string | null {
  const raw = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

async function fetchPhoto(
  url: string,
  origin: string,
  index: number,
): Promise<AiImageInput | null> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    console.error(`AI draft: photo ${index} URL did not parse`);
    return null;
  }
  if (parsed.origin !== origin) {
    console.error(`AI draft: photo ${index} origin ${parsed.origin} is not the Supabase origin`);
    return null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PHOTO_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      console.error(`AI draft: photo ${index} fetch failed with HTTP ${res.status}`);
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > CATALOGUE_IMAGE_BYTES) {
      console.error(`AI draft: photo ${index} size ${buf.length} bytes is unusable`);
      return null;
    }
    return { mimeType: "image/jpeg", base64: buf.toString("base64") };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`AI draft: photo ${index} fetch failed: ${message}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const createAiCatalogueDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { photoUrls?: string[]; existingTitles?: string[]; menuMode?: boolean }) => ({
    photoUrls: Array.isArray(d?.photoUrls)
      ? d.photoUrls.filter((u): u is string => typeof u === "string").slice(0, AI_MAX_PHOTOS)
      : [],
    // Menu shops draft with menu categories (Starters, Main Course…);
    // anything else keeps the product category list.
    menuMode: d?.menuMode === true,
    existingTitles: Array.isArray(d?.existingTitles)
      ? d.existingTitles
          .filter((t): t is string => typeof t === "string")
          .map((t) => t.trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 10)
      : [],
  }))
  .handler(async ({ data }): Promise<AiCatalogueResult> => {
    const startedAt = Date.now();
    const apiKey = process.env["GEMINI_API_KEY"];
    if (!apiKey) return { ok: false, reason: "not_configured" };
    if (data.photoUrls.length === 0) return { ok: false, reason: "invalid" };

    const origin = supabaseOrigin();
    if (!origin) {
      console.error("AI draft: SUPABASE_URL is not set, cannot verify photo URLs");
      return { ok: false, reason: "unavailable", detail: "SUPABASE_URL not set" };
    }

    // Fetch in parallel (order preserved) — fetching up to 20 photos
    // one-by-one added seconds before the Gemini call even started.
    const results = await Promise.all(
      data.photoUrls.map((url, i) => fetchPhoto(url, origin, i)),
    );
    const fetched: AiImageInput[] = [];
    for (const img of results) {
      // All-or-nothing: photo indexes in the AI reply must line up
      // with the seller's list, so a missing photo in the middle
      // would shift every later index. The failing photo is logged
      // by fetchPhoto above.
      if (!img) {
        return {
          ok: false,
          reason: "unavailable",
          detail: "a photo could not be fetched from storage",
        };
      }
      fetched.push(img);
    }

    return fetchAiCatalogueGroups({
      apiKey,
      images: fitImagesToBudget(fetched, MAX_TOTAL_BYTES),
      existingTitles: data.existingTitles,
      ...(data.menuMode ? { categories: MENU_CATEGORIES } : {}),
      deadlineAt: startedAt + AI_TOTAL_BUDGET_MS,
    });
  });
