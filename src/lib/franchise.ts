/**
 * Real franchise feature — pure logic (no browser or Supabase
 * access except through the injected checkout argument, so
 * everything here is unit testable). Mirrors the shape of
 * src/lib/partners.ts.
 *
 * The model (settled 2026-12-06, built for real 2026-12-08):
 * - A head-office owner creates a franchise (name + city) from
 *   /dashboard/franchise. A franchise has outlets; each outlet is
 *   a REAL Izzy account in menu mode. Outlets are either linked
 *   by their existing username, or CREATED in place: the head
 *   office types the outlet name and Izzy makes its menu page
 *   and QR right there (a real menu-mode profile managed by the
 *   franchise — no separate outlet login in v1; the head office
 *   manages it). The head office never impersonates an outlet:
 *   each outlet manager keeps their own shop/menu, orders and QR.
 * - Shared menu: the head office keeps one master menu
 *   (franchise_dishes). "Publish to all outlets" copies the master
 *   dishes into each outlet's product rows (public.links), marked
 *   with links.franchise_dish_id, applying per-outlet price
 *   overrides. A republish refreshes only the dish content of
 *   franchise dishes — an outlet's own dishes are never touched,
 *   and neither is the outlet's own menu: a dish the owner
 *   removed from an outlet stays removed, and the order the
 *   owner arranged stays. Change once at head
 *   office → live at every outlet.
 * - Outlet pages keep working exactly as menu mode does today:
 *   prices on dishes; the saved order shows items + quantities
 *   only — no prices, no total, no WhatsApp ordering.
 * - Combined billing: ONE Razorpay subscription for the whole
 *   franchise, quantity = outlet count, on the existing ₹99/month
 *   INR plan. Bill = ₹99 x outlets/month (5 outlets = ₹495).
 *   While it is active, each linked outlet's own subscriptions
 *   row is set to Pro with the franchise period end — outlets get
 *   unlimited dishes only while the franchise pays. An outlet
 *   that already pays Pro individually is never overwritten.
 *
 * Honest limits (stated on the dashboard, not hidden):
 * - The combined subscription can only be created once migration
 *   0019 is applied and the Razorpay keys + ₹99 plan exist in
 *   Vercel; until then the bill card says so instead of faking a
 *   checkout. A real payment has not been test-proven on preview.
 * - Outlet Pro is a mirror of the franchise bill: if the
 *   franchise subscription ends, the webhook marks the mirrored
 *   outlet rows cancelled too.
 */
import { toast } from "sonner";

import { PRO_PRICE_INR } from "./billing";
import { alignOptionPrices } from "./option-prices";
import { sanitizeOptionLabel, sanitizeOptions } from "./product-categories";
import { parsePriceAmount, RESERVED } from "./themes";

/** Price of one outlet for one month (₹), same as Pro. */
export const FRANCHISE_PRICE_PER_OUTLET_INR = PRO_PRICE_INR;

/** Combined monthly bill for N outlets (₹). */
export function franchiseMonthlyBill(outletCount: number): number {
  return Math.max(0, Math.floor(outletCount)) * FRANCHISE_PRICE_PER_OUTLET_INR;
}

/** "5 outlets × ₹99 = ₹495/month" line for the bill card. */
export function franchiseBillLine(outletCount: number): string {
  const total = franchiseMonthlyBill(outletCount);
  const outlets = outletCount === 1 ? "1 outlet" : `${outletCount} outlets`;
  return `${outlets} × ₹${FRANCHISE_PRICE_PER_OUTLET_INR} = ₹${total.toLocaleString("en-IN")}/month`;
}

/** A franchise name: 2–80 chars, plain text. */
export function validateFranchiseName(
  raw: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const value = (raw ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (value.length < 2) return { ok: false, error: "Please enter the franchise name." };
  return { ok: true, value };
}

/**
 * An Izzy username: 3–30 lowercase letters, numbers or _.
 * This is the SAME rule the signup username claim uses
 * (validateUsername in themes.ts) — a head office can only link
 * a username that could actually exist. Hyphens are NOT allowed:
 * signup strips them, so no real Izzy page ever has one.
 */
export function isValidOutletUsername(value: string): boolean {
  return /^[a-z0-9_]{3,30}$/.test(value) && !RESERVED.includes(value);
}

/**
 * What the owner typed, cleaned up the forgiving way: trims
 * leading/trailing spaces, lowercases, strips a leading @ and a
 * pasted izzytag.shop/ link. Internal spaces and other bad
 * characters are NOT silently removed — describeOutletUsernameProblem
 * explains them instead, so the owner knows what to fix.
 */
function cleanOutletUsernameInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/^(https?:\/\/)?[^/]+\//, "")
    .replace(/\/$/, "");
}

export function parseOutletUsername(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = cleanOutletUsernameInput(raw);
  return isValidOutletUsername(value) ? value : null;
}

/**
 * Suggest a page username from an outlet name: "Shivaji Nagar" →
 * "shivaji_nagar". Lowercase, spaces and other characters become
 * _, repeats collapse, edges trim. Too short after cleaning
 * ("Go" → "go") gets "_outlet" appended so the suggestion is
 * always usable. Returns "" when nothing usable can be made
 * from the name — the owner types one instead.
 */
export function suggestOutletUsername(name: string | null | undefined): string {
  const cleaned = (name ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
  if (!cleaned) return "";
  if (cleaned.length < 3 || RESERVED.includes(cleaned)) return `${cleaned}_outlet`.slice(0, 30);
  return cleaned;
}

/**
 * Why a typed username is not usable — the exact problem, in
 * plain words, with the fix. Returns null when the username is
 * fine (after the same forgiving clean-up as parseOutletUsername).
 * Never a bare "enter a valid username": the owner must be told
 * what is wrong and what to type instead.
 */
export function describeOutletUsernameProblem(raw: string | null | undefined): string | null {
  const typed = (raw ?? "").trim();
  if (!typed) {
    return "Type the outlet's Izzy username — the name after izzytag.shop/, e.g. sunrise_bandra.";
  }
  const cleaned = cleanOutletUsernameInput(typed);
  if (!cleaned) {
    return "Type the outlet's Izzy username — the name after izzytag.shop/, e.g. sunrise_bandra.";
  }
  if (/\s/.test(cleaned)) {
    const squashed = cleaned.replace(/\s+/g, "");
    if (isValidOutletUsername(squashed)) {
      return `Usernames can't contain spaces — try "${squashed}".`;
    }
    return "Usernames can't contain spaces — remove the spaces and try again.";
  }
  if (cleaned.length < 3) {
    return `Usernames need at least 3 characters — "${cleaned}" is too short.`;
  }
  if (cleaned.length > 30) {
    return `Usernames can be at most 30 characters — that one is ${cleaned.length}.`;
  }
  const bad = [...new Set(cleaned.replace(/[a-z0-9_]/g, ""))];
  if (bad.length > 0) {
    const fixed = cleaned.replace(/[^a-z0-9_]/g, "");
    const badList = bad.map((c) => `"${c}"`).join(", ");
    if (isValidOutletUsername(fixed)) {
      return `Usernames can only use lowercase letters, numbers and _ — remove ${badList} from "${cleaned}" and try "${fixed}".`;
    }
    return `Usernames can only use lowercase letters, numbers and _ — remove ${badList} from "${cleaned}".`;
  }
  if (RESERVED.includes(cleaned)) {
    return `"${cleaned}" is reserved by Izzy — it can't be an outlet.`;
  }
  return null;
}

/**
 * A dish price as the seller types it: "₹229", "229", "Rs 229",
 * "₹149.50", "99.00" (printed menus write prices that way).
 * Normalised to "₹229" / "₹149.50" / "₹99" — paise are kept,
 * never folded into the rupees. Rejects anything that is not
 * exactly one amount (a range like "149-249" is refused rather
 * than collapsed into one wrong number), a zero/negative
 * amount, or more than two decimal places. Prices are stored
 * as text everywhere in Izzy (see src/lib/option-prices.ts),
 * so this stays text too.
 */
export function normalizeDishPrice(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const text = String(raw).trim();
  const tokens = text.match(/\d[\d,]*(?:\.\d+)?|\.\d+/g) ?? [];
  if (tokens.length !== 1) return null;
  const [token] = tokens;
  if (!token) return null;
  const dot = token.indexOf(".");
  const decimals = dot >= 0 ? token.length - dot - 1 : 0;
  if (decimals > 2) return null;
  // A minus sign directly before the amount is a negative price,
  // not decoration ("-229" must not become ₹229).
  const before = text.slice(0, text.indexOf(token)).trimEnd();
  if (before.endsWith("-")) return null;
  const amount = Number(token.replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const grouped = amount.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `₹${grouped}`;
}

/** Dish price as a number (₹), for sorting and totals. */
export function dishPriceAmount(price: string | null | undefined): number {
  return parsePriceAmount(price)?.amount ?? 0;
}

/**
 * A master-menu dish as the "Add Dish" form sends it — the SAME
 * shape the single-restaurant form produces (see
 * buildProductData in ProductFormPopup): photos as a list,
 * one optional option (name + choices + a price per choice).
 * `image` is the old single photo link, kept so the outlet's
 * own-dish form (which still pastes a link) keeps working.
 */
export type FranchiseDishInput = {
  name: string;
  description?: string;
  price: string;
  image?: string;
  imageUrls?: string[];
  category?: string;
  optionLabel?: string | null;
  options?: string[];
  optionPrices?: string[];
};

export type FranchiseDishValidation =
  | {
      ok: true;
      value: {
        name: string;
        description: string;
        price: string;
        image: string | null;
        imageUrls: string[];
        category: string;
        optionLabel: string | null;
        options: string[];
        optionPrices: string[];
      };
    }
  | { ok: false; error: string };

export const FRANCHISE_MENU_CATEGORIES = [
  "Starters",
  "Main Course",
  "Breads & Rice",
  "Desserts",
  "Drinks",
] as const;

/**
 * Validate a master-menu dish with the SAME rules as the
 * single-restaurant "Add Dish" form (buildProductData): the
 * name is the only required field — the price is optional (the
 * form hints "dishes without a price get fewer orders" instead
 * of blocking), the description runs to 4000 chars, the
 * category is optional and may be a seller-typed one, and the
 * option is sanitised exactly like the single form's: choices
 * without a name are dropped, a price per choice falls back to
 * the base price. The outlet's own-dish form still sends a
 * single photo link and a required price in its own UI; the
 * server accepts both shapes.
 */
/** Signed photo URLs run to many hundreds of characters; see validateFranchiseDish. */
export const MAX_DISH_PHOTO_URL_LENGTH = 2000;

export function validateFranchiseDish(input: FranchiseDishInput): FranchiseDishValidation {
  const name = (input.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const description = (input.description ?? "").trim().slice(0, 4000);
  const price = normalizeDishPrice(input.price ?? "") ?? "";
  // Photo URLs are long-lived Supabase signed URLs (bucket +
  // owner id + file id + signed token). They must NEVER be
  // truncated: cutting the token makes the photo fail to load
  // (broken-image icon on the dish card, Mukesh 2026-12-13).
  // The cap only guards against absurd input.
  const image = (input.image ?? "").trim().slice(0, MAX_DISH_PHOTO_URL_LENGTH) || null;
  const imageUrls = (input.imageUrls ?? (image ? [image] : []))
    .map((u) =>
      String(u ?? "")
        .trim()
        .slice(0, MAX_DISH_PHOTO_URL_LENGTH),
    )
    .filter((u) => /^(\/|https?:\/\/)/.test(u))
    .slice(0, 4);
  const category = (input.category ?? "").trim().slice(0, 60);
  if (name.length < 1) return { ok: false, error: "Please enter the dish name." };
  // A typed price that cannot be read as one amount (e.g. a
  // "149-249" range) is refused with a message, never silently
  // dropped or collapsed into a wrong price. No price at all
  // stays allowed, like the single-restaurant form.
  if ((input.price ?? "").trim() && !price) {
    return { ok: false, error: "Please enter one price, like ₹149 or ₹149.50." };
  }
  if (image && !/^(\/|https?:\/\/)/.test(image)) {
    return { ok: false, error: "The photo must be a link starting with / or https://." };
  }
  const cleanOptions = sanitizeOptions(input.options);
  const cleanLabel = cleanOptions.length > 0 ? sanitizeOptionLabel(input.optionLabel) : null;
  return {
    ok: true,
    value: {
      name,
      description,
      price,
      image: imageUrls[0] ?? image,
      imageUrls,
      category,
      optionLabel: cleanLabel,
      options: cleanLabel ? cleanOptions : [],
      optionPrices: cleanLabel
        ? alignOptionPrices(cleanOptions, input.options, input.optionPrices, price || null)
        : [],
    },
  };
}

/** Most dishes one bulk publish can add. Mukesh 2026-12-16:
 *  "Remove the 20 dish for Create menu from photo" — a full
 *  printed menu read from 1–4 photos can hold far more than 20
 *  dishes, so the publish cap matches the menu-photo draft cap
 *  (MENU_PHOTO_MAX_DISHES, 200) instead of the old 20-photo
 *  bulk-upload batch. 200 stays as a safety bound only. */
export const MAX_BULK_FRANCHISE_DISHES = 200;

/**
 * Validate a bulk-upload batch of master-menu dishes: every dish
 * goes through the same validateFranchiseDish rules as the
 * dish-by-dish form, and the batch is all-or-nothing — one bad
 * dish rejects the batch with that dish's error, so a publish
 * never lands half a menu. The bulk pop-up already requires a
 * photo, a name and a price per dish before Publish; the server
 * re-checks the name here regardless.
 */
export function validateBulkFranchiseDishes(
  inputs: FranchiseDishInput[],
):
  | { ok: true; values: Extract<FranchiseDishValidation, { ok: true }>["value"][] }
  | { ok: false; error: string } {
  if (!Array.isArray(inputs) || inputs.length === 0) {
    return { ok: false, error: "Add at least one dish before publishing." };
  }
  if (inputs.length > MAX_BULK_FRANCHISE_DISHES) {
    return {
      ok: false,
      error: `Publish up to ${MAX_BULK_FRANCHISE_DISHES} dishes at a time.`,
    };
  }
  const values: Extract<FranchiseDishValidation, { ok: true }>["value"][] = [];
  for (const input of inputs) {
    const dish = validateFranchiseDish(input);
    if (!dish.ok) return dish;
    values.push(dish.value);
  }
  return { ok: true, values };
}

/**
 * True when a Supabase error means a column the code expects
 * is not in the database yet — migration 0020 not applied.
 * The save/read paths retry without the new columns instead
 * of failing the owner (same pattern as
 * isMissingOptionColumnError for links rows).
 */
export function isMissingFranchiseDishColumnError(
  error: { message?: string; code?: string } | null | undefined,
): boolean {
  if (!error) return false;
  if (error.code === "PGRST204" || error.code === "42703") return true;
  const message = (error.message ?? "").toLowerCase();
  return (
    (message.includes("image_urls") ||
      message.includes("option_label") ||
      message.includes("option_prices") ||
      (message.includes("options") && message.includes("column"))) &&
    (message.includes("could not find") ||
      message.includes("does not exist") ||
      message.includes("schema cache"))
  );
}

/**
 * Every photo URL a dish actually has, in order. Photos are
 * stored in image_urls (migration 0020, same as live links
 * rows); the single legacy `image` column is only a fallback
 * for rows saved before it. Live dashboard cards read
 * image_urls[0] — franchise screens must do the same, or a
 * dish whose photos live only in image_urls shows no photo.
 */
export function dishPhotoUrls(dish: {
  image?: string | null;
  imageUrls?: readonly (string | null | undefined)[] | null;
  image_urls?: readonly (string | null | undefined)[] | null;
}): string[] {
  const urls = (dish.imageUrls ?? dish.image_urls ?? [])
    .map((u) => (typeof u === "string" ? u.trim() : ""))
    .filter(Boolean);
  if (urls.length > 0) return urls;
  const image = typeof dish.image === "string" ? dish.image.trim() : "";
  return image ? [image] : [];
}

/**
 * The Supabase Storage object behind a stored photo URL, or
 * null for any other URL. Dish photos live in the private
 * "catalogue" bucket and are stored as signed URLs; if a
 * stored token was ever damaged (e.g. truncated by the old
 * 500-char cap), the bucket + path in the URL still identify
 * the photo, so the server can mint a fresh signed URL and
 * the existing dish photo loads again without re-upload.
 */
export function supabaseStorageObjectPath(
  url: string,
): { bucket: string; path: string } | null {
  const match = /\/storage\/v1\/object\/(?:sign|public|authenticated)\/([^/?#]+)\/([^?#]+)/.exec(
    url ?? "",
  );
  if (!match) return null;
  try {
    const bucket = decodeURIComponent(match[1]!);
    const path = decodeURIComponent(match[2]!);
    if (!bucket || !path) return null;
    return { bucket, path };
  } catch {
    return null;
  }
}

/** The cover photo to render for a dish, or null when it truly has none. */
export function dishCoverPhoto(dish: {
  image?: string | null;
  imageUrls?: readonly (string | null | undefined)[] | null;
  image_urls?: readonly (string | null | undefined)[] | null;
}): string | null {
  return dishPhotoUrls(dish)[0] ?? null;
}

/**
 * A franchise_dishes row read without migration 0020 (or with
 * the new columns null) as the full dish shape: photos fall
 * back to the single image, options default to none.
 */
export function normalizeFranchiseDishRow(row: {
  image?: string | null;
  imageUrls?: string[] | null;
  image_urls?: string[] | null;
  optionLabel?: string | null;
  option_label?: string | null;
  options?: string[] | null;
  optionPrices?: string[] | null;
  option_prices?: string[] | null;
}): {
  image: string | null;
  imageUrls: string[];
  optionLabel: string | null;
  options: string[];
  optionPrices: string[];
} {
  const imageUrls = dishPhotoUrls(row);
  // Backfill the cover from image_urls: rows saved with photos
  // only in image_urls (image empty) must still show a photo.
  const image = imageUrls[0] ?? null;
  const options = row.options ?? [];
  const optionLabel = options.length > 0 ? (row.optionLabel ?? row.option_label ?? null) : null;
  return {
    image,
    imageUrls,
    optionLabel,
    options: optionLabel ? options : [],
    optionPrices: optionLabel ? (row.optionPrices ?? row.option_prices ?? []) : [],
  };
}

/** The price one outlet actually shows for a master dish: its own override, else the master price. */
export function outletDishPrice(
  masterPrice: string,
  overrides: readonly { dishId: string; outletUserId: string; price: string }[],
  dishId: string,
  outletUserId: string,
): string {
  const override = overrides.find((o) => o.dishId === dishId && o.outletUserId === outletUserId);
  return override ? override.price : masterPrice;
}

/**
 * One dish in an outlet's own menu: its place in the outlet's
 * order, and whether the owner hid it from that outlet.
 */
export type FranchiseOutletMenuItem = {
  dishId: string;
  position: number;
  hidden: boolean;
};

/**
 * An outlet's menu as the owner arranged it: every master dish,
 * in the outlet's own order, with hidden dishes flagged. A dish
 * the outlet already has a live row for keeps that row's
 * position and enabled state — that is how a remove (enabled
 * false) and a reorder (position) survive a republish of the
 * master menu. A dish with no row yet (added to the master menu
 * after the last publish) starts visible, in master order. The
 * master menu itself never changes here: it stays the full list.
 */
export function outletMenuItems(
  master: readonly { id: string; position: number }[],
  rows: readonly { dishId: string; position: number; enabled: boolean }[],
): FranchiseOutletMenuItem[] {
  const byDish = new Map(rows.map((r) => [r.dishId, r]));
  const masterPosition = new Map(master.map((d) => [d.id, d.position]));
  const items = master.map((dish) => {
    const row = byDish.get(dish.id);
    return row
      ? { dishId: dish.id, position: row.position, hidden: !row.enabled }
      : { dishId: dish.id, position: dish.position, hidden: false };
  });
  // The outlet's own order first; master order breaks ties (two
  // rows can share a position — e.g. a dish added after a reorder).
  return items.sort(
    (a, b) =>
      a.position - b.position ||
      (masterPosition.get(a.dishId) ?? 0) - (masterPosition.get(b.dishId) ?? 0),
  );
}

/**
 * Move one item to a new place in a list (hold-and-drag reorder
 * on the Edit outlet screen, and the up/down arrows). Returns a
 * new array; out-of-range moves return the list unchanged.
 */
export function reorderListItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) {
    return next;
  }
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved!);
  return next;
}

/**
 * Which row a dragged card is over, from the pointer's vertical
 * position and each row's centre. Clamped to the list, so
 * dragging above the first card or below the last still lands
 * on an end row instead of nowhere.
 */
export function dragTargetIndex(pointerY: number, rowCentres: readonly number[]): number {
  if (rowCentres.length === 0) return 0;
  let best = 0;
  let bestDistance = Infinity;
  rowCentres.forEach((centre, index) => {
    const distance = Math.abs(pointerY - centre);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  });
  return best;
}

/**
 * One dish as it appears in a customer-facing menu preview:
 * a master dish, an outlet's own dish, or the dish the owner is
 * typing right now (source "draft" — shown in the preview before
 * it is saved, so the preview updates live while typing).
 */
export type MenuPreviewDish = {
  id: string;
  name: string;
  description: string;
  price: string;
  image: string | null;
  /** All photos; cover falls back to image when absent. */
  imageUrls?: string[];
  category: string;
  /** One option (e.g. Size: Half/Full) with per-choice prices,
      exactly as the customer menu shows it. Optional: dishes
      without variations omit these. */
  optionLabel?: string | null;
  options?: string[];
  optionPrices?: string[];
  position: number;
  source: "master" | "outlet" | "draft";
};

export type MenuPreviewGroup = {
  category: string;
  dishes: MenuPreviewDish[];
};

/**
 * Group preview dishes by category, in the master-menu category
 * order first, then any other category in first-seen order.
 * Dishes keep their input order inside each group.
 */
export function groupMenuDishesByCategory(dishes: readonly MenuPreviewDish[]): MenuPreviewGroup[] {
  const byCategory = new Map<string, MenuPreviewDish[]>();
  for (const dish of dishes) {
    const category = (dish.category ?? "").trim() || "Main Course";
    const list = byCategory.get(category);
    if (list) list.push(dish);
    else byCategory.set(category, [dish]);
  }
  const known = FRANCHISE_MENU_CATEGORIES as readonly string[];
  const ordered = [
    ...known.filter((c) => byCategory.has(c)),
    ...[...byCategory.keys()].filter((c) => !known.includes(c)),
  ];
  return ordered.map((category) => ({
    category,
    dishes: byCategory.get(category) ?? [],
  }));
}

/** An outlet's own dish (a real product row on that outlet's page, never a franchise row). */
export type FranchiseOutletOwnDish = {
  id: string;
  name: string;
  description: string;
  price: string;
  image: string | null;
  category: string;
  optionLabel?: string | null;
  options?: string[];
  optionPrices?: string[];
  position: number;
};

/**
 * The full menu a customer sees at one outlet: the master dishes
 * with that outlet's price overrides applied, plus the outlet's
 * own dishes. Master dishes and outlet dishes never mix — an
 * outlet dish is its own row, and a republish only ever rebuilds
 * the master rows (see publishRowsForOutlet), so it can never
 * touch another outlet's own dishes.
 */
export function outletMenuPreviewDishes(
  master: readonly FranchiseMasterDish[],
  overrides: readonly { dishId: string; outletUserId: string; price: string }[],
  outletUserId: string,
  outletDishes: readonly FranchiseOutletOwnDish[],
): MenuPreviewDish[] {
  const rows: MenuPreviewDish[] = [
    ...master.map((dish) => ({
      ...dish,
      price: outletDishPrice(dish.price, overrides, dish.id, outletUserId),
      source: "master" as const,
    })),
    ...outletDishes.map((dish) => ({ ...dish, source: "outlet" as const })),
  ];
  // Within the same slot, master dishes come first.
  return rows.sort((a, b) => a.position - b.position || (a.source === "master" ? -1 : 1));
}

/**
 * What a publish does for one outlet, computed from the master
 * menu + overrides — pure, so the server function and the tests
 * agree exactly. Every master dish becomes one enabled product
 * row (or replaces the previous franchise row for that dish);
 * the outlet's own dishes are untouched.
 */
export type FranchiseMasterDish = {
  id: string;
  name: string;
  description: string;
  price: string;
  image: string | null;
  /** All photos (migration 0020); falls back to [image]. */
  imageUrls: string[];
  category: string;
  /** One option, as the "Add Dish" form saves it (migration 0020). */
  optionLabel: string | null;
  options: string[];
  optionPrices: string[];
  position: number;
};

export type FranchisePublishRow = {
  dishId: string;
  title: string;
  description: string;
  price: string;
  imageUrls: string[];
  category: string;
  optionLabel: string | null;
  options: string[];
  optionPrices: string[];
  position: number;
};

export function publishRowsForOutlet(
  dishes: readonly FranchiseMasterDish[],
  overrides: readonly { dishId: string; outletUserId: string; price: string }[],
  outletUserId: string,
): FranchisePublishRow[] {
  return [...dishes]
    .sort((a, b) => a.position - b.position)
    .map((dish) => ({
      dishId: dish.id,
      title: dish.name,
      description: dish.description,
      price: outletDishPrice(dish.price, overrides, dish.id, outletUserId),
      imageUrls:
        dish.imageUrls && dish.imageUrls.length > 0
          ? dish.imageUrls
          : dish.image
            ? [dish.image]
            : [],
      category: dish.category,
      optionLabel: dish.optionLabel ?? null,
      options: dish.options ?? [],
      optionPrices: dish.optionPrices ?? [],
      position: dish.position,
    }));
}

/** One outlet's standing on the head-office dashboard. */
export type FranchiseOutletStatus = "paying" | "live" | "linked";

export type FranchiseOutletLike = {
  liveDishCount: number;
  /** True when the outlet is covered by the active franchise bill. */
  coveredByFranchiseBill: boolean;
};

export function franchiseOutletStatus(outlet: FranchiseOutletLike): FranchiseOutletStatus {
  if (outlet.coveredByFranchiseBill) return "paying";
  if (outlet.liveDishCount > 0) return "live";
  return "linked";
}

export function franchiseOutletStatusLabel(status: FranchiseOutletStatus): string {
  if (status === "paying") return "Paying via franchise bill";
  if (status === "live") return "Menu live — not on the franchise bill yet";
  return "Linked — no menu published yet";
}

/** Head-office billing state, from the franchise_subscriptions row. */
export type FranchiseBillingState = "none" | "active" | "cancelled";

export function franchiseBillingState(status: string | null | undefined): FranchiseBillingState {
  if (status === "active") return "active";
  if (status === "cancelled") return "cancelled";
  return "none";
}

/**
 * True when a Supabase error means the franchise tables/columns
 * do not exist yet (migration 0019 not applied). Callers degrade
 * gracefully: the feature reports as not yet open instead of
 * failing the page.
 */
export function isMissingFranchiseTableError(
  error: { code?: string; message?: string } | null,
): boolean {
  if (!error) return false;
  if (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST205" ||
    error.code === "PGRST204"
  )
    return true;
  const message = error.message ?? "";
  return (
    /(franchises|franchise_outlets|franchise_dishes|franchise_price_overrides|franchise_subscriptions|franchise_dish_id)/.test(
      message,
    ) && /does not exist|not find|schema cache/i.test(message)
  );
}

// ------------------------------------------------------------------
// Combined-bill checkout (client side; mirrors billing.ts)
// ------------------------------------------------------------------

type RazorpayCheckoutInstance = { open: () => void };
type RazorpayCheckoutConstructor = new (
  options: Record<string, unknown>,
) => RazorpayCheckoutInstance;

let checkoutScriptPromise: Promise<void> | null = null;

function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === "undefined")
    return Promise.reject(new Error("Checkout is only available in the browser."));
  const w = window as unknown as { Razorpay?: RazorpayCheckoutConstructor };
  if (w.Razorpay) return Promise.resolve();
  if (checkoutScriptPromise) return checkoutScriptPromise;
  checkoutScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      checkoutScriptPromise = null;
      reject(new Error("Could not load Razorpay checkout. Check your connection and try again."));
    };
    document.body.appendChild(script);
  });
  return checkoutScriptPromise;
}

export type FranchiseCheckoutDeps = {
  createFranchiseSubscription: (input: { franchiseId: string }) => Promise<
    | {
        configured: true;
        subscription_id: string;
        key_id: string;
        outletCount: number;
        amountInr: number;
      }
    | { configured: false; reason: string }
  >;
  verifyFranchisePayment: (input: {
    franchiseId: string;
    paymentId: string;
    subscriptionId: string;
    signature: string;
  }) => Promise<{ ok: boolean; error?: string }>;
};

/**
 * Combined-bill checkout. India only, via Razorpay, one
 * subscription with quantity = outlet count. The server creates
 * the subscription and returns only the publishable key id +
 * subscription id; activation happens server-side only, after
 * the HMAC check (see franchise.functions.ts). When Razorpay is
 * not connected, the caller shows the honest "not connected"
 * state — never a fake checkout.
 */
export async function startFranchiseSubscription(opts: {
  franchiseId: string;
  franchiseName: string;
  email?: string | null;
  deps: FranchiseCheckoutDeps;
  onSuccess?: () => void;
}): Promise<void> {
  const { franchiseId, franchiseName, email, deps, onSuccess } = opts;
  try {
    await loadRazorpayCheckout();
    const created = await deps.createFranchiseSubscription({ franchiseId });
    if (!created.configured) {
      toast.error(created.reason);
      return;
    }
    const w = window as unknown as { Razorpay?: RazorpayCheckoutConstructor };
    if (!w.Razorpay) {
      toast.error("Could not load Razorpay checkout. Please try again.");
      return;
    }
    const checkout = new w.Razorpay({
      key: created.key_id,
      subscription_id: created.subscription_id,
      name: `Izzy — ${franchiseName} franchise`,
      description: `Franchise Pro — ₹${created.amountInr.toLocaleString("en-IN")}/month for ${created.outletCount} outlets`,
      prefill: email ? { email } : {},
      handler: async (response: {
        razorpay_payment_id?: string;
        razorpay_subscription_id?: string;
        razorpay_signature?: string;
      }) => {
        try {
          const result = await deps.verifyFranchisePayment({
            franchiseId,
            paymentId: response.razorpay_payment_id ?? "",
            subscriptionId: response.razorpay_subscription_id ?? "",
            signature: response.razorpay_signature ?? "",
          });
          if (result.ok) {
            onSuccess?.();
            toast.success("Franchise bill is active — every outlet is on Pro.");
          } else {
            toast.error(result.error ?? "Could not verify this payment. Please contact support.");
          }
        } catch {
          toast.error("Could not verify this payment. Please contact support.");
        }
      },
      modal: {
        ondismiss: () => {
          // Dismissed without paying: stay on the franchise page, no error.
        },
      },
    });
    checkout.open();
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Could not start checkout. Please try again.");
  }
}
