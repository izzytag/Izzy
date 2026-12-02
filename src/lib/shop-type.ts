/**
 * Shop / Menu Card split (onboarding choice, 2026-12-02).
 *
 * Stored on the profiles row as shop_type (text, 'shop' |
 * 'menu', default 'shop') — see supabase/0015_shop_type.sql.
 * 'shop' is today's product shop, unchanged. 'menu' is a
 * restaurant menu card on the same link and catalogue: menu
 * wording in the dashboard, prices shown on the items, the
 * saved order (cart) lists items and quantities only — no
 * prices, no total, because tax differs per item — and no
 * WhatsApp ordering.
 *
 * Code must keep working before migration 0015 is applied: a
 * missing column reads as 'shop' everywhere (today's
 * behaviour), and saves retry without the field plus an
 * honest toast instead of pretending. Mirrors the 0013/0014
 * patterns in whatsapp-orders.ts / brand-color.ts.
 */

export type ShopType = "shop" | "menu";

/** The seller's type. Only an exact 'menu' is a menu; everything else (missing, null, unknown) is a shop. */
export function shopTypeOf(
  profile: { shop_type?: string | null } | null | undefined,
): ShopType {
  return profile?.shop_type === "menu" ? "menu" : "shop";
}

export function isMenu(
  profile: { shop_type?: string | null } | null | undefined,
): boolean {
  return shopTypeOf(profile) === "menu";
}

/** Category suggestions offered in the Add Dish form (menu mode). */
export const MENU_CATEGORIES = [
  "Starters",
  "Main Course",
  "Breads & Rice",
  "Desserts",
  "Drinks",
] as const;

/**
 * Dashboard/storefront wording per type, so every screen says
 * the same words. Shop wording is exactly today's copy.
 */
export type TypeWords = {
  /** "shop" | "menu" — used inside sentences. */
  place: string;
  /** "My Shop" | "My Menu" — nav / page title. */
  myPlace: string;
  /** "Products" | "Menu items" — nav / page title. */
  items: string;
  /** "product" | "dish" — singular, lowercase. */
  item: string;
  /** "products" | "dishes" — plural, lowercase. */
  itemsLower: string;
  /** "Add product" | "Add Dish" — primary add button. */
  addItem: string;
};

export function typeWords(type: ShopType): TypeWords {
  return type === "menu"
    ? {
        place: "menu",
        myPlace: "My Menu",
        items: "Menu items",
        item: "dish",
        itemsLower: "dishes",
        addItem: "Add Dish",
      }
    : {
        place: "shop",
        myPlace: "My Shop",
        items: "Products",
        item: "product",
        itemsLower: "products",
        addItem: "Add product",
      };
}

/**
 * True when a Supabase/PostgREST error says the shop_type
 * column does not exist yet (migration 0015 not applied).
 * Used by saves to fail honestly instead of a raw error.
 */
export function isMissingShopTypeColumnError(
  error: { message?: string; code?: string } | null | undefined,
): boolean {
  if (!error) return false;
  const message = (error.message ?? "").toLowerCase();
  const mentionsColumn = message.includes("shop_type");
  const missing =
    message.includes("could not find") ||
    message.includes("does not exist") ||
    message.includes("schema cache") ||
    error.code === "PGRST204" ||
    error.code === "42703";
  return mentionsColumn && missing;
}

/** Copy of a profiles patch with the shop_type field removed (fallback save). */
export function withoutShopTypeField<T extends Record<string, unknown>>(
  patch: T,
): Omit<T, "shop_type"> {
  const { shop_type: _type, ...rest } = patch as Record<string, unknown>;
  return rest as Omit<T, "shop_type">;
}
