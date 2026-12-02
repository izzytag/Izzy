/**
 * Per-variation pricing: each buyer option (Half/Full, sizes, …)
 * can carry its own price. Stored on the links row as
 * option_prices text[], parallel to options (migration 0016) —
 * option_prices[i] prices options[i], in the same display format
 * as the base price ("₹349"), so parsePriceAmount and every
 * existing formatter keep working. A missing, blank or unusable
 * entry falls back to the base price: exactly today's behaviour.
 * Code must keep working before 0016 is applied: see
 * isMissingOptionPricesColumnError and withoutOptionPricesField.
 */
import { parsePriceAmount } from "@/lib/themes";

export type PricedItem = {
  price?: string | null | undefined;
  options?: string[] | null | undefined;
  option_prices?: string[] | null | undefined;
};

/** Options as the buyer sees them (blanks dropped), prices kept aligned by index. */
function aligned(item: PricedItem): { options: string[]; prices: (string | null)[] } {
  const options: string[] = [];
  const prices: (string | null)[] = [];
  (item.options ?? []).forEach((raw, i) => {
    const value = String(raw ?? "").trim();
    if (!value) return;
    options.push(value);
    const p = item.option_prices?.[i];
    prices.push(typeof p === "string" && p.trim() ? p.trim() : null);
  });
  return { options, prices };
}

/**
 * The variation's OWN price entry, or null when it has none (it
 * then costs the base price). Option buttons show a price suffix
 * only for own prices, so shops without variation prices render
 * exactly as before.
 */
export function ownOptionPrice(item: PricedItem, option: string): string | null {
  const chosen = (option ?? "").trim();
  if (!chosen) return null;
  const { options, prices } = aligned(item);
  const idx = options.findIndex((o) => o.toLowerCase() === chosen.toLowerCase());
  return idx >= 0 ? prices[idx] ?? null : null;
}

/** Price for one chosen option; base price when the option has none. */
export function optionPriceFor(item: PricedItem, option: string): string | null {
  const base = item.price?.trim() ? item.price.trim() : null;
  const chosen = (option ?? "").trim();
  if (!chosen) return base;
  const { options, prices } = aligned(item);
  const idx = options.findIndex((o) => o.toLowerCase() === chosen.toLowerCase());
  if (idx < 0) return base;
  return prices[idx] ?? base;
}

/**
 * Lowest usable variation price and whether prices actually vary.
 * Falls back to the base price when no variation carries a usable
 * amount. `varies` is true only when the lowest differs from some
 * other effective price (base included), so equal prices keep the
 * plain single-price display.
 */
export function lowestOptionPrice(item: PricedItem): { price: string | null; varies: boolean } {
  const base = item.price?.trim() ? item.price.trim() : null;
  const { options, prices } = aligned(item);
  if (options.length === 0) return { price: base, varies: false };
  const effective = prices.map((p) => p ?? base);
  let lowest: string | null = null;
  let lowestAmount = Infinity;
  for (const p of effective) {
    const parsed = parsePriceAmount(p);
    if (parsed && parsed.amount < lowestAmount) {
      lowestAmount = parsed.amount;
      lowest = p;
    }
  }
  if (lowest === null) return { price: base, varies: false };
  const amounts = new Set(effective.map((p) => parsePriceAmount(p)?.amount).filter((a) => a !== undefined));
  return { price: lowest, varies: amounts.size > 1 };
}

/**
 * Price label for the storefront card (front): the lowest
 * variation price with "onwards" when variations are priced
 * differently, otherwise the plain price exactly as today.
 */
export function cardPriceLabel(item: PricedItem): string | null {
  const { price, varies } = lowestOptionPrice(item);
  if (!price) return null;
  return varies ? `${price} onwards` : price;
}

/**
 * Align seller-typed variation prices to the sanitised option
 * list (sanitizeOptions trims/dedupes, so match by value,
 * case-insensitive). A blank or unusable price becomes the base
 * price; with no usable base either, the entry stays blank and
 * buyers fall back at read time.
 */
export function alignOptionPrices(
  cleanOptions: readonly string[],
  rawOptions: readonly string[] | null | undefined,
  rawPrices: readonly string[] | null | undefined,
  basePrice: string | null | undefined,
): string[] {
  const base = basePrice?.trim() ? basePrice.trim() : "";
  const byOption = new Map<string, string>();
  (rawOptions ?? []).forEach((raw, i) => {
    const key = String(raw ?? "").trim().toLowerCase();
    if (!key || byOption.has(key)) return;
    const p = rawPrices?.[i];
    byOption.set(key, typeof p === "string" ? p.trim().slice(0, 30) : "");
  });
  return cleanOptions.map((option) => {
    const typed = byOption.get(option.trim().toLowerCase()) ?? "";
    return parsePriceAmount(typed) ? typed : base;
  });
}

/**
 * True when a Supabase/PostgREST error says option_prices does
 * not exist yet (migration 0016 not applied). Used to retry a
 * save without the field so the rest of the product still saves.
 */
export function isMissingOptionPricesColumnError(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false;
  const message = (error.message ?? "").toLowerCase();
  const missing =
    message.includes("could not find") ||
    message.includes("does not exist") ||
    message.includes("schema cache") ||
    error.code === "PGRST204" ||
    error.code === "42703";
  return message.includes("option_prices") && missing;
}

/** Copy of a links patch with option_prices removed (fallback save). */
export function withoutOptionPricesField<T extends Record<string, unknown>>(patch: T): Omit<T, "option_prices"> {
  const { option_prices: _prices, ...rest } = patch as Record<string, unknown>;
  return rest as Omit<T, "option_prices">;
}

/** True when the patch actually carries variation prices worth retrying for. */
export function hasOptionPricesField(patch: Record<string, unknown>): boolean {
  return "option_prices" in patch;
}
