/**
 * Business identity shown in Profile (Mukesh, 2026-12-13):
 * logo (profiles.avatar_url), business/brand name
 * (profiles.display_name / franchises.name) and the business
 * tag (profiles.category, e.g. "Restaurant", "Cafe") with a
 * Show tag on/off switch.
 *
 * The switch needs no new column: it rides in the existing
 * profiles.socials JSON under a reserved key, so no migration
 * is required and older rows (no key) keep today's behaviour —
 * tag shown when one is set. PublicProfile filters social
 * icons to known social keys, so this key never renders.
 */
export const SHOW_TAG_KEY = "show_tag";
/** Category tabs switch (Mukesh, 2026-12-13): All / Starters /
 * Main Course pills on the customer menu, on/off from Profile.
 * Same socials-JSON trick, no migration, default ON. */
export const SHOW_CATEGORY_TABS_KEY = "show_category_tabs";
/** Cart-total switch (Mukesh, 2026-12-22): owner choice —
 * ON shows each dish price and the total in the customer
 * cart; OFF (default) keeps today's saved order with items
 * and quantities only. Same socials-JSON trick, no migration. */
export const SHOW_CART_TOTAL_KEY = "show_cart_total";

type SocialsLike = Record<string, unknown> | null | undefined;

/** True unless the owner explicitly turned the tag off. */
export function showTagOf(socials: SocialsLike): boolean {
  return socials?.[SHOW_TAG_KEY] !== "0" && socials?.[SHOW_TAG_KEY] !== false;
}

/** Copy of socials with the show-tag switch set; other keys kept. */
export function withShowTag(
  socials: SocialsLike,
  show: boolean,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(socials ?? {})) {
    if (typeof v === "string") next[k] = v;
  }
  next[SHOW_TAG_KEY] = show ? "1" : "0";
  return next;
}

/** True unless the owner turned category tabs off in Profile. */
export function showCategoryTabsOf(socials: SocialsLike): boolean {
  return (
    socials?.[SHOW_CATEGORY_TABS_KEY] !== "0" &&
    socials?.[SHOW_CATEGORY_TABS_KEY] !== false
  );
}

/** Copy of socials with the category-tabs switch set. */
export function withShowCategoryTabs(
  socials: SocialsLike,
  show: boolean,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(socials ?? {})) {
    if (typeof v === "string") next[k] = v;
  }
  next[SHOW_CATEGORY_TABS_KEY] = show ? "1" : "0";
  return next;
}

/** True only when the owner turned Show cart total ON. */
export function showCartTotalOf(socials: SocialsLike): boolean {
  return socials?.[SHOW_CART_TOTAL_KEY] === "1" || socials?.[SHOW_CART_TOTAL_KEY] === true;
}

/** Copy of socials with the cart-total switch set. */
export function withShowCartTotal(
  socials: SocialsLike,
  show: boolean,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(socials ?? {})) {
    if (typeof v === "string") next[k] = v;
  }
  next[SHOW_CART_TOTAL_KEY] = show ? "1" : "0";
  return next;
}

/** Tag text customers should see, or null when hidden/unset. */
export function visibleTag(
  category: string | null | undefined,
  socials: SocialsLike,
): string | null {
  const tag = category?.trim();
  if (!tag || !showTagOf(socials)) return null;
  return tag;
}

/** Menu look (Mukesh, 2026-12-15; choice in Preview
 *  2026-12-17): owner picks how customers see the menu —
 *  "photo" (current cards, default), "pinterest" (masonry,
 *  varied photo heights), "grid" (equal cards) or "list"
 *  (clean rows). Socials-JSON, no migration. Items without a
 *  photo render as list rows in every look except List, where
 *  everything is a row. */
export const MENU_LOOK_KEY = "menu_look";
export type MenuLook = "photo" | "pinterest" | "grid" | "list";
export const MENU_LOOKS: readonly { value: MenuLook; label: string }[] = [
  { value: "photo", label: "Photo" },
  { value: "pinterest", label: "Pinterest" },
  { value: "grid", label: "Grid" },
  { value: "list", label: "List" },
];

export function menuLookOf(socials: SocialsLike): MenuLook {
  const v = socials?.[MENU_LOOK_KEY];
  return v === "pinterest" || v === "grid" || v === "list" ? v : "photo";
}

export function withMenuLook(
  socials: SocialsLike,
  look: MenuLook,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(socials ?? {})) {
    if (typeof v === "string") next[k] = v;
  }
  next[MENU_LOOK_KEY] = look;
  return next;
}
