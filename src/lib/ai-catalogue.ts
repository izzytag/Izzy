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
 * Pinned Gemini models, tried in order — the fast lite model first
 * (this task is grouping + naming, and the whole server call must
 * finish inside the hosting function's time limit), the full Flash
 * model as fallback.
 *
 * Model history (why these two, checked 2026-12-03): the previous
 * pair was dead. `gemini-2.0-flash` shut down on 2026-06-01, so the
 * fallback always 404'd. `gemini-2.5-flash` was deprecated on
 * 2026-11-02 (existing projects only; requests auto-route to
 * `gemini-3.5-flash-lite` from 2026-12-01), so a new API project
 * could not rely on it either. `gemini-3.5-flash-lite` is Google's
 * listed replacement for 2.5-flash and `gemini-3.5-flash` has no
 * shutdown date. When Google retires these, update this list — a
 * retired model fails every draft with HTTP 404.
 *
 * Cost update (2026-12-04): the chain now leads with
 * `gemini-3.1-flash-lite` — the cheapest current general model
 * ($0.25/$1.50 per 1M input/output tokens vs 3.5 Flash-Lite's
 * $0.30/$2.50; free tier available; earliest shutdown 2027-05-07,
 * with 3.5 Flash-Lite as its named replacement). 3.5 Flash-Lite
 * stays as the fallback. Both are Gemini 3 models, so the
 * `thinkingLevel` config and the HTTP 400 retry-without-thinking
 * path apply unchanged.
 */
export const GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"] as const;

/** HTTP statuses worth retrying on the next model (busy / missing). */
const GEMINI_RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);

/** Statuses that mean "Google is busy" rather than "request is bad". */
const GEMINI_BUSY_STATUSES = new Set([429, 500, 502, 503, 504]);

/**
 * Per-attempt cap. A multi-photo vision request usually answers in
 * 5–25s with thinking turned down; 30s leaves room for a second
 * model attempt inside the server function's overall budget (the
 * caller passes `deadlineAt`).
 */
export const AI_ATTEMPT_TIMEOUT_MS = 30_000;

/** Don't start a model attempt with less than this much budget left. */
const AI_MIN_ATTEMPT_MS = 8_000;

/**
 * Generous output cap: 20 photos produce at most ~20 small groups
 * (a few thousand tokens of JSON). The old code set no cap, so a
 * thinking model's reasoning tokens could eat the default budget
 * and truncate the JSON mid-reply.
 */
export const AI_MAX_OUTPUT_TOKENS = 16_384;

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

export type AiFailureReason =
  | "not_configured"
  | "unavailable"
  | "invalid"
  | "busy"
  | "timeout";

export type AiCatalogueResult =
  | { ok: true; groups: AiDraftGroup[] }
  | {
      ok: false;
      reason: AiFailureReason;
      /** Short technical detail for logs/console — never shown to sellers. */
      detail?: string;
    };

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
export function buildAiPrompt(
  photoCount: number,
  existingTitles: string[],
  categories: readonly string[] = PRODUCT_CATEGORIES,
): string {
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
    `   - "category": exactly one of: ${categories.join(", ")}.`,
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

/**
 * Structured-output schema sent with every request, so the reply
 * shape (integer photo indexes, a real category, all fields present)
 * is enforced by the API instead of hoped for in the prompt. The
 * parser below still validates everything — the schema is a seat
 * belt, not a substitute for checks.
 */
export function aiResponseSchema(categories: readonly string[] = PRODUCT_CATEGORIES) {
  return {
    type: "object",
    properties: {
      groups: {
        type: "array",
        items: {
          type: "object",
          properties: {
            photoIndexes: { type: "array", items: { type: "integer" } },
            title: { type: "string" },
            category: { type: "string", enum: [...categories] },
            description: { type: "string" },
          },
          required: ["photoIndexes", "title", "category", "description"],
        },
      },
    },
    required: ["groups"],
  } as const;
}

export const AI_RESPONSE_SCHEMA = aiResponseSchema();

/**
 * Turn model "thinking" down for this task: grouping photos needs
 * eyes, not chain-of-thought, and thinking is what made replies
 * slow (and, on 2.5 models, able to truncate the JSON). Gemini 3
 * models take `thinkingLevel`; Gemini 2.5 models take
 * `thinkingBudget`. Unknown families get no thinking config.
 */
export function thinkingConfigFor(model: string): Record<string, unknown> | undefined {
  if (/^gemini-3/.test(model)) return { thinkingLevel: "minimal" };
  if (/^gemini-2\.5/.test(model)) return { thinkingBudget: 0 };
  return undefined;
}

/** The JSON request body for one model attempt. Exported for tests. */
export function buildGeminiRequestBody(args: {
  model: string;
  images: AiImageInput[];
  existingTitles: string[];
  /** Category list the AI must pick from (menu shops pass menu categories). */
  categories?: readonly string[];
  /** False retries a model without its thinking config (see caller). */
  withThinking?: boolean;
}): string {
  const categories = args.categories ?? PRODUCT_CATEGORIES;
  const thinking =
    args.withThinking === false ? undefined : thinkingConfigFor(args.model);
  return JSON.stringify({
    contents: [
      {
        parts: [
          { text: buildAiPrompt(args.images.length, args.existingTitles, categories) },
          ...args.images.map((img) => ({
            inlineData: { mimeType: img.mimeType, data: img.base64 },
          })),
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: aiResponseSchema(categories),
      maxOutputTokens: AI_MAX_OUTPUT_TOKENS,
      ...(thinking ? { thinkingConfig: thinking } : {}),
    },
  });
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function cleanText(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

/** A photo index as the model might send it: 2, "2", or junk. */
function coerceIndex(v: unknown): number | null {
  if (typeof v === "number" && Number.isInteger(v)) return v;
  if (typeof v === "string" && /^\d+$/.test(v.trim())) return Number(v.trim());
  return null;
}

/**
 * Parse and validate the model's JSON reply. Deliberately forgiving:
 * one bad group must not kill the whole draft (the old strict parser
 * rejected everything if a single index repeated, a group held 5
 * photos, or one title was empty — with 20 photos that made failure
 * the common case). Bad indexes are skipped, groups are trimmed to
 * the photo limit, nameless/empty groups are dropped, and photos the
 * model forgot stay ungrouped for manual grouping. Returns null only
 * when nothing usable remains: not JSON, wrong shape, or zero valid
 * groups. Categories outside the given list become "Other" when the
 * list has one, otherwise no category (the seller picks one).
 */
export function parseAiCatalogueResponse(
  text: string,
  photoCount: number,
  categories: readonly string[] = PRODUCT_CATEGORIES,
): AiDraftGroup[] | null {
  let parsed: unknown;
  try {
    // Tolerate a code fence around the JSON, nothing else.
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    parsed = JSON.parse(cleaned);
  } catch {
    return null;
  }
  // The schema asks for {"groups":[...]}; tolerate a bare array too.
  const rawGroups = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed["groups"])
      ? (parsed["groups"] as unknown[])
      : null;
  if (!rawGroups || rawGroups.length === 0) return null;

  const used = new Set<number>();
  const groups: AiDraftGroup[] = [];
  for (const raw of rawGroups) {
    if (!isRecord(raw) || !Array.isArray(raw["photoIndexes"])) continue;
    const title = cleanText(raw["title"], AI_TITLE_MAX);
    if (!title) continue;
    const indexes: number[] = [];
    for (const rawIdx of raw["photoIndexes"] as unknown[]) {
      const idx = coerceIndex(rawIdx);
      if (idx === null || idx < 0 || idx >= photoCount || used.has(idx)) continue;
      used.add(idx);
      indexes.push(idx);
      if (indexes.length >= CATALOGUE_PHOTO_LIMIT) break;
    }
    if (indexes.length === 0) continue;
    const categoryRaw = cleanText(raw["category"], AI_CATEGORY_MAX);
    const category = categories.includes(categoryRaw)
      ? categoryRaw
      : categories.includes("Other")
        ? "Other"
        : "";
    groups.push({
      photoIndexes: indexes,
      title,
      description: cleanText(raw["description"], AI_DESCRIPTION_MAX),
      category,
    });
  }
  return groups.length > 0 ? groups : null;
}

/** Finish reasons that mean "no usable answer" even if text exists. */
const GEMINI_BLOCKED_FINISH_REASONS = new Set([
  "SAFETY",
  "RECITATION",
  "PROHIBITED_CONTENT",
  "BLOCKLIST",
  "SPII",
]);

/**
 * Why a Gemini response body carries no usable draft, in one short
 * string for logs — or null when the body looks fine. Covers prompt
 * blocks and abnormal finish reasons (MAX_TOKENS included: a
 * truncated reply is a failure worth naming).
 */
export function geminiFailureDetail(body: unknown): string | null {
  if (!isRecord(body)) return "response was not a JSON object";
  const feedback = body["promptFeedback"];
  if (isRecord(feedback) && typeof feedback["blockReason"] === "string") {
    return `prompt blocked: ${feedback["blockReason"] as string}`;
  }
  if (!Array.isArray(body["candidates"]) || (body["candidates"] as unknown[]).length === 0) {
    return "response had no candidates";
  }
  const first = (body["candidates"] as unknown[])[0];
  if (isRecord(first) && typeof first["finishReason"] === "string") {
    const reason = first["finishReason"] as string;
    if (reason !== "STOP") return `finishReason: ${reason}`;
  }
  return null;
}

/** Extract the text part from a Gemini generateContent response body. */
export function extractGeminiText(body: unknown): string | null {
  if (!isRecord(body) || !Array.isArray(body["candidates"])) return null;
  const feedback = body["promptFeedback"];
  if (isRecord(feedback) && typeof feedback["blockReason"] === "string") return null;
  const first = (body["candidates"] as unknown[])[0];
  if (!isRecord(first)) return null;
  if (
    typeof first["finishReason"] === "string" &&
    GEMINI_BLOCKED_FINISH_REASONS.has(first["finishReason"] as string)
  ) {
    return null;
  }
  if (!isRecord(first["content"]) || !Array.isArray((first["content"] as Record<string, unknown>)["parts"])) return null;
  const texts = ((first["content"] as Record<string, unknown>)["parts"] as unknown[])
    .filter(isRecord)
    // Thinking parts are reasoning, not the answer — never parse them.
    .filter((p) => p["thought"] !== true)
    .map((p) => (typeof p["text"] === "string" ? (p["text"] as string) : ""))
    .filter(Boolean);
  return texts.length ? texts.join("") : null;
}

type FetchImpl = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * One Gemini request with every photo attached, falling back across
 * the pinned models inside an overall time budget. `fetchImpl` and
 * `apiKey` are injected so tests run offline with no real key.
 * Any failure returns a typed result — this function never throws.
 *
 * Time budget: the caller (server function) passes `deadlineAt`
 * (epoch ms) so the whole draft — photo fetching plus model attempts
 * — finishes inside the hosting function's limit instead of being
 * killed mid-request. Each attempt gets at most `timeoutMs`
 * (default 30s) and never more than the time left.
 */
export async function fetchAiCatalogueGroups(args: {
  apiKey: string | undefined;
  images: AiImageInput[];
  existingTitles: string[];
  /** Category list the AI must pick from (menu shops pass menu categories). */
  categories?: readonly string[];
  fetchImpl?: FetchImpl;
  timeoutMs?: number;
  deadlineAt?: number;
}): Promise<AiCatalogueResult> {
  const { apiKey, images, existingTitles } = args;
  const categories = args.categories ?? PRODUCT_CATEGORIES;
  if (!apiKey) return { ok: false, reason: "not_configured" };
  if (images.length === 0 || images.length > AI_MAX_PHOTOS) return { ok: false, reason: "invalid" };

  const fetchImpl = args.fetchImpl ?? fetch;
  const attemptCapMs = args.timeoutMs ?? AI_ATTEMPT_TIMEOUT_MS;
  const deadlineAt = args.deadlineAt ?? Number.POSITIVE_INFINITY;
  const payloadKb = Math.round(
    images.reduce((sum, img) => sum + img.base64.length, 0) / 1024,
  );

  let lastFailure: { reason: AiFailureReason; detail: string } = {
    reason: "unavailable",
    detail: "no model attempt ran",
  };

  for (const model of GEMINI_MODELS) {
    // A model may need one retry without its thinking config if the
    // API rejects that field (HTTP 400) — cheap insurance against
    // per-model config differences.
    for (const withThinking of [true, false]) {
      const remainingMs = deadlineAt - Date.now();
      if (remainingMs < AI_MIN_ATTEMPT_MS) {
        lastFailure = {
          reason: "timeout",
          detail: `time budget exhausted before ${model} could answer`,
        };
        return { ok: false, ...lastFailure };
      }
      const timeoutMs = Math.min(attemptCapMs, remainingMs);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const startedAt = Date.now();
      try {
        const res = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            signal: controller.signal,
            body: buildGeminiRequestBody({ model, images, existingTitles, categories, withThinking }),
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
          if (res.status === 400 && withThinking && thinkingConfigFor(model)) {
            // Possibly the thinking config — retry this model once
            // without it before giving up on the model.
            continue;
          }
          lastFailure = {
            reason: GEMINI_BUSY_STATUSES.has(res.status) ? "busy" : "unavailable",
            detail: `${model} HTTP ${res.status}: ${detail.slice(0, 200)}`,
          };
          if (!GEMINI_RETRYABLE_STATUSES.has(res.status)) {
            return { ok: false, ...lastFailure };
          }
          break; // next model
        }
        const body: unknown = await res.json().catch(() => null);
        const text = extractGeminiText(body);
        if (!text) {
          const why = geminiFailureDetail(body) ?? "no text in response";
          console.error(`Gemini draft request failed (${model}): ${why}`);
          return { ok: false, reason: "invalid", detail: `${model}: ${why}` };
        }
        const groups = parseAiCatalogueResponse(text, images.length, categories);
        if (!groups) {
          const why = geminiFailureDetail(body) ?? "reply did not parse";
          console.error(
            `Gemini draft request failed (${model}): unusable reply (${why}); first 200 chars: ${text.slice(0, 200)}`,
          );
          return { ok: false, reason: "invalid", detail: `${model}: ${why}` };
        }
        console.info(
          `Gemini draft ok (${model}): ${images.length} photos, ${payloadKb}KB payload, ${groups.length} groups in ${Date.now() - startedAt}ms`,
        );
        return { ok: true, groups };
      } catch (err) {
        // Timeout (our abort) or network failure — log it too, then
        // fall through to the next model if budget remains.
        const message = err instanceof Error ? err.message : String(err);
        const aborted =
          controller.signal.aborted ||
          (err instanceof Error && err.name === "AbortError");
        console.error(`Gemini draft request failed (${model}): ${message}`);
        lastFailure = {
          reason: aborted ? "timeout" : "unavailable",
          detail: `${model}: ${aborted ? `no answer within ${timeoutMs}ms` : message}`,
        };
        break; // next model
      } finally {
        clearTimeout(timer);
      }
    }
  }
  return { ok: false, ...lastFailure };
}
