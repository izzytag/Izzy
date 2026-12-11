import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Eye, Pencil, Plus, QrCode, Trash2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  deleteFranchiseOutletDish,
  saveFranchiseOutletDish,
  type FranchiseOutletDetailData,
  type FranchiseOutletDishView,
} from "@/lib/franchise.functions";
import {
  FRANCHISE_MENU_CATEGORIES,
  franchiseOutletStatus,
  franchiseOutletStatusLabel,
  outletMenuPreviewDishes,
  validateFranchiseDish,
} from "@/lib/franchise";
import { FranchiseMenuPreview } from "@/components/FranchiseMenuPreview";
import { OutletPriceRow } from "@/components/FranchiseMasterMenu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** The outlet object the outlet-detail server function returns. */
export type FranchiseOutletDetail = Extract<
  FranchiseOutletDetailData,
  { available: true; outlet: object }
>["outlet"];

/**
 * One outlet's management view, opened by tapping an outlet on
 * the franchise home page. The head office sees — and can change —
 * everything about this outlet's menu: the master dishes with
 * this outlet's prices, the outlet's own dishes, its page link
 * and QR, and a preview of the menu exactly as customers see it.
 * Outlet dishes are real product rows on this outlet's page
 * only; a republish of the master menu never touches them.
 */
export function FranchiseOutletView({
  outlet,
  onChanged,
}: {
  outlet: FranchiseOutletDetail;
  onChanged: () => void;
}) {
  const status = franchiseOutletStatus(outlet);
  const pageUrl = `https://izzytag.shop/${outlet.outletUsername}`;
  const previewDishes = outletMenuPreviewDishes(
    outlet.dishes,
    outlet.overrides,
    outlet.outletUserId,
    outlet.ownDishes,
  );

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(pageUrl);
      toast.success("Page link copied.");
    } catch {
      toast.error("Could not copy the link — copy it from the address bar.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm">
          <Link
            to="/dashboard/franchise"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            ← All outlets
          </Link>
        </p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{outlet.name}</h1>
        <p className="mt-1 text-base text-muted-foreground">
          @{outlet.outletUsername}
          {outlet.area ? ` · ${outlet.area}` : ""}
          {outlet.landmark ? ` · ${outlet.landmark}` : ""} · {outlet.liveDishCount} franchise dish
          {outlet.liveDishCount === 1 ? "" : "es"} live · {franchiseOutletStatusLabel(status)}
        </p>
      </div>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="flex items-center gap-2 font-bold">
          <QrCode className="h-5 w-5" />
          This outlet&apos;s page
        </h2>
        <p className="mt-2 break-all text-sm">
          <a
            href={pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            {pageUrl}
          </a>
        </p>
        <div className="mt-4 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="rounded-xl bg-white p-3 ring-1 ring-border">
            <QRCodeSVG value={`${pageUrl}?src=qr`} size={140} />
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Print this QR at the outlet — customers scan it to see this outlet&apos;s menu.
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild className="min-h-[44px]">
            <Link to="/$username" params={{ username: outlet.outletUsername }}>
              <Eye className="h-4 w-4" />
              View as customer
            </Link>
          </Button>
          <Button variant="outline" onClick={() => void copyLink()} className="min-h-[44px]">
            <Copy className="h-4 w-4" />
            Copy page link
          </Button>
        </div>
      </section>

      <FranchiseMenuPreview
        franchiseName={outlet.name}
        dishes={previewDishes}
        heading={`Menu at ${outlet.name} — as customers see it`}
      />

      <OutletDishesSection outlet={outlet} onChanged={onChanged} />

      {outlet.dishes.length > 0 ? (
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">Prices at this outlet</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Leave a price blank to use the master price. Save, then publish the menu from the Menu
            items tab to make it live.
          </p>
          <div className="mt-3 space-y-3">
            {outlet.dishes.map((dish) => (
              <div key={dish.id} className="rounded-lg bg-muted/50 p-3">
                <p className="text-sm font-semibold">
                  {dish.name} · master price {dish.price}
                </p>
                <div className="mt-2">
                  <OutletPriceRow
                    franchiseId={outlet.franchiseId}
                    dishId={dish.id}
                    dishName={dish.name}
                    masterPrice={dish.price}
                    outlet={outlet}
                    override={outlet.overrides.find((o) => o.dishId === dish.id)?.price ?? ""}
                    onChanged={onChanged}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function OutletDishesSection({
  outlet,
  onChanged,
}: {
  outlet: FranchiseOutletDetail;
  onChanged: () => void;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<string>("Main Course");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  function resetForm() {
    setName("");
    setPrice("");
    setDescription("");
    setImage("");
    setCategory("Main Course");
    setEditingId(null);
  }

  function startEdit(dish: FranchiseOutletDishView) {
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
    }) =>
      saveFranchiseOutletDish({
        data: {
          franchiseId: outlet.franchiseId,
          outletUserId: outlet.outletUserId,
          ...input,
        },
      }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(
          editingId
            ? "Dish updated — it is live on this outlet's page."
            : "Dish added — it is live on this outlet's page only.",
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
    mutationFn: (dishId: string) =>
      deleteFranchiseOutletDish({
        data: { franchiseId: outlet.franchiseId, outletUserId: outlet.outletUserId, dishId },
      }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success("Dish removed from this outlet's page.");
        onChanged();
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not remove the dish. Please try again."),
  });

  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="font-bold">Dishes only at this outlet</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Extra dishes just for {outlet.name} — they go live on this outlet&apos;s page straight away
        and never appear at other outlets. A republish of the master menu never touches them.
      </p>
      {outlet.ownDishes.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No outlet-only dishes yet. Add the first one below.
        </p>
      ) : (
        <ul className="mt-3 divide-y">
          {outlet.ownDishes.map((dish) => (
            <li key={dish.id} className="py-3">
              <div className="flex min-h-[44px] items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {dish.name} · {dish.price}{" "}
                    <Badge variant="secondary">Only at this outlet</Badge>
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
            <Label htmlFor="outlet-dish-name">Dish name</Label>
            <Input
              id="outlet-dish-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Bandra Special Thali"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="outlet-dish-price">Price</Label>
            <Input
              id="outlet-dish-price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="₹299"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="outlet-dish-category">Category</Label>
            <select
              id="outlet-dish-category"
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
            <Label htmlFor="outlet-dish-image">Photo link (optional)</Label>
            <Input
              id="outlet-dish-image"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="/examples/spice-veg-biryani.webp"
              autoComplete="off"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="outlet-dish-description">Description (optional)</Label>
          <Textarea
            id="outlet-dish-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Only served at this outlet."
            rows={2}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={save.isPending} className="min-h-[44px] w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            {save.isPending ? "Saving…" : editingId ? "Save changes" : "Add dish to this outlet"}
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
  );
}
