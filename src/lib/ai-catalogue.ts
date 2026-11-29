import { CATALOGUE_PHOTO_LIMIT } from "@/lib/catalogue";
import { PRODUCT_CATEGORIES } from "@/lib/product-categories";

/**
 * AI catalogue draft — pure helpers (prompt, response parsing, and the
 * Gemini request with an injectable fetch so tests never touch the
 * network). The TanStack server function in ai-catalogue.functions.ts
 * wraps this with auth, env and photo fetching.
 *
 * Rules that never change:
 * - AI groups photos, suggests a name, a category (from
 *   PRODUCT_CATEGORIES) and a short description. It NEVER suggests a
 *   price — every draft starts with an empty price the seller fills.
 * - Every failure (no key, HTTP error, timeout, malformed JSON) is a
 *   typed result, so the UI falls back to manual grouping with an
 *   honest message instead of breaking the bulk flow.
 */

/**
 * Pinned Gemini models, tried in order. The "gemini-flash-latest"
 * alias tracks the newest Flash model — exactly the one under peak
 * demand (production saw HTTP 503 "high demand" and >120s hangs on
 * 2026-11-29). Pinned stable models have separate capacity, and the
 * second entry is the fallback when the first is busy or missing.
 */
export const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"] as const;

/** HTTP statuses worth retrying on the next model (busy / missing). */
const GEMINI_RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

export const AI_MAX_PHOTOS = 20;
export const AI_TITLE_MAX = 80;
export const AI_DESCRIPTION_MAX = 4000;
export const AI_CATEGORY_MAX = 60;

export type AiDraftGroup = {
  /** Indexes into the photo list sent to the AI, 0-based. */
  photoIndexes: number[];
  title: string;
  description: string;
  category: string;
};

export type AiCatalogueResult =
  | { ok: true; groups: AiDraftGroup[] }
  | { ok: false; reason: "not_configured" | "unavailable" | "invalid" };

export type AiImageInput = { mimeType: string; base64: string };

/** Decoded byte length of base64 data. */
export function base64ByteLength(base64: string): number {
  return Math.floor((base64.length * 3) / 4);
}

/**
 * The leading photos (in order) whose combined size fits the byte
 * budget. Photos beyond the budget are not sent to AI — they stay in
 * the seller's pool for manual grouping, and because the kept photos
 * are a strict prefix, the indexes in the AI reply still line up
 * with the seller's photo list. The first photo is always included
 * when there is one: every photo is already capped well under the
 * budget by the per-photo size limit.
 */
export function fitImagesToBudget(images: AiImageInput[], maxTotalBytes: number): AiImageInput[] {
  const fitted: AiImageInput[] = [];
  let totalBytes = 0;
  for (const img of images) {
    const bytes = base64ByteLength(img.base64);
    if (fitted.length > 0 && totalBytes + bytes > maxTotalBytes) break;
    totalBytes += bytes;
    fitted.push(img);
  }
  return fitted;
}

/**
 * The instruction sent with the photos. The seller's existing product
 * names are included as style examples so suggestions match how this
 * shop already names things (Phase 2 learning, no training cost).
 */
export function buildAiPrompt(photoCount: number, existingTitles: string[]): string {
  const examples = existingTitles
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 10);
  const lines = [
    `You are preparing a draft product catalogue for a small online shop in India.`,
    `You are given ${photoCount} product photos, numbered 0 to ${photoCount - 1} in the order attached.`,
    ``,
    `Task:`,
    `1. Group photos that show the SAME product (different angles or close-ups of one item belong in one group). Each group holds at most ${CATALOGUE_PHOTO_LIMIT} photos. Every photo must appear in exactly one group.`,
    `2. For each group, suggest:`,
    `   - "title": a short, clear product name (max ${AI_TITLE_MAX} characters).`,
    `   - "category": exactly one of: ${PRODUCT_CATEGORIES.join(", ")}.`,
    `   - "description": one or two plain sentences describing what is visible (max 300 characters). Do not invent sizes, materials, ingredients or prices you cannot see.`,
    `3. NEVER suggest a price. There is no price field.`,
  ];
  if (examples.length > 0) {
    lines.push(
      ``,
      `This shop already sells products named like these — match this naming style:`,
      ...examples.map((t) => `- ${t}`),
    );
  }
  lines.push(
    ``,
    `Reply with ONLY a JSON object in exactly this shape, no other text:`,
    `{"groups":[{"photoIndexes":[0,1],"title":"...","category":"...","description":"..."}]}`,
  );
  return lines.join("\n");
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function cleanText(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

/**
 * Parse and validate the model's JSON reply. Returns null on anything
 * unusable: not JSON, wrong shape, photo indexes out of range or
 * repeated, a group over the photo limit, or a group with no name.
 * Categories outside PRODUCT_CATEGORIES become "Other". Photos the
 * model forgot are left ungrouped (the seller groups them manually) —
 * they are never silently dropped from the seller's pool.
 */
export function parseAiCatalogueResponse(text: string, photoCount: number): AiDraftGroup[] | null {
  let parsed: unknown;
  try {
    // Tolerate a code fence around the JSON, nothing else.
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    parsed = JSON.parse(cleaned);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || !Array.isArray(parsed["groups"]) || (parsed["groups"] as unknown[]).length === 0) return null;

  const used = new Set<number>();
  const groups: AiDraftGroup[] = [];
  for (const raw of parsed["groups"] as unknown[]) {
    if (!isRecord(raw) || !Array.isArray(raw["photoIndexes"])) return null;
    const indexes: number[] = [];
    for (const idx of raw["photoIndexes"] as unknown[]) {
      if (typeof idx !== "number" || !Number.isInteger(idx) || idx < 0 || idx >= photoCount) return null;
      if (used.has(idx)) return null;
      used.add(idx);
      indexes.push(idx);
    }
    if (indexes.length === 0 || indexes.length > CATALOGUE_PHOTO_LIMIT) return null;
    const title = cleanText(raw["title"], AI_TITLE_MAX);
    if (!title) return null;
    const categoryRaw = cleanText(raw["category"], AI_CATEGORY_MAX);
    const category = (PRODUCT_CATEGORIES as readonly string[]).includes(categoryRaw)
      ? categoryRaw
      : "Other";
    groups.push({
      photoIndexes: indexes,
      title,
      description: cleanText(raw["description"], AI_DESCRIPTION_MAX),
      category,
    });
  }
  return groups;
}

/** Extract the text part from a Gemini generateContent response body. */
export function extractGeminiText(body: unknown): string | null {
  if (!isRecord(body) || !Array.isArray(body["candidates"])) return null;
  const first = (body["candidates"] as unknown[])[0];
  if (!isRecord(first) || !isRecord(first["content"]) || !Array.isArray((first["content"] as Record<string, unknown>)["parts"])) return null;
  const texts = ((first["content"] as Record<string, unknown>)["parts"] as unknown[])
    .filter(isRecord)
    .map((p) => (typeof p["text"] === "string" ? (p["text"] as string) : ""))
    .filter(Boolean);
  return texts.length ? texts.join("") : null;
}

type FetchImpl = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * One Gemini request with every photo attached. `fetchImpl` and
 * `apiKey` are injected so tests run offline with no real key.
 * Any failure returns a typed result — this function never throws.
 */
export async function fetchAiCatalogueGroups(args: {
  apiKey: string | undefined;
  images: AiImageInput[];
  existingTitles: string[];
  fetchImpl?: FetchImpl;
  timeoutMs?: number;
}): Promise<AiCatalogueResult> {
  const { apiKey, images, existingTitles } = args;
  if (!apiKey) return { ok: false, reason: "not_configured" };
  if (images.length === 0 || images.length > AI_MAX_PHOTOS) return { ok: false, reason: "invalid" };

  const fetchImpl = args.fetchImpl ?? fetch;
  // Multi-photo vision requests regularly take 30–60s, so each model
  // attempt gets 60s. If a model is overloaded (HTTP 503 "high
  // demand", seen in production 2026-11-29) or never answers, the
  // next pinned model is tried instead of failing the whole draft.
  const timeoutMs = args.timeoutMs ?? 60_000;
  const requestBody = JSON.stringify({
    contents: [
      {
        parts: [
          { text: buildAiPrompt(images.length, existingTitles) },
          ...images.map((img) => ({
            inlineData: { mimeType: img.mimeType, data: img.base64 },
          })),
        ],
      },
    ],
    generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
  });

  for (const model of GEMINI_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          signal: controller.signal,
          body: requestBody,
        },
      );
      if (!res.ok) {
        // Log the model, status + Google's error message (never the
        // key) so a failed draft is diagnosable from the server logs
        // instead of being swallowed silently.
        const detail = await res.text().catch(() => "");
        console.error(
          `Gemini draft request failed (${model}): HTTP ${res.status} ${detail.slice(0, 300)}`,
        );
        if (!GEMINI_RETRYABLE_STATUSES.has(res.status)) {
          return { ok: false, reason: "unavailable" };
        }
        continue;
      }
      const body: unknown = await res.json().catch(() => null);
      const text = extractGeminiText(body);
      if (!text) return { ok: false, reason: "invalid" };
      const groups = parseAiCatalogueResponse(text, images.length);
      if (!groups) return { ok: false, reason: "invalid" };
      return { ok: true, groups };
    } catch (err) {
      // Timeout (our abort) or network failure — log it too, then
      // fall through to the next model.
      const message = err instanceof Error ? err.message : String(err);
      console.error(`Gemini draft request failed (${model}): ${message}`);
      continue;
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, reason: "unavailable" };
}
