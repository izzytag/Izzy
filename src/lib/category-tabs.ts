/**
 * Storefront category tabs: small pills at the top of the shop
 * page ("All | Jeans | Cake | Shake") that filter the product
 * grid. Categories come from the products themselves — the
 * distinct, non-empty category values among the shop's live
 * products, in the order they first appear in product order.
 * The tab row only shows when a shop has 2+ categories; smaller
 * shops keep today's page exactly.
 */

export type Categorizable = { category?: string | null };

/** Distinct categories among the given (live) products, in
 * first-appearance order. Blank/missing categories are skipped.
 * Grouping is case-insensitive ("Cake" and "cake" are one tab);
 * the first-seen casing is what displays. */
export function deriveCategories(items: Categorizable[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const category = item.category?.trim();
    if (!category) continue;
    const key = category.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(category);
  }
  return out;
}

/** Whether the tab row should render at all. */
export function shouldShowCategoryTabs(items: Categorizable[]): boolean {
  return deriveCategories(items).length >= 2;
}

/** Products for the selected tab. `null` (the "All" tab) returns
 * every product, including ones with no category. */
export function filterByCategory<T extends Categorizable>(items: T[], selected: string | null): T[] {
  if (!selected) return items;
  const key = selected.trim().toLowerCase();
  return items.filter((item) => item.category?.trim().toLowerCase() === key);
}
