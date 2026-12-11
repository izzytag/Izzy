import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  deleteFranchiseDish,
  publishFranchiseMenu,
  saveFranchiseDish,
  setFranchisePriceOverride,
  type FranchiseDashboardData,
  type FranchiseDishView,
  type FranchiseOutletView,
} from "@/lib/franchise.functions";
import {
  FRANCHISE_MENU_CATEGORIES,
  normalizeDishPrice,
  validateFranchiseDish,
  type MenuPreviewDish,
} from "@/lib/franchise";
import { FranchiseMenuPreview } from "@/components/FranchiseMenuPreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** The franchise object the dashboard server function returns. */
export type FranchiseMasterMenuData = Extract<
  FranchiseDashboardData,
  { available: true; franchise: object }
>["franchise"];

/**
 * Master menu manager — the one place a franchise owner builds
 * the shared menu. Lives on the "Menu items" tab
 * (/dashboard/products) for franchise owners, NOT on the
 * franchise home page: home is header + bill + outlets only.
 * Add/edit/remove master dishes, per-outlet price overrides,
 * and "Publish menu to all outlets" — publishing still runs the
 * same server logic as before (master dishes copied to every
 * linked outlet, overrides applied, each outlet's own dishes
 * untouched). With no outlets yet it publishes to the
 * franchise's own menu link page. Single-restaurant and shop users never see this:
 * their Menu items tab is unchanged.
 */
export function FranchiseMasterMenu({
  franchise,
  onChanged,
}: {
  franchise: FranchiseMasterMenuData;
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
        onChanged={onChanged}
      />

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">Publish to all outlets</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Publishing puts the current master menu on your franchise menu link as well as every
          outlet page — with each outlet&apos;s own prices where you set them. An outlet&apos;s
          own dishes are never touched.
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
  onChanged,
}: {
  franchiseId: string;
  franchiseName: string;
  dishes: FranchiseMasterMenuData["dishes"];
  outlets: FranchiseOutletView[];
  overrides: FranchiseMasterMenuData["overrides"];
  onChanged: () => void;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<string>("Main Course");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  // Live preview: the saved dishes, plus the dish being typed
  // right now — while editing, the typed values replace that
  // dish in place, so the preview updates with every keystroke
  // and again the moment a dish is saved or removed.
  const previewDishes: MenuPreviewDish[] = (() => {
    const saved: MenuPreviewDish[] = dishes.map((d) => ({ ...d, source: "master" as const }));
    const typedName = name.trim();
    const typedPrice = normalizeDishPrice(price) ?? price.trim();
    if (!typedName && !typedPrice) return saved;
    const draft: MenuPreviewDish = {
      id: editingId ?? "__draft",
      name: typedName || "New dish",
      description: description.trim(),
      price: typedPrice || "—",
      image: image.trim() || null,
      category,
      position: saved.length,
      source: "draft",
    };
    if (editingId) {
      return saved.map((d) =>
        d.id === editingId
          ? {
              ...d,
              name: draft.name,
              description: draft.description,
              price: draft.price,
              image: draft.image,
              category: draft.category,
              source: "draft" as const,
            }
          : d,
      );
    }
    return [...saved, draft];
  })();

  function resetForm() {
    setName("");
    setPrice("");
    setDescription("");
    setImage("");
    setCategory("Main Course");
    setEditingId(null);
  }

  function startEdit(dish: FranchiseDishView) {
    setName(dish.name);
    setPrice(dish.price);
    setDescription(dish.description);
    setImage(dish.image ?? "");
    setCategory(dish.category);
    setEditingId(dish.id);
  }

  const save = useMutation({
    mutationFn: (input: {
      dishId?: string;
      name: string;
      description: string;
      price: string;
      image: string;
      category: string;
    }) => saveFranchiseDish({ data: { franchiseId, ...input } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(
          editingId
            ? "Dish updated in the master menu. Publish to send the change to all outlets."
            : "Dish added to the master menu. Publish to send it to all outlets.",
        );
        resetForm();
        onChanged();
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
                      {dish.name} · {dish.price}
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
                    onClick={() => startEdit(dish)}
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
        <form
          className="mt-4 space-y-3 border-t pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            const validation = validateFranchiseDish({ name, description, price, image, category });
            if (!validation.ok) return void toast.error(validation.error);
            save.mutate({
              ...(editingId ? { dishId: editingId } : {}),
              name: validation.value.name,
              description: validation.value.description,
              price: validation.value.price,
              image: validation.value.image ?? "",
              category: validation.value.category,
            });
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dish-name">Dish name</Label>
              <Input
                id="dish-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Veg Biryani"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dish-price">Price</Label>
              <Input
                id="dish-price"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Enter price"
                autoComplete="off"
                inputMode="numeric"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dish-category">Category</Label>
              <select
                id="dish-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {FRANCHISE_MENU_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dish-image">Photo link (optional)</Label>
              <Input
                id="dish-image"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="e.g. /examples/spice-veg-biryani.webp"
                autoComplete="off"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dish-description">Description (optional)</Label>
            <Textarea
              id="dish-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Seasonal vegetables layered with basmati, served with raita."
              rows={2}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              disabled={save.isPending}
              className="min-h-[44px] w-full sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              {save.isPending ? "Saving…" : editingId ? "Save changes" : "Add dish to master menu"}
            </Button>
            {editingId ? (
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                className="min-h-[44px] w-full sm:w-auto"
              >
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </section>
      <FranchiseMenuPreview franchiseName={franchiseName} dishes={previewDishes} />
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
