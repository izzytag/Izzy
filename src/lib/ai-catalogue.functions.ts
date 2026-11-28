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
 * arbitrary addresses. Photos arrive already processed by the client
 * pipeline (JPEG, at most 1600px, under 2MB each). As many leading
 * photos as fit the total byte budget are sent in the one request —
 * the budget counts RAW bytes, and base64 inflates them by a third,
 * so 12MB raw stays near 16MB on the wire, comfortably under
 * Gemini's 20MB request limit (the old 16MB raw budget could cross
 * it and fail the whole draft) — and any photos beyond the budget
 * stay in the seller's pool for manual grouping instead of failing
 * the whole draft.
 */

const MAX_TOTAL_BYTES = 12 * 1024 * 1024;

function supabaseOrigin(): string | null {
  const raw = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

async function fetchPhoto(url: string, origin: string): Promise<AiImageInput | null> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.origin !== origin) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > CATALOGUE_IMAGE_BYTES) return null;
    return { mimeType: "image/jpeg", base64: buf.toString("base64") };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const createAiCatalogueDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { photoUrls?: string[]; existingTitles?: string[] }) => ({
    photoUrls: Array.isArray(d?.photoUrls)
      ? d.photoUrls.filter((u): u is string => typeof u === "string").slice(0, AI_MAX_PHOTOS)
      : [],
    existingTitles: Array.isArray(d?.existingTitles)
      ? d.existingTitles
          .filter((t): t is string => typeof t === "string")
          .map((t) => t.trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 10)
      : [],
  }))
  .handler(async ({ data }): Promise<AiCatalogueResult> => {
    const apiKey = process.env["GEMINI_API_KEY"];
    if (!apiKey) return { ok: false, reason: "not_configured" };
    if (data.photoUrls.length === 0) return { ok: false, reason: "invalid" };

    const origin = supabaseOrigin();
    if (!origin) return { ok: false, reason: "unavailable" };

    // Fetch in parallel (order preserved) — fetching up to 20 photos
    // one-by-one added seconds before the Gemini call even started.
    const results = await Promise.all(data.photoUrls.map((url) => fetchPhoto(url, origin)));
    const fetched: AiImageInput[] = [];
    for (const img of results) {
      if (!img) return { ok: false, reason: "unavailable" };
      fetched.push(img);
    }

    return fetchAiCatalogueGroups({
      apiKey,
      images: fitImagesToBudget(fetched, MAX_TOTAL_BYTES),
      existingTitles: data.existingTitles,
    });
  });
