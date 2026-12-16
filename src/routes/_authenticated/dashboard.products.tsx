import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ShoppingBag, Search, Images, Eye, Camera } from "lucide-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy } from "@dnd-kit/sortable";
import { supabase } from "@/integrations/supabase/client";
import { accountQuery, linksQuery } from "@/lib/account";
import { franchiseDashboard } from "@/lib/franchise.functions";
import { FranchiseMasterMenu } from "@/components/FranchiseMasterMenu";
import { canAddLink, FREE_LINK_LIMIT } from "@/lib/themes";
import { isCatalogueProduct } from "@/lib/catalogue";
import { proPriceLine } from "@/lib/billing";
import { useRegion } from "@/lib/useRegion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DashboardLinkItem, reorderSubset, type LinkRow } from "@/components/DashboardLinkItem";
import { ProductFormPopup, type ProductFormData } from "@/components/ProductFormPopup";
import { BulkCataloguePopup } from "@/components/BulkCataloguePopup";
import { MenuPhotoPopup, type MenuPhotoPublishDish } from "@/components/MenuPhotoPopup";
import {
  hasOptionFields,
  isMissingOptionColumnError,
  withoutOptionFields,
} from "@/lib/product-categories";
import {
  hasOptionPricesField,
  isMissingOptionPricesColumnError,
  withoutOptionPricesField,
} from "@/lib/option-prices";
import { shopTypeOf, typeWords } from "@/lib/shop-type";
import { nextPosition, positionsToHeal } from "@/lib/product-order";

import { DashboardLoading } from "@/components/DashboardLoading";

export const Route = createFileRoute("/_authenticated/dashboard/products")({
  loader: async ({ context }) => {
    const acc = await context.queryClient.ensureQueryData(accountQuery);
    await context.queryClient.ensureQueryData(linksQuery(acc.user.id));
  },
  pendingComponent: DashboardLoading,
  component: ProductsPage,
});

/**
 * Products — the catalogue manager. Products show as Home-style
 * photo cards (2-column grid on phone, name + price) with a
 * Live/Hidden toggle on each card; tapping a card (or Add
 * product) opens the Add/Edit pop-up — nothing is saved until
 * Save is tapped there. New items start as drafts (switched off),
 * photos are processed on upload, ordering is drag-and-drop, and
 * the free-plan item limit counts product rows only (legacy link
 * rows are never shown here). "Upload photos in bulk" opens the
 * bulk catalogue pop-up (manual grouping or an AI draft, reviewed
 * one product at a time); its in-progress work survives closing
 * and reopening the pop-up.
 *
 * Franchise owners see something else here instead: this tab is
 * where the shared master menu lives now (moved off the franchise
 * home page 2026-12-08) — "Master menu", one menu for every
 * outlet, with publish to all outlets. Single-restaurant and
 * shop users see the catalogue below, exactly as before.
 */
export function ProductsPage() {
  const region = useRegion();
  const { data: acc } = useSuspenseQuery(accountQuery);
  const { data: links } = useSuspenseQuery(linksQuery(acc.user.id));
  const qc = useQueryClient();
  // Is this account a franchise head office? The same query the
  // franchise home uses (cached under one key, so the tab switch
  // is instant after the home page loaded it). Until it resolves
  // we wait rather than flashing the wrong catalogue at a
  // franchise owner; a failed check falls through to the normal
  // catalogue below, never a dead tab.
  const franchiseQuery = useQuery({
    queryKey: ["franchise-dashboard"],
    queryFn: () => franchiseDashboard(),
    retry: false,
  });
  const franchise =
    franchiseQuery.data?.available && franchiseQuery.data.franchise
      ? franchiseQuery.data.franchise
      : null;
  const p = acc.profile;
  const words = typeWords(shopTypeOf(p));
  const menuMode = shopTypeOf(p) === "menu";
  const [popup, setPopup] = useState<{ mode: "new" } | { mode: "edit"; link: LinkRow } | null>(
    null,
  );
  const [bulkOpen, setBulkOpen] = useState(false);
  const [menuPhotoOpen, setMenuPhotoOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "live" | "drafts">("all");

  const setLinks = (fn: (l: LinkRow[]) => LinkRow[]) =>
    qc.setQueryData(linksQuery(acc.user.id).queryKey, (old) => fn(old ?? []));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
  );

  // Self-heal: rows saved before the max+1 insert rule can share a
  // position (or leave gaps after deletions), which made the
  // listing look jumbled. Renumber to 0..n-1 in the current order
  // and save quietly in the background — no message to the seller.
  // Clean lists are left untouched, so this runs at most once per
  // affected shop.
  useEffect(() => {
    const changed = positionsToHeal(links);
    if (changed.length === 0) return;
    const healed = new Map(changed.map((l) => [l.id, l.position]));
    setLinks((l) => l.map((x) => (healed.has(x.id) ? { ...x, position: healed.get(x.id)! } : x)));
    void Promise.all(
      changed.map((l) => supabase.from("links").update({ position: l.position }).eq("id", l.id)),
    );
    // setLinks is a stable wrapper over the query cache; re-running
    // on every links change is the point (it no-ops once clean).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [links]);

  const storeRows = links.filter(isCatalogueProduct);
  const itemCount = storeRows.length;
  const liveCount = storeRows.filter((l) => l.enabled).length;
  // Search (by title) and the Live/Drafts filter combine; both run over
  // the already-loaded rows, so there is nothing extra to fetch.
  const q = query.trim().toLowerCase();
  const visibleRows = storeRows.filter(
    (l) =>
      (statusFilter === "all" || (statusFilter === "live" ? l.enabled : !l.enabled)) &&
      (!q || l.title.toLowerCase().includes(q)),
  );
  // Each card shows its true shop order (1-based across ALL
  // products), so searching or filtering never renumbers them.
  const orderById = new Map(storeRows.map((l, i) => [l.id, i + 1]));

  function openAdd() {
    // The free-item limit is enforced by this UI check (the database
    // trigger currently enforces no limit). Checked again on save.
    if (!canAddLink(itemCount, acc.isPro))
      return void toast.error(
        `Free plan allows ${FREE_LINK_LIMIT} items. Upgrade to Pro for unlimited.`,
      );
    setPopup({ mode: "new" });
  }

  // The row is created only here, when Save is tapped in the pop-up.
  // Buyer options go through updateLink afterwards so the pre-0011
  // fallback (save everything else, honest toast) still applies.
  async function createProduct(data: ProductFormData) {
    if (!canAddLink(itemCount, acc.isPro))
      return void toast.error(
        `Free plan allows ${FREE_LINK_LIMIT} items. Upgrade to Pro for unlimited.`,
      );
    const { data: row, error } = await supabase
      .from("links")
      .insert({
        user_id: acc.user.id,
        kind: "product",
        title: data.title,
        url: "",
        position: nextPosition(links),
        enabled: false,
        price: data.price,
        description: data.description,
        image_urls: data.image_urls,
        category: data.category,
      })
      .select()
      .single();
    if (error) {
      const hitLimit = /limit|maximum|free plan/i.test(error.message);
      return void toast.error(
        hitLimit
          ? `You've reached the free plan limit of ${FREE_LINK_LIMIT} items. Upgrade to Pro for unlimited items.`
          : "Couldn't add that item — please try again.",
      );
    }
    // Clear any search/filter so the new draft is visible in the grid.
    setQuery("");
    setStatusFilter("all");
    setLinks((l) => [...l, row]);
    if (data.option_label)
      void updateLink(row.id, {
        option_label: data.option_label,
        options: data.options,
        option_prices: data.option_prices,
      });
    toast.success(
      menuMode
        ? "Dish saved as draft — switch it on to publish."
        : "Product saved as draft — switch it on to publish.",
    );
  }

  // Optimistic update with rollback: if the save fails, the card
  // must go back to what the server still has — never keep showing
  // "Live"/edited values customers cannot see (bug 2026-12-13).
  // Returns true only when the whole patch saved.
  async function updateLink(id: string, patch: Partial<LinkRow>): Promise<boolean> {
    const previous = links.find((x) => x.id === id);
    const rollback = (fields: (keyof LinkRow)[]) => {
      if (!previous) return;
      const restore = Object.fromEntries(
        fields.filter((f) => f in previous).map((f) => [f, previous[f]]),
      ) as Partial<LinkRow>;
      setLinks((l) => l.map((x) => (x.id === id ? { ...x, ...restore } : x)));
    };
    const patchFields = Object.keys(patch) as (keyof LinkRow)[];
    setLinks((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from("links").update(patch).eq("id", id);
    if (!error) return true;
    // Before migration 0016 is applied, option_prices does not
    // exist yet. Retry without it (options themselves still save)
    // and tell the seller plainly what did not save.
    if (
      hasOptionPricesField(patch as Record<string, unknown>) &&
      isMissingOptionPricesColumnError(error)
    ) {
      const fallback = withoutOptionPricesField(
        patch as Record<string, unknown>,
      ) as Partial<LinkRow>;
      const retry = await supabase.from("links").update(fallback).eq("id", id);
      if (!retry.error) {
        // Everything except variation prices saved — roll those back.
        rollback(["option_prices"]);
        toast.error(
          "Product saved. Variation prices need a database update before they can save — ask for migration 0016 to be applied.",
        );
        return false;
      }
      rollback(patchFields);
      toast.error(retry.error.message);
      return false;
    }
    // Before migration 0011 is applied, option_label/options do not
    // exist yet. Retry without them so the rest of the product still
    // saves, and tell the seller plainly what did not save.
    if (hasOptionFields(patch as Record<string, unknown>) && isMissingOptionColumnError(error)) {
      const fallback = withoutOptionPricesField(
        withoutOptionFields(patch as Record<string, unknown>),
      ) as Partial<LinkRow>;
      const retry = await supabase.from("links").update(fallback).eq("id", id);
      if (!retry.error) {
        // Everything except the option fields saved — roll those back.
        rollback(["option_label", "options", "option_prices"]);
        toast.error(
          "Product saved. Options need a database update before they can save — ask for migration 0011 to be applied.",
        );
        return false;
      }
      rollback(patchFields);
      toast.error(retry.error.message);
      return false;
    }
    rollback(patchFields);
    toast.error(error.message);
    return false;
  }

  async function deleteLink(id: string) {
    setLinks((l) => l.filter((x) => x.id !== id));
    const { error } = await supabase.from("links").delete().eq("id", id);
    if (error) {
      // The optimistic removal was wrong — tell the seller and pull
      // the real list back instead of silently diverging.
      toast.error(error.message);
      void qc.invalidateQueries({ queryKey: linksQuery(acc.user.id).queryKey });
    }
  }

  async function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    // Reorder within the currently visible rows: hidden rows keep
    // their slots, so dragging while searching/filtering is safe.
    const next = reorderSubset(links, visibleRows, String(e.active.id), String(e.over.id));
    if (!next) return;
    setLinks(() => next);
    const results = await Promise.all(
      next.map((l) => supabase.from("links").update({ position: l.position }).eq("id", l.id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      toast.error(failed.error.message);
      void qc.invalidateQueries({ queryKey: linksQuery(acc.user.id).queryKey });
    }
  }

  // Photo se Menu publish (single restaurant): owner-checked draft
  // dishes become live menu rows with no photo — they render in
  // clean list format until dish photos are added. Veg rides in the
  // description prefix (no veg column); options save when present.
  async function publishMenuPhotoDishes(dishes: MenuPhotoPublishDish[]) {
    let published = 0;
    for (const [index, dish] of dishes.entries()) {
      if (!canAddLink(itemCount + published, acc.isPro)) break;
      const vegLabel = dish.veg === "veg" ? "Veg" : dish.veg === "non-veg" ? "Non-veg" : dish.veg === "egg" ? "Egg" : "";
      const description = [vegLabel, dish.description].filter(Boolean).join(" · ");
      const { error } = await supabase.from("links").insert({
        user_id: acc.user.id,
        kind: "product",
        title: dish.title,
        url: "",
        position: nextPosition(links) + index,
        enabled: true,
        price: dish.price,
        description: description || null,
        image_urls: dish.imageUrls ?? [],
        category: dish.category || null,
        ...(dish.options.length
          ? { option_label: dish.optionLabel || "Size", options: dish.options, option_prices: dish.optionPrices }
          : {}),
      });
      if (error) {
        return { published, error: "Could not publish every dish. Please try again." };
      }
      published += 1;
    }
    if (published > 0) {
      setQuery("");
      setStatusFilter("all");
      void qc.invalidateQueries({ queryKey: linksQuery(acc.user.id).queryKey });
    }
    return {
      published,
      ...(published < dishes.length
        ? { error: `Free plan allows ${FREE_LINK_LIMIT} items. Upgrade to Pro for unlimited dishes.` }
        : {}),
    };
  }

  // Franchise head office: this tab manages the shared master
  // menu, not the head-office account's own catalogue.
  if (franchiseQuery.isPending) return <DashboardLoading />;
  if (franchise) {
    return (
      <FranchiseMasterMenu
        franchise={franchise}
        userId={acc.user.id}
        onChanged={() => void qc.invalidateQueries({ queryKey: ["franchise-dashboard"] })}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{words.items}</h1>
        <p className="mt-1 text-base text-muted-foreground">
          {menuMode
            ? "Create and upload dishes, edit or delete them, then preview your menu before customers see it. "
            : "Create and upload products, edit or delete them, then preview your catalogue before customers see it. "}
          {acc.isPro
            ? `${itemCount} items.`
            : `${itemCount} of ${FREE_LINK_LIMIT} free items used.`}
        </p>
      </div>

      <section className="rounded-xl border bg-card p-5 sm:p-6">
        <Button onClick={openAdd} className="min-h-[52px] w-full text-base font-semibold">
          <ShoppingBag className="h-4 w-4" /> {words.addItem}
        </Button>
        <Button
          variant="outline"
          onClick={() => setBulkOpen(true)}
          aria-haspopup="dialog"
          className="mt-3 min-h-[52px] w-full text-base font-semibold"
        >
          <Images className="h-4 w-4" /> Upload photos in bulk
        </Button>
        {menuMode && (
          <Button
            variant="outline"
            onClick={() => setMenuPhotoOpen(true)}
            aria-haspopup="dialog"
            className="mt-3 min-h-[52px] w-full text-base font-semibold"
          >
            <Camera className="h-4 w-4" /> Create menu from photo
          </Button>
        )}
        <Button asChild variant="outline" className="mt-3 min-h-[52px] w-full text-base font-semibold">
          <a href={`/${p.username}`} target="_blank" rel="noreferrer">
            <Eye className="h-4 w-4" /> Preview {words.place}
          </a>
        </Button>
        <p className="mt-2 text-sm text-muted-foreground">
          Tap any {words.item} to edit or delete it. New {words.itemsLower} start as drafts —
          preview first, switch on to publish.
        </p>
        {!menuMode && !p.whatsapp && storeRows.some((l) => l.enabled) && (
          <p className="mt-3 rounded-xl bg-primary-soft p-3 text-sm text-accent-foreground">
            Add your WhatsApp number in{" "}
            <Link to="/dashboard/store" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2">
              My Shop
            </Link>
            , so visitors can order on WhatsApp.
          </p>
        )}
        {!canAddLink(itemCount, acc.isPro) && (
          <p className="mt-3 rounded-xl bg-primary-soft p-3 text-sm text-accent-foreground">
            You've used all {FREE_LINK_LIMIT} free items.{" "}
            <Link to="/dashboard/upgrade" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2">
              Go Pro ({proPriceLine(region)})
            </Link>{" "}
            for unlimited items.
          </p>
        )}
        {storeRows.length > 0 && liveCount === 0 && (
          <div
            className="mt-3 rounded-xl border-2 border-primary/30 bg-primary-soft p-4"
            role="status"
          >
            <p className="font-semibold text-accent-foreground">
              Your {words.place} is not published yet
            </p>
            <p className="mt-1 text-sm leading-relaxed text-accent-foreground/80">
              All {words.itemsLower} below are drafts, and visitors see an empty {words.place}.
              Preview it, then switch on your first {words.item} to publish.
            </p>
            <Button
              className="mt-3 min-h-[44px]"
              onClick={() => {
                const first = storeRows[0];
                if (first) {
                  // Only claim "now live" once the save has landed.
                  void updateLink(first.id, { enabled: true }).then((saved) => {
                    if (saved)
                      toast.success(`"${first.title}" is now live on your ${words.place}`);
                  });
                }
              }}
            >
              Switch on your first {words.item}
            </Button>
          </div>
        )}
        {storeRows.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${words.itemsLower}`}
                aria-label={`Search ${words.itemsLower}`}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by availability">
              {(
                [
                  ["all", `All (${itemCount})`],
                  ["live", `Live (${liveCount})`],
                  ["drafts", `Drafts (${itemCount - liveCount})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  aria-pressed={statusFilter === key}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition ${statusFilter === key ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={visibleRows.map((l) => l.id)} strategy={rectSortingStrategy}>
            <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
              {visibleRows.map((l) => (
                <DashboardLinkItem
                  key={l.id}
                  link={l}
                  orderNumber={orderById.get(l.id)}
                  onUpdate={updateLink}
                  onEdit={(link) => setPopup({ mode: "edit", link })}
                  hasWhatsApp={Boolean(p.whatsapp)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
        {storeRows.length > 0 && visibleRows.length === 0 && (
          <div className="mt-6 text-center">
            <p className="text-base text-muted-foreground">
              No {words.itemsLower} match your search.
            </p>
            <p className="mx-auto mt-1 max-w-md text-base text-muted-foreground">
              Try a different name, or clear the search and filter to see everything.
            </p>
            <Button
              variant="outline"
              className="mt-3"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
              }}
            >
              Clear search &amp; filter
            </Button>
          </div>
        )}
        {storeRows.length === 0 && (
          <div className="mt-6 text-center">
            <p className="text-base text-muted-foreground">No {words.itemsLower} yet.</p>
            <p className="mx-auto mt-1 max-w-md text-base text-muted-foreground">
              Add your first {words.item} above — it starts switched off, so you can add its photo
              and price before anyone sees it.
            </p>
          </div>
        )}
      </section>
      <ProductFormPopup
        menuMode={menuMode}
        open={popup !== null}
        onOpenChange={(o) => {
          if (!o) setPopup(null);
        }}
        userId={acc.user.id}
        link={popup?.mode === "edit" ? popup.link : null}
        onSaveNew={(data) => void createProduct(data)}
        onSaveEdit={(id, data) => void updateLink(id, data)}
        onDelete={(id) => void deleteLink(id)}
      />
      <BulkCataloguePopup
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        menuMode={menuMode}
        userId={acc.user.id}
        existingItemCount={itemCount}
        nextPosition={nextPosition(links)}
        isPro={acc.isPro}
        existingTitles={storeRows.map((l) => l.title).slice(0, 10)}
        onPublished={() => {
          setQuery("");
          setStatusFilter("all");
          void qc.invalidateQueries({ queryKey: linksQuery(acc.user.id).queryKey });
        }}
      />
      {menuMode && (
        <MenuPhotoPopup
          open={menuPhotoOpen}
          onOpenChange={setMenuPhotoOpen}
          userId={acc.user.id}
          onPublish={publishMenuPhotoDishes}
        />
      )}
    </div>
  );
}
