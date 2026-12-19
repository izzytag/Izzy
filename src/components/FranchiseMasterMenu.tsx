import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, Images, Pencil, Search, ShoppingBag, Trash2 } from "lucide-react";
import {
  addFranchiseDishesBulk,
  deleteFranchiseDish,
  deleteFranchiseMenu,
  publishFranchiseMenu,
  saveFranchiseDish,
  type FranchiseDashboardData,
  type FranchiseDishView,
} from "@/lib/franchise.functions";
import { dishPhotoUrls } from "@/lib/franchise";
import { ProductFormPopup, type ProductFormData } from "@/components/ProductFormPopup";
import { FranchiseBulkMenuPopup } from "@/components/FranchiseBulkMenu";
import { MenuPhotoPopup, type MenuPhotoPublishDish } from "@/components/MenuPhotoPopup";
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
        toast.error(
          "Multiple restaurants are not set up yet — the database update has not been applied.",
        );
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
        dishes={franchise.dishes}
        userId={userId}
        onChanged={onChanged}
      />

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">Publish to all outlets</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Publishing puts the current shared menu on your brand menu link as well as every outlet
          page — with each outlet&apos;s own prices where you set them. An outlet&apos;s own dishes
          are never touched.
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

/**
 * One dish card, styled exactly like a live dashboard Menu
 * items card (DashboardLinkItem): big square photo, name,
 * price, summary line; tapping the card opens the Add/Edit
 * Dish pop-up. The footer carries the dish status and a
 * status instead of the single-restaurant Live/Hidden switch
 * (shared dishes publish to outlets together). Delete lives
 * inside Edit Dish only, with confirm (Batch A, 2026-12-15).
 */
export function MenuDishCard({
  name,
  price,
  category,
  image,
  imageUrls,
  photoCount,
  statusLabel,
  onEdit,
}: {
  name: string;
  price: string;
  category: string;
  image: string | null;
  /** All photos (live rows store them here); cover is the first. */
  imageUrls?: string[];
  photoCount: number;
  statusLabel: string;
  onEdit: () => void;
}) {
  // Same cover selection as live DashboardLinkItem: first of
  // image_urls, legacy single image only as fallback.
  const photos = dishPhotoUrls({ image, imageUrls });
  const cover = photos[0] ?? null;
  // A photo that fails to load must show the clean letter
  // placeholder, never the browser broken-image icon
  // (Mukesh screenshot 2026-12-13).
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const showCover = cover && failedCover !== cover ? cover : null;
  const count = Math.max(photoCount, photos.length);
  const summary = `Dish${category ? ` · ${category}` : ""} · ${
    count ? `${count} photo${count === 1 ? "" : "s"}` : "No photo yet"
  }`;
  return (
    <li className="relative flex flex-col overflow-hidden rounded-2xl border bg-background">
      <button
        className="block w-full touch-manipulation text-left"
        onClick={onEdit}
        aria-label={`Edit ${name}`}
      >
        {showCover ? (
          <img
            src={showCover}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedCover(showCover)}
            className="aspect-square w-full object-cover"
          />
        ) : (
          <span className="flex aspect-square w-full items-center justify-center bg-muted text-2xl font-bold text-muted-foreground">
            {(name || "?")[0]?.toUpperCase()}
          </span>
        )}
        <span className="block p-3 pb-1">
          <span className="flex items-start gap-1.5 font-semibold">
            <span className="line-clamp-2 min-w-0 break-words">{name}</span>
            <Pencil className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </span>
          {price ? (
            <span className="line-clamp-2 break-words text-base font-bold leading-tight">{price}</span>
          ) : (
            <span className="line-clamp-2 break-words text-sm leading-tight text-muted-foreground">No price yet</span>
          )}
          <span className="line-clamp-2 break-words text-sm text-muted-foreground">{summary}</span>
        </span>
      </button>
      <div className="mt-auto border-t px-3 py-1">
        <div className="flex min-h-[44px] items-center justify-between gap-2">
          <span className="line-clamp-2 min-w-0 break-words text-sm font-semibold leading-tight">{statusLabel}</span>
        </div>
      </div>
    </li>
  );
}

function MenuSection({
  franchiseId,
  dishes,
  userId,
  onChanged,
}: {
  franchiseId: string;
  dishes: FranchiseMasterMenuData["dishes"];
  userId: string;
  onChanged: () => void;
}) {
  /** The dish being added or edited in the pop-up (null = closed). */
  const [popupDish, setPopupDish] = useState<FranchiseDishView | "new" | null>(null);
  /** Bulk upload + AI pop-up — same as a single restaurant's. */
  const [bulkOpen, setBulkOpen] = useState(false);
  const [menuPhotoOpen, setMenuPhotoOpen] = useState(false);
  const [confirmingDeleteMenu, setConfirmingDeleteMenu] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visibleDishes = q ? dishes.filter((d) => d.name.toLowerCase().includes(q)) : dishes;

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
        } else if (result.published === false) {
          toast.success(
            "Dish saved in the master menu. Tap Publish menu to all outlets to send it live.",
          );
        } else {
          toast.success(
            input.dishId
              ? "Dish updated — live on all outlet menus."
              : "Dish added — live on all outlet menus.",
          );
        }
        onChanged();
      } else if ("unavailable" in result && result.unavailable) {
        toast.error(
          "Multiple restaurants are not set up yet — the database update has not been applied.",
        );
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
        toast.success("Dish deleted — it is off the shared menu and every outlet page.");
        onChanged();
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not delete the dish. Please try again."),
  });

  const deleteMenu = useMutation({
    mutationFn: () => deleteFranchiseMenu({ data: { franchiseId } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(
          "Menu deleted. Your outlets and their own dishes are untouched — build a new menu any time.",
        );
        setConfirmingDeleteMenu(false);
        onChanged();
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not delete the menu. Please try again."),
  });

  // Photo se Menu publish (Multiple): draft dishes join the master
  // menu with no photo (list format on outlets) and publish to all
  // outlets in the same tap, like the bulk photo flow.
  async function publishMenuPhotoDishes(dishes: MenuPhotoPublishDish[]) {
    try {
      const added = await addFranchiseDishesBulk({
        data: {
          franchiseId,
          dishes: dishes.map((dish) => {
            const vegLabel = dish.veg === "veg" ? "Veg" : dish.veg === "non-veg" ? "Non-veg" : dish.veg === "egg" ? "Egg" : "";
            return {
              name: dish.title,
              description: [vegLabel, dish.description].filter(Boolean).join(" · "),
              price: dish.price,
              imageUrls: dish.imageUrls ?? [],
              category: dish.category,
              optionLabel: dish.options.length ? dish.optionLabel || "Size" : "",
              options: dish.options,
              optionPrices: dish.optionPrices,
            };
          }),
        },
      });
      if (!added.ok) {
        return { published: 0, error: "error" in added ? added.error : "Could not add the dishes." };
      }
      const published = await publishFranchiseMenu({ data: { franchiseId } });
      onChanged();
      if (!published.ok) {
        return {
          published: dishes.length,
          error: "Dishes added to the master menu, but publishing to outlets did not finish. Publish again from this tab.",
        };
      }
      return { published: dishes.length };
    } catch {
      return { published: 0, error: "Could not add the dishes. Check your connection and try again." };
    }
  }

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Menu</h1>
        <p className="mt-1 text-base text-muted-foreground">
          Create and upload dishes, edit or delete them. {dishes.length} dish
          {dishes.length === 1 ? "" : "es"} in the shared menu.
        </p>
      </div>
      <section className="rounded-xl border bg-card p-5 sm:p-6">
        <h2 className="font-bold">Shared menu for all outlets</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Create and upload dishes once for the whole brand. Edit or delete a dish here and it
          changes everywhere; manage each outlet&apos;s own menu and prices separately from that
          outlet on your home page.
        </p>
        <Button
          onClick={() => setPopupDish("new")}
          className="mt-4 min-h-[52px] w-full text-base font-semibold"
        >
          <ShoppingBag className="h-4 w-4" /> Add Dish
        </Button>
        <Button
          variant="outline"
          onClick={() => setBulkOpen(true)}
          aria-haspopup="dialog"
          className="mt-3 min-h-[52px] w-full text-base font-semibold"
        >
          <Images className="h-4 w-4" /> Upload photos in bulk
        </Button>
        <Button
          variant="outline"
          onClick={() => setMenuPhotoOpen(true)}
          aria-haspopup="dialog"
          className="mt-3 min-h-[52px] w-full text-base font-semibold"
        >
          <Camera className="h-4 w-4" /> Create menu from photo
        </Button>
        <p className="mt-2 text-sm text-muted-foreground">
          Tap any dish to edit or delete it. Upload up to 20 dish photos at once and let AI draft
          the dishes — check each one, add prices, then publish to every outlet.
        </p>
        {dishes.length > 0 && (
          <div className="relative mt-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes"
              aria-label="Search dishes"
              className="pl-9"
            />
          </div>
        )}
        {dishes.length === 0 ? (
          <div className="mt-6 text-center">
            <p className="text-base text-muted-foreground">No dishes yet.</p>
            <p className="mx-auto mt-1 max-w-md text-base text-muted-foreground">
              Add your first dish above — one menu for every outlet.
            </p>
          </div>
        ) : visibleDishes.length === 0 ? (
          <div className="mt-6 text-center">
            <p className="text-base text-muted-foreground">No dishes match your search.</p>
            <Button variant="outline" className="mt-3" onClick={() => setQuery("")}>
              Clear search
            </Button>
          </div>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            {visibleDishes.map((dish) => (
              <MenuDishCard
                key={dish.id}
                name={dish.name}
                price={dish.price}
                category={dish.category}
                image={dish.image}
                imageUrls={dish.imageUrls}
                photoCount={dish.imageUrls?.length ?? (dish.image ? 1 : 0)}
                statusLabel="Shared menu"
                onEdit={() => setPopupDish(dish)}
              />
            ))}
          </ul>
        )}
        {dishes.length > 0 && (
          <div className="mt-6 border-t pt-4">
            {confirmingDeleteMenu ? (
              <div role="alert" className="rounded-xl bg-destructive/10 p-4">
                <p className="text-base font-semibold">Delete the whole menu?</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  All {dishes.length} shared dish{dishes.length === 1 ? "" : "es"} come off your
                  brand menu link and every outlet page. Your outlets stay, and dishes that belong
                  to one outlet only are not touched. This cannot be undone.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="destructive"
                    disabled={deleteMenu.isPending}
                    onClick={() => deleteMenu.mutate()}
                    className="min-h-[44px] w-full sm:w-auto"
                  >
                    {deleteMenu.isPending ? "Deleting…" : "Yes, delete the menu"}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={deleteMenu.isPending}
                    onClick={() => setConfirmingDeleteMenu(false)}
                    className="min-h-[44px] w-full sm:w-auto"
                  >
                    Keep my menu
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setConfirmingDeleteMenu(true)}
                className="min-h-[44px] px-2 text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" /> Delete menu
              </Button>
            )}
          </div>
        )}
      </section>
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
      <MenuPhotoPopup
        open={menuPhotoOpen}
        onOpenChange={setMenuPhotoOpen}
        userId={userId}
        onPublish={publishMenuPhotoDishes}
      />
    </>
  );
}
