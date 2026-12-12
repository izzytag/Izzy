import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Images, Pencil, Plus, Trash2 } from "lucide-react";
import {
  deleteFranchiseDish,
  publishFranchiseMenu,
  saveFranchiseDish,
  setFranchisePriceOverride,
  type FranchiseDashboardData,
  type FranchiseDishView,
  type FranchiseOutletView,
} from "@/lib/franchise.functions";
import { type MenuPreviewDish } from "@/lib/franchise";
import { FranchiseMenuPreview } from "@/components/FranchiseMenuPreview";
import { ProductFormPopup, type ProductFormData } from "@/components/ProductFormPopup";
import { FranchiseBulkMenuPopup } from "@/components/FranchiseBulkMenu";
import type { LinkRow } from "@/components/DashboardLinkItem";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** The franchise object the dashboard server function returns. */
export type FranchiseMasterMenuData = Extract<
  FranchiseDashboardData,
  { available: true; franchise: object }
>["franchise"];

/**
 * A master-menu dish as the "Add Dish" pop-up reads it. The
 * pop-up only reads these fields (see fromLink), so the rest
 * of the links row is filled with safe defaults.
 */
export function franchiseDishToLinkRow(dish: {
  id: string;
  name: string;
  price: string;
  description: string;
  image: string | null;
  imageUrls?: string[];
  category: string;
  optionLabel?: string | null;
  options?: string[];
  optionPrices?: string[];
}): LinkRow {
  const imageUrls =
    dish.imageUrls && dish.imageUrls.length > 0 ? dish.imageUrls : dish.image ? [dish.image] : [];
  return {
    id: dish.id,
    title: dish.name,
    price: dish.price || null,
    description: dish.description || null,
    image_urls: imageUrls,
    category: dish.category || null,
    option_label: dish.optionLabel ?? null,
    options: dish.options ?? [],
    option_prices: dish.optionPrices ?? [],
  } as unknown as LinkRow;
}

/**
 * Master menu manager — the one place a franchise owner builds
 * the shared menu. Lives on the "Menu items" tab
 * (/dashboard/products) for franchise owners, NOT on the
 * franchise home page: home is header + bill + outlets only.
 *
 * Dish creation is the SAME "Add Dish" pop-up a
 * single-restaurant owner uses (ProductFormPopup, menu mode):
 * dish photos (upload), dish name, price, category chips with
 * one option (name + choices + a price per choice), and
 * description — nothing more, nothing less. Add/edit/remove
 * master dishes, per-outlet price overrides, and "Publish menu
 * to all outlets" — publishing still runs the same server logic
 * as before (master dishes copied to every linked outlet,
 * overrides applied, each outlet's own dishes untouched). With
 * no outlets yet it publishes to the franchise's own menu link
 * page. Single-restaurant and shop users never see this:
 * their Menu items tab is unchanged.
 */
export function FranchiseMasterMenu({
  franchise,
  userId,
  onChanged,
}: {
  franchise: FranchiseMasterMenuData;
  userId: string;
  onChanged: () => void;
}) {
  const publish = useMutation({
    mutationFn: () => publishFranchiseMenu({ data: { franchiseId: franchise.id } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(
          result.outlets === 0
            ? "Menu published — live on your menu link."
            : `Menu published to ${result.outlets} outlet${result.outlets === 1 ? "" : "s"} — ${result.dishes} dishes live.`,
        );
        onChanged();
      } else if ("unavailable" in result && result.unavailable) {
        toast.error("Franchise is not set up yet — the database update has not been applied.");
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not publish the menu. Please try again."),
  });

  return (
    <div className="space-y-6">
      <MenuSection
        franchiseId={franchise.id}
        franchiseName={franchise.name}
        dishes={franchise.dishes}
        outlets={franchise.outlets}
        overrides={franchise.overrides}
        userId={userId}
        onChanged={onChanged}
      />

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">Publish to all outlets</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Publishing puts the current master menu on your franchise menu link as well as every
          outlet page — with each outlet&apos;s own prices where you set them. An outlet&apos;s own
          dishes are never touched.
        </p>
        <Button
          onClick={() => publish.mutate()}
          disabled={publish.isPending || franchise.dishes.length === 0}
          className="mt-3 min-h-[44px] w-full sm:w-auto"
        >
          {publish.isPending ? "Publishing…" : "Publish menu to all outlets"}
        </Button>
      </section>
    </div>
  );
}

function MenuSection({
  franchiseId,
  franchiseName,
  dishes,
  outlets,
  overrides,
  userId,
  onChanged,
}: {
  franchiseId: string;
  franchiseName: string;
  dishes: FranchiseMasterMenuData["dishes"];
  outlets: FranchiseOutletView[];
  overrides: FranchiseMasterMenuData["overrides"];
  userId: string;
  onChanged: () => void;
}) {
  /** The dish being added or edited in the pop-up (null = closed). */
  const [popupDish, setPopupDish] = useState<FranchiseDishView | "new" | null>(null);
  /** Bulk upload + AI pop-up — same as a single restaurant's. */
  const [bulkOpen, setBulkOpen] = useState(false);

  // Live preview: the saved dishes, as customers see them.
  const previewDishes: MenuPreviewDish[] = dishes.map((d) => ({
    ...d,
    source: "master" as const,
  }));

  const save = useMutation({
    mutationFn: (input: { dishId?: string; data: ProductFormData }) =>
      saveFranchiseDish({
        data: {
          franchiseId,
          ...(input.dishId ? { dishId: input.dishId } : {}),
          name: input.data.title,
          description: input.data.description ?? "",
          price: input.data.price ?? "",
          image: input.data.image_urls[0] ?? "",
          imageUrls: input.data.image_urls,
          category: input.data.category ?? "",
          optionLabel: input.data.option_label,
          options: input.data.options,
          optionPrices: input.data.option_prices,
        },
      }),
    onSuccess: (result, input) => {
      if (result.ok) {
        if (result.degraded) {
          toast.success(
            "Dish saved — but its options and extra photos need the menu database update first. Edit the dish again after the update to add them.",
          );
        } else {
          toast.success(
            input.dishId
              ? "Dish updated in the master menu. Publish to send the change to all outlets."
              : "Dish added to the master menu. Publish to send it to all outlets.",
          );
        }
        onChanged();
      } else if ("unavailable" in result && result.unavailable) {
        toast.error("Franchise is not set up yet — the database update has not been applied.");
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not save the dish. Please try again."),
  });

  const remove = useMutation({
    mutationFn: (dishId: string) => deleteFranchiseDish({ data: { franchiseId, dishId } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success("Dish removed from the master menu. Publish to take it off outlet pages.");
        onChanged();
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not remove the dish. Please try again."),
  });

  return (
    <>
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">Master menu</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          One menu for every outlet — publish once, live everywhere.
        </p>
        {dishes.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No dishes yet. Add the first one below.
          </p>
        ) : (
          <ul className="mt-3 divide-y">
            {dishes.map((dish) => (
              <li key={dish.id} className="py-3">
                <div className="flex min-h-[44px] items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {dish.name}
                      {dish.price ? ` · ${dish.price}` : ""}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {dish.category}
                      {dish.description ? ` · ${dish.description}` : ""}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${dish.name}`}
                    onClick={() => setPopupDish(dish)}
                    className="min-h-[44px] min-w-[44px] shrink-0"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${dish.name}`}
                    onClick={() => remove.mutate(dish.id)}
                    disabled={remove.isPending}
                    className="min-h-[44px] min-w-[44px] shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {outlets.length > 0 && (
                  <div className="mt-2 space-y-2 rounded-lg bg-muted/50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Price per outlet
                    </p>
                    {outlets.map((outlet) => (
                      <OutletPriceRow
                        key={outlet.outletUserId}
                        franchiseId={franchiseId}
                        dishId={dish.id}
                        dishName={dish.name}
                        masterPrice={dish.price}
                        outlet={outlet}
                        override={
                          overrides.find(
                            (o) => o.dishId === dish.id && o.outletUserId === outlet.outletUserId,
                          )?.price ?? ""
                        }
                        onChanged={onChanged}
                      />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button onClick={() => setPopupDish("new")} className="min-h-[44px] w-full sm:w-auto">
            <Plus className="h-4 w-4" /> Add Dish
          </Button>
          <Button
            variant="outline"
            onClick={() => setBulkOpen(true)}
            aria-haspopup="dialog"
            className="min-h-[44px] w-full sm:w-auto"
          >
            <Images className="h-4 w-4" /> Upload photos in bulk
          </Button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Upload up to 20 dish photos at once and let AI draft the dishes — check each one, add
          prices, then publish to every outlet.
        </p>
      </section>
      <FranchiseMenuPreview franchiseName={franchiseName} dishes={previewDishes} />
      <ProductFormPopup
        menuMode
        open={popupDish !== null}
        onOpenChange={(o) => {
          if (!o) setPopupDish(null);
        }}
        userId={userId}
        link={popupDish && popupDish !== "new" ? franchiseDishToLinkRow(popupDish) : null}
        onSaveNew={(data) => save.mutate({ data })}
        onSaveEdit={(id, data) => save.mutate({ dishId: id, data })}
        onDelete={(id) => remove.mutate(id)}
      />
      <FranchiseBulkMenuPopup
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        franchiseId={franchiseId}
        userId={userId}
        existingTitles={dishes.map((d) => d.name)}
        onDishesAdded={() => onChanged()}
      />
    </>
  );
}

export function OutletPriceRow({
  franchiseId,
  dishId,
  dishName,
  masterPrice,
  outlet,
  override,
  onChanged,
}: {
  franchiseId: string;
  dishId: string;
  dishName: string;
  masterPrice: string;
  outlet: FranchiseOutletView;
  override: string;
  onChanged: () => void;
}) {
  const [value, setValue] = useState(override);
  const save = useMutation({
    mutationFn: (price: string) =>
      setFranchisePriceOverride({
        data: { franchiseId, outletUserId: outlet.outletUserId, dishId, price },
      }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(`Price for ${dishName} at ${outlet.name} saved. Publish to make it live.`);
        onChanged();
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not save the price. Please try again."),
  });

  return (
    <div className="flex min-h-[44px] items-center gap-2">
      <span className="min-w-0 flex-1 truncate text-sm">{outlet.name}</span>
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={masterPrice}
        autoComplete="off"
        aria-label={`${dishName} price at ${outlet.name}`}
        inputMode="numeric"
        className="h-11 w-28 shrink-0"
      />
      <Button
        variant="outline"
        size="sm"
        disabled={save.isPending || value === override}
        onClick={() => save.mutate(value.trim())}
        className="min-h-[44px] shrink-0"
      >
        {save.isPending ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}
