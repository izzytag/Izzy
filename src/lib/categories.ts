/**
 * Business categories offered in onboarding and in My Shop.
 * Stored as free text in profiles.category (see
 * supabase/0006_profile_category.sql) — the list lives here so both
 * surfaces always offer exactly the same options.
 */
export const BUSINESS_CATEGORIES = [
  "Fashion & Clothing",
  "Beauty & Cosmetics",
  "Food & Bakery",
  "Electronics",
  "Home & Lifestyle",
  "Jewellery & Accessories",
  "Services",
  "Other",
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

/** Business categories offered when the page is a Menu Card. */
export const MENU_BUSINESS_CATEGORIES = [
  "Restaurant",
  "Cafe",
  "Cloud Kitchen",
  "Bakery & Desserts",
  "Fast Food",
  "Other",
] as const;

/** The category list for a page type — shops keep today's list. */
export function businessCategoriesFor(type: "shop" | "menu"): readonly string[] {
  return type === "menu" ? MENU_BUSINESS_CATEGORIES : BUSINESS_CATEGORIES;
}
