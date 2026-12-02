/**
 * Buyer cart for a single shop: several products (each with its
 * chosen option, when any) and quantities, sent as ONE WhatsApp
 * message. No buyer login; the cart lives on the buyer's phone,
 * keyed per shop. Pure helpers here so the rules are testable
 * without a browser.
 */
import { optionPriceFor } from "@/lib/option-prices";

export type CartEntry = {
  /** `${productId}|${option}` — same product + same option merges into one line. */
  key: string;
  id: string;
  /** Display title; carries the option ("Cake (Size: L)") so the WhatsApp message needs no extra fields. */
  title: string;
  price?: string | null | undefined;
  quantity: number;
};

export const CART_MAX_QUANTITY = 99;

export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(CART_MAX_QUANTITY, Math.max(1, Math.floor(quantity)));
}

export function cartKey(id: string, option: string): string {
  return `${id}|${option}`;
}

/** Title shown in the cart and sent on WhatsApp, with the chosen option attached. */
export function cartTitle(title: string, optionLabel: string, option: string): string {
  return option ? `${title} (${optionLabel}: ${option})` : title;
}

/**
 * Add a product (with option + quantity) to the cart. Same product +
 * same option merges into the existing line; a different option is a
 * separate line. Order of first add is preserved.
 */
export function addToCart(
  entries: CartEntry[],
  item: { id: string; title: string; price?: string | null | undefined },
  optionLabel: string,
  option: string,
  quantity: number,
): CartEntry[] {
  const key = cartKey(item.id, option);
  const add = clampQuantity(quantity);
  const existing = entries.find((e) => e.key === key);
  if (existing) {
    return entries.map((e) => (e.key === key ? { ...e, quantity: clampQuantity(e.quantity + add), price: item.price } : e));
  }
  return [...entries, { key, id: item.id, title: cartTitle(item.title, optionLabel, option), price: item.price, quantity: add }];
}

export function setCartQuantity(entries: CartEntry[], key: string, quantity: number): CartEntry[] {
  return entries.map((e) => (e.key === key ? { ...e, quantity: clampQuantity(quantity) } : e));
}

export function removeFromCart(entries: CartEntry[], key: string): CartEntry[] {
  return entries.filter((e) => e.key !== key);
}

export function cartCount(entries: CartEntry[]): number {
  return entries.reduce((n, e) => n + e.quantity, 0);
}

/** localStorage key for one shop's cart. */
export function cartStorageKey(username: string): string {
  return `izzy-cart-${username}`;
}

export function serializeCart(entries: CartEntry[]): string {
  return JSON.stringify(entries.map((e) => ({ key: e.key, id: e.id, title: e.title, price: e.price ?? null, quantity: e.quantity })));
}

/**
 * Restore a saved cart against the shop's current products: lines
 * whose product no longer exists (deleted or hidden) are dropped,
 * and each surviving line takes the product's CURRENT price so the
 * WhatsApp total is never stale. A line with a chosen variation
 * (encoded in its key as `${id}|${option}`) takes that variation's
 * current price. Anything malformed yields an empty cart.
 */
export function parseCart(
  raw: string | null,
  products: { id: string; price?: string | null | undefined; options?: string[] | null | undefined; option_prices?: string[] | null | undefined }[],
): CartEntry[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const byId = new Map(products.map((p) => [p.id, p]));
  const out: CartEntry[] = [];
  for (const row of parsed) {
    if (!row || typeof row !== "object") continue;
    const r = row as Partial<CartEntry>;
    if (typeof r.id !== "string" || typeof r.key !== "string" || typeof r.title !== "string") continue;
    const product = byId.get(r.id);
    if (!product) continue;
    // The key carries the chosen variation ("id|Half"); price the
    // line by that variation's current price, base price otherwise.
    const option = r.key.slice(r.id.length + 1);
    out.push({ key: r.key, id: r.id, title: r.title, price: optionPriceFor(product, option), quantity: clampQuantity(typeof r.quantity === "number" ? r.quantity : 1) });
  }
  return out;
}
