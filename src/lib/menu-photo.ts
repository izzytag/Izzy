import {
  AI_MAX_OUTPUT_TOKENS,
  extractGeminiText,
  geminiFailureDetail,
  GEMINI_MODELS,
  thinkingConfigFor,
  type AiFailureReason,
  type AiImageInput,
} from "@/lib/ai-catalogue";

/**
 * Photo se Menu (Mukesh, 2026-12-15): owner clicks 1–4 photos of
 * the printed menu card, Gemini reads categories / dishes / prices
 * / veg / size options into an editable draft. Prices are read
 * ONLY when clearly printed — an unclear price comes back blank
 * with `priceUnclear` so the owner confirms it in yellow. AI must
 * never guess a price silently.
 */
export const MENU_PHOTO_MAX = 4;
export const MENU_PHOTO_MAX_DISHES = 200;

export type MenuPhotoDish = {
  title: string;
  category: string;
  /** Printed price as text ("₹249"); null when unclear/unprinted. */
  price: string | null;
  description: string;
  veg: "veg" | "non-veg" | "egg" | null;
  optionLabel: string;
  options: string[];
  optionPrices: string[];
  /** "check" = owner should confirm (yellow in the draft). */
  confidence: "high" | "check";
  priceUnclear: boolean;
  /** Dish photos owner adds in the draft (Mukesh, 2026-12-16:
   *  "Upload img option also give"). Empty = list format. */
  imageUrls?: string[];
};

export type MenuPhotoResult =
  | { ok: true; dishes: MenuPhotoDish[] }
  | { ok: false; reason: AiFailureReason; detail?: string };

export function buildMenuPhotoPrompt(photoCount: number): string {
  return [
    `You are reading ${photoCount} photo(s) of a printed restaurant menu card in India (English and/or Hindi).`,
    ``,
    `Task: extract EVERY dish printed on the menu, in menu order. For each dish:`,
    `- "title": dish name exactly as printed (max 80 characters).`,
    `- "category": the printed section heading it sits under (e.g. Starters, Main Course, Breads, Drinks). If no heading is visible, use "Menu".`,
    `- "price": the printed price as a number only (e.g. 249), or null when the price is not clearly readable. NEVER guess a price.`,
    `- "priceUnclear": true when a price is printed but you cannot read it with certainty.`,
    `- "description": short printed description if any, else "". Do not invent ingredients.`,
    `- "veg": "veg", "non-veg" or "egg" ONLY when a veg/non-veg mark or the dish itself makes it certain, else null.`,
    `- "optionLabel": e.g. "Size" when the dish has Half/Full or Small/Large choices, else "".`,
    `- "options": the choice names (e.g. ["Half","Full"]), else [].`,
    `- "optionPrices": printed price per choice as numbers aligned with options; use null for an unclear choice price.`,
    `- "confidence": "check" when any part of this dish (name, price, category) is uncertain, else "high".`,
    ``,
    `Skip restaurant name, address, phone, taxes and offers. Merge exact duplicates across photos.`,
    `Reply with ONLY a JSON object: {"dishes":[{...}]}`,
  ].join("\n");
}

export function menuPhotoResponseSchema() {
  return {
    type: "object",
    properties: {
      dishes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            category: { type: "string" },
            price: { type: "number", nullable: true },
            priceUnclear: { type: "boolean" },
            description: { type: "string" },
            veg: { type: "string", enum: ["veg", "non-veg", "egg"], nullable: true },
            optionLabel: { type: "string" },
            options: { type: "array", items: { type: "string" } },
            optionPrices: {
              type: "array",
              items: { type: "number", nullable: true },
            },
            confidence: { type: "string", enum: ["high", "check"] },
          },
          required: ["title", "category", "price", "priceUnclear", "confidence"],
        },
      },
    },
    required: ["dishes"],
  } as const;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function cleanText(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
}
/** A printed price: positive number (or numeric string) → "₹249". */
export function cleanMenuPrice(v: unknown): string | null {
  const n =
    typeof v === "number"
      ? v
      : typeof v === "string"
        ? Number(v.replace(/[₹,\s]/g, ""))
        : NaN;
  if (!Number.isFinite(n) || n <= 0 || n > 100000) return null;
  return `₹${Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}`;
}

/** Parse + validate the model reply; duplicates merged, junk dropped. */
export function parseMenuPhotoResponse(text: string): MenuPhotoDish[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(
      text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""),
    );
  } catch {
    return null;
  }
  const raw = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed["dishes"])
      ? (parsed["dishes"] as unknown[])
      : null;
  if (!raw) return null;
  const seen = new Set<string>();
  const dishes: MenuPhotoDish[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const title = cleanText(entry["title"], 80);
    if (!title) continue;
    const category = cleanText(entry["category"], 60) || "Menu";
    const key = `${category.toLowerCase()}|${title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const price = cleanMenuPrice(entry["price"]);
    const priceUnclear = entry["priceUnclear"] === true || price === null;
    const options = (Array.isArray(entry["options"]) ? entry["options"] : [])
      .map((o) => cleanText(o, 40))
      .filter(Boolean)
      .slice(0, 6);
    const rawOptionPrices = Array.isArray(entry["optionPrices"])
      ? entry["optionPrices"]
      : [];
    const optionPrices = options.map((_, i) => cleanMenuPrice(rawOptionPrices[i]) ?? "");
    const vegRaw = entry["veg"];
    dishes.push({
      title,
      category,
      price,
      description: cleanText(entry["description"], 400),
      veg: vegRaw === "veg" || vegRaw === "non-veg" || vegRaw === "egg" ? vegRaw : null,
      optionLabel: options.length ? cleanText(entry["optionLabel"], 40) || "Size" : "",
      options,
      optionPrices,
      confidence:
        entry["confidence"] === "check" || priceUnclear ? "check" : "high",
      priceUnclear,
    });
    if (dishes.length >= MENU_PHOTO_MAX_DISHES) break;
  }
  return dishes.length ? dishes : null;
}

/** Sample extraction so the owner (and Mukesh) can see the draft
 *  shape without a menu photo or AI key. Clearly labelled sample. */
export const SAMPLE_MENU_DISHES: MenuPhotoDish[] = [
  { title: "Paneer Tikka", category: "Starters", price: "₹249", description: "Char-grilled cottage cheese, mint chutney", veg: "veg", optionLabel: "", options: [], optionPrices: [], confidence: "high", priceUnclear: false },
  { title: "Chicken 65", category: "Starters", price: "₹299", description: "", veg: "non-veg", optionLabel: "", options: [], optionPrices: [], confidence: "high", priceUnclear: false },
  { title: "Dal Makhani", category: "Main Course", price: null, description: "", veg: "veg", optionLabel: "Size", options: ["Half", "Full"], optionPrices: ["₹199", ""], confidence: "check", priceUnclear: true },
  { title: "Butter Naan", category: "Breads & Rice", price: "₹60", description: "", veg: "veg", optionLabel: "", options: [], optionPrices: [], confidence: "high", priceUnclear: false },
  { title: "Cold Coffee", category: "Drinks", price: "₹149", description: "", veg: "veg", optionLabel: "", options: [], optionPrices: [], confidence: "high", priceUnclear: false },
];

type FetchImpl = (url: string, init?: RequestInit) => Promise<Response>;

/** One Gemini vision request over the menu photos, model fallback
 *  inside the caller's deadline. Never throws; typed failures let
 *  the UI fall back to manual entry. */
export async function fetchMenuPhotoDraft(args: {
  apiKey: string | undefined;
  images: AiImageInput[];
  fetchImpl?: FetchImpl;
  deadlineAt?: number;
}): Promise<MenuPhotoResult> {
  if (!args.apiKey) return { ok: false, reason: "not_configured" };
  if (args.images.length === 0 || args.images.length > MENU_PHOTO_MAX)
    return { ok: false, reason: "invalid" };
  const fetchImpl = args.fetchImpl ?? fetch;
  const deadlineAt = args.deadlineAt ?? Number.POSITIVE_INFINITY;
  let last: { reason: AiFailureReason; detail: string } = {
    reason: "unavailable",
    detail: "no model attempt ran",
  };
  for (const model of GEMINI_MODELS) {
    for (const withThinking of [true, false]) {
      const remaining = deadlineAt - Date.now();
      if (remaining < 8_000)
        return { ok: false, reason: "timeout", detail: "time budget exhausted" };
      const thinking = withThinking ? thinkingConfigFor(model) : undefined;
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        Math.min(30_000, remaining),
      );
      try {
        const res = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": args.apiKey },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: buildMenuPhotoPrompt(args.images.length) },
                    ...args.images.map((img) => ({
                      inlineData: { mimeType: img.mimeType, data: img.base64 },
                    })),
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.1,
                responseMimeType: "application/json",
                responseSchema: menuPhotoResponseSchema(),
                maxOutputTokens: AI_MAX_OUTPUT_TOKENS,
                ...(thinking ? { thinkingConfig: thinking } : {}),
              },
            }),
          },
        );
        if (!res.ok) {
          const detail = await res.text().catch(() => "");
          console.error(`Menu photo AI failed (${model}): HTTP ${res.status} ${detail.slice(0, 300)}`);
          if (res.status === 400 && withThinking && thinking) continue;
          last = {
            reason: [429, 500, 502, 503, 504].includes(res.status) ? "busy" : "unavailable",
            detail: `${model} HTTP ${res.status}`,
          };
          break;
        }
        const body: unknown = await res.json().catch(() => null);
        const text = extractGeminiText(body);
        const dishes = text ? parseMenuPhotoResponse(text) : null;
        if (!dishes) {
          const why = geminiFailureDetail(body) ?? "reply did not parse";
          console.error(`Menu photo AI failed (${model}): ${why}`);
          return { ok: false, reason: "invalid", detail: `${model}: ${why}` };
        }
        return { ok: true, dishes };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`Menu photo AI failed (${model}): ${message}`);
        last = {
          reason: controller.signal.aborted ? "timeout" : "unavailable",
          detail: `${model}: ${message}`,
        };
        break;
      } finally {
        clearTimeout(timer);
      }
    }
  }
  return { ok: false, ...last };
}
