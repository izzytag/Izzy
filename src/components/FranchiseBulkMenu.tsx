import { toast } from "sonner";
import { BulkCataloguePopup } from "@/components/BulkCataloguePopup";
import type { BulkPublishItem } from "@/components/BulkCatalogue";
import {
  addFranchiseDishesBulk,
  addFranchiseOutletDishesBulk,
  publishFranchiseMenu,
} from "@/lib/franchise.functions";
import { normalizeDishPrice } from "@/lib/franchise";

/** One master-menu dish added by a bulk publish, as the
 *  onboarding and dashboard lists read it. */
export type FranchiseBulkDish = {
  id: string;
  name: string;
  price: string;
  category: string;
  description: string;
  image: string;
  imageUrls: string[];
  optionLabel: string | null;
  options: string[];
  optionPrices: string[];
};

/**
 * Bulk upload + AI for the franchise master menu — the SAME
 * pop-up a single-restaurant owner uses ("Upload photos in
 * bulk" → "Create my catalogue with AI"), pointed at the master
 * menu instead of the owner's own shop rows. Upload up to 20
 * photos, AI groups/names/describes (or group manually), review
 * each dish, add prices, then Publish: the batch is saved to
 * the master menu and published to the head-office page and
 * every outlet in the same tap, preserving each outlet's
 * removed/reordered state (publishFranchiseMenu syncs, it does
 * not reset). Nothing is saved before Publish.
 *
 * Used in both places the master menu is built — the onboarding
 * shared-menu step and the dashboard Menu items tab — mirroring
 * how the Add Dish pop-up is offered in both.
 */
export function FranchiseBulkMenuPopup({
  open,
  onOpenChange,
  franchiseId,
  userId,
  existingTitles,
  onDishesAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  franchiseId: string;
  userId: string;
  /** Master-menu dish names, sent to AI as naming-style examples. */
  existingTitles: string[];
  onDishesAdded: (dishes: FranchiseBulkDish[]) => void;
}) {
  async function publishToMasterMenu(
    items: BulkPublishItem[],
  ): Promise<{ published: number; error?: string }> {
    let added: Awaited<ReturnType<typeof addFranchiseDishesBulk>>;
    try {
      added = await addFranchiseDishesBulk({
        data: {
          franchiseId,
          dishes: items.map((item) => ({
            name: item.title,
            description: item.description,
            price: item.price,
            imageUrls: item.imageUrls,
            category: item.category,
          })),
        },
      });
    } catch {
      return {
        published: 0,
        error: "Could not add the dishes. Check your connection and try again.",
      };
    }
    if (!added.ok) {
      return {
        published: 0,
        error:
          "unavailable" in added && added.unavailable
            ? "Franchise is not set up yet — the database update has not been applied."
            : "error" in added
              ? added.error
              : "Could not add the dishes. Please try again.",
      };
    }
    const dishes: FranchiseBulkDish[] = items.map((item, i) => ({
      id: added.dishIds[i] ?? `local-${Date.now()}-${i}`,
      name: item.title.trim(),
      price: normalizeDishPrice(item.price) ?? item.price.trim(),
      category: item.category,
      description: item.description,
      image: item.imageUrls[0] ?? "",
      imageUrls: item.imageUrls,
      optionLabel: null,
      options: [],
      optionPrices: [],
    }));
    onDishesAdded(dishes);
    if (added.degraded) {
      toast.success(
        "Dishes saved — but their extra photos need the menu database update first. Edit a dish after the update to add them.",
      );
    }
    // Same publish sync as the dashboard's "Publish menu to all
    // outlets": head-office page + every outlet, each outlet's
    // removed/reordered state preserved. If this step fails the
    // dishes are still in the master menu — say so plainly.
    try {
      const published = await publishFranchiseMenu({ data: { franchiseId } });
      if (!published.ok) {
        toast.error(
          "Dishes added to the master menu, but publishing to outlets did not finish. Publish again from the Menu items tab.",
        );
      }
    } catch {
      toast.error(
        "Dishes added to the master menu, but publishing to outlets did not finish. Publish again from the Menu items tab.",
      );
    }
    return { published: dishes.length };
  }

  return (
    <BulkCataloguePopup
      open={open}
      onOpenChange={onOpenChange}
      menuMode
      userId={userId}
      existingItemCount={0}
      nextPosition={0}
      // The master menu has no Free per-dish cap (billing is
      // ₹99/month per outlet) — every reviewed dish publishes.
      isPro
      existingTitles={existingTitles.slice(0, 10)}
      itemNoun="dish"
      publishDestination="your master menu and every outlet"
      onPublishGroups={publishToMasterMenu}
      onPublished={() => onOpenChange(false)}
    />
  );
}

/**
 * Bulk upload + AI for ONE outlet's own menu — the same pop-up,
 * pointed at that outlet only (Mukesh nav spec, 2026-12-13:
 * Edit an outlet → add food to that outlet's menu, image upload
 * like the live website). Published dishes go live on this
 * outlet's page only and never appear at other outlets.
 */
export function FranchiseOutletBulkMenuPopup({
  open,
  onOpenChange,
  franchiseId,
  outletUserId,
  outletName,
  userId,
  existingTitles,
  onDishesAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  franchiseId: string;
  outletUserId: string;
  outletName: string;
  userId: string;
  existingTitles: string[];
  onDishesAdded: () => void;
}) {
  async function publishToOutlet(
    items: BulkPublishItem[],
  ): Promise<{ published: number; error?: string }> {
    try {
      const added = await addFranchiseOutletDishesBulk({
        data: {
          franchiseId,
          outletUserId,
          dishes: items.map((item) => ({
            name: item.title,
            description: item.description,
            price: item.price,
            imageUrls: item.imageUrls,
            category: item.category,
          })),
        },
      });
      if (!added.ok) {
        return { published: 0, error: added.error };
      }
      onDishesAdded();
      return { published: added.added };
    } catch {
      return {
        published: 0,
        error: "Could not add the dishes. Check your connection and try again.",
      };
    }
  }

  return (
    <BulkCataloguePopup
      open={open}
      onOpenChange={onOpenChange}
      menuMode
      userId={userId}
      existingItemCount={0}
      nextPosition={0}
      isPro
      existingTitles={existingTitles.slice(0, 10)}
      itemNoun="dish"
      publishDestination={`${outletName} only`}
      onPublishGroups={publishToOutlet}
      onPublished={() => onOpenChange(false)}
    />
  );
}
