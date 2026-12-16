/**
 * Subscription gating (Mukesh, 2026-12-16).
 *
 * Free: one page/outlet link is live and the owner can upload
 * unlimited dishes/photos, but customers see only the first
 * FREE_PUBLIC_ITEM_LIMIT items. The rest stay saved and hidden.
 * Pro (₹99/month for that outlet/account): every item shows.
 * Multiple restaurant: the first outlet is the free live link;
 * every other outlet link stays locked until that outlet has an
 * active Pro subscription (its own, or the franchise combined
 * bill granting it Pro). Paying unlocks that outlet only.
 */
export const FREE_PUBLIC_ITEM_LIMIT = 5;

export function gatePublicItems<T>(
  items: T[],
  isPro: boolean,
): { visible: T[]; hiddenCount: number } {
  if (isPro) return { visible: items, hiddenCount: 0 };
  const visible = items.slice(0, FREE_PUBLIC_ITEM_LIMIT);
  return { visible, hiddenCount: Math.max(0, items.length - visible.length) };
}

/**
 * Is this public page live for customers?
 * - Not a franchise outlet (Single / Shop): always live.
 * - First outlet of a franchise: live (the free link).
 * - Later outlets: live only when that outlet is Pro.
 * outletIndex is 0-based in outlet creation order; null when the
 * page is not an outlet or the order could not be resolved (fail
 * open for the free link, never lock a page by mistake).
 */
export function isOutletLive(outletIndex: number | null, isPro: boolean): boolean {
  if (outletIndex === null || outletIndex <= 0) return true;
  return isPro;
}

export function hiddenItemsPrompt(hiddenCount: number): string | null {
  if (hiddenCount <= 0) return null;
  return `${hiddenCount} ${hiddenCount === 1 ? "item is" : "items are"} saved but hidden from customers on the Free plan. Customers see your first ${FREE_PUBLIC_ITEM_LIMIT} items.`;
}
