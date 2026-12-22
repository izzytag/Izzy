import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Copy, Eye, GripVertical, Lock, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  franchiseOutletMenuState,
  setFranchiseOutletMenu,
  setFranchisePriceOverride,
  updateFranchiseOutletAppearance,
  type FranchiseOutletDetailData,
} from "@/lib/franchise.functions";
import {
  dishCoverPhoto,
  dragTargetIndex,
  reorderListItem,
  franchiseOutletStatus,
  franchiseOutletStatusLabel,
  outletMenuPreviewDishes,
} from "@/lib/franchise";
import { THEMES, type ThemeId } from "@/lib/themes";
import {
  parseBrandColors,
  parseHexColor,
  serializeBrandColors,
  themeSeedColors,
  type BrandColors,
} from "@/lib/brand-color";
import { FranchiseMenuPreview } from "@/components/FranchiseMenuPreview";
import { accountQuery } from "@/lib/account";
import { menuLookOf, showCartTotalOf, showCategoryTabsOf, showTagOf } from "@/lib/profile-identity";
import { gatePublicItems, isOutletLive } from "@/lib/plan-gating";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** The outlet object the outlet-detail server function returns. */
export type FranchiseOutletDetail = Extract<
  FranchiseOutletDetailData,
  { available: true; outlet: object }
>["outlet"];

/**
 * One outlet's management view, opened by tapping an outlet on
 * the franchise home page. The head office sees — and can change —
 * everything about this outlet's menu: which master dishes
 * it serves, in what order, at what price here, its page link
 * and QR, and a preview of the menu exactly as customers see it.
 * Outlet dishes are real product rows on this outlet's page
 * only; a republish of the master menu never touches them.
 */
export function FranchiseOutletView({
  outlet,
  onChanged,
}: {
  outlet: FranchiseOutletDetail;
  /** Head-office owner's id — dish photos upload under it, as on the live site. */
  ownerUserId: string;
  onChanged: () => void;
}) {
  const status = franchiseOutletStatus(outlet);
  const { data: acc } = useQuery({
    queryKey: accountQuery.queryKey,
    queryFn: accountQuery.queryFn,
  });
  const pageUrl = `https://izzytag.shop/${outlet.outletUsername}`;
  // Preview exactly this outlet's menu: shared dishes this
  // outlet removed stay out of the preview, in this outlet's
  // order. Same cached query the picker below uses.
  const { data: menuState } = useQuery({
    queryKey: ["franchise-outlet-menu-state", outlet.franchiseId, outlet.outletUserId],
    queryFn: () =>
      franchiseOutletMenuState({
        data: { franchiseId: outlet.franchiseId, outletUserId: outlet.outletUserId },
      }),
  });
  const dishById = new Map(outlet.dishes.map((d) => [d.id, d]));
  const servingDishes =
    menuState?.available && menuState.items
      ? menuState.items
          .filter((it) => !it.hidden)
          .map((it) => dishById.get(it.dishId))
          .filter((d): d is NonNullable<typeof d> => !!d)
      : outlet.dishes;
  const allPreviewDishes = outletMenuPreviewDishes(
    servingDishes,
    outlet.overrides,
    outlet.outletUserId,
    outlet.ownDishes,
  );
  const gatedPreview = gatePublicItems(allPreviewDishes, outlet.isPro);
  const previewDishes = gatedPreview.visible;
  const previewLocked = !isOutletLive(outlet.outletIndex, outlet.isPro);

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
            className="inline-flex min-h-[44px] items-center font-semibold text-primary underline-offset-2 hover:underline"
          >
            ← All outlets
          </Link>
        </p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{outlet.name}</h1>
        <p className="mt-1 text-base text-muted-foreground">
          @{outlet.outletUsername}
          {outlet.area ? ` · ${outlet.area}` : ""}
          {outlet.landmark ? ` · ${outlet.landmark}` : ""} · {outlet.liveDishCount} shared dish
          {outlet.liveDishCount === 1 ? "" : "es"} live · {franchiseOutletStatusLabel(status)}
        </p>
      </div>

      {/* Edit = this outlet's menu first (Mukesh 2026-12-13):
          one merged section to add/remove shared dishes, set
          their order and this outlet's price. No separate
          add-food box, no separate prices list. */}
      <MasterDishesPicker outlet={outlet} onChanged={onChanged} />

      <FranchiseMenuPreview
        brandName={outlet.franchiseName}
        franchiseName={outlet.name}
        dishes={previewDishes}
        heading={`Menu — ${outlet.franchiseName}, as customers see it`}
        logoUrl={acc?.profile.avatar_url ?? outlet.profile.avatarUrl}
        tag={acc?.profile.category}
        showTag={showTagOf(acc?.profile.socials as Record<string, string> | null)}
        showCategoryTabs={showCategoryTabsOf(acc?.profile.socials as Record<string, string> | null)}
        showCartTotal={showCartTotalOf(acc?.profile.socials as Record<string, string> | null)}
        menuLook={menuLookOf(acc?.profile.socials as Record<string, string> | null)}
        theme={outlet.theme}
        brandColor={outlet.brandColor}
        isPro={outlet.isPro}
        bio={outlet.profile.bio}
        socials={outlet.profile.socials}
        username={outlet.outletUsername}
        whatsapp={outlet.profile.whatsapp}
        upiId={outlet.profile.upiId}
        ordersEnabled={outlet.profile.whatsappOrdersEnabled ?? true}
        locked={previewLocked}
        hiddenCount={gatedPreview.hiddenCount}
      />
      {/* Menu look changes ONLY in the Preview tab (Mukesh,
          2026-12-13) — no appearance controls on Edit. */}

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
            className="inline-flex min-h-[44px] max-w-full items-center break-all font-semibold text-primary underline-offset-2 hover:underline"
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
    </div>
  );
}

/** Dish thumbnail: photo, or the letter placeholder when there
 *  is none or it fails to load — never a broken-image icon. */
function DishThumb({ name, photo }: { name: string; photo: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (photo && failed !== photo) {
    return (
      <img
        src={photo}
        alt=""
        onError={() => setFailed(photo)}
        className="h-11 w-11 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#D2E823] font-bold text-[#1E2330]"
    >
      {name.trim()[0]?.toUpperCase() ?? "D"}
    </span>
  );
}


/** This outlet's price for one shared dish, edited in the same
 *  row as Add/Remove. Blank uses the master price. */
function OutletDishPrice({
  outlet,
  dishId,
  dishName,
  masterPrice,
  override,
  onChanged,
}: {
  outlet: FranchiseOutletDetail;
  dishId: string;
  dishName: string;
  masterPrice: string;
  override: string;
  onChanged: () => void;
}) {
  const [value, setValue] = useState(override);
  const save = useMutation({
    mutationFn: (price: string) =>
      setFranchisePriceOverride({
        data: { franchiseId: outlet.franchiseId, outletUserId: outlet.outletUserId, dishId, price },
      }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(`Price for ${dishName} at ${outlet.name} saved. Publish to make it live.`);
        onChanged();
      } else if ("error" in result) {
        setValue(override);
        toast.error(result.error);
      }
    },
    onError: () => {
      setValue(override);
      toast.error("Could not save the price. Please try again.");
    },
  });
  return (
    <div className="w-full min-w-0" data-testid="outlet-dish-price">
      <label
        htmlFor={`outlet-price-${dishId}`}
        className="mb-1.5 block text-sm font-semibold text-muted-foreground"
      >
        Price here
      </label>
      <div className="flex w-full min-w-0 items-center gap-2">
      <Input
        id={`outlet-price-${dishId}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={masterPrice ? `Master ${masterPrice}` : "Master price"}
        autoComplete="off"
        aria-label={`${dishName} price at ${outlet.name}`}
        inputMode="numeric"
        className="h-11 min-w-0 flex-1"
      />
      <Button
        type="button"
        variant="outline"
        disabled={save.isPending || value.trim() === override}
        onClick={() => save.mutate(value.trim())}
        className="min-h-[44px] min-w-0 shrink whitespace-normal break-words rounded-full px-4"
      >
        {save.isPending ? "Saving…" : "Save price"}
      </Button>
      </div>
    </div>
  );
}

/**
 * This outlet's menu and prices in ONE section (Mukesh,
 * 2026-12-13): pick this outlet's dishes from the master menu. Dishes are
 * uploaded once in the master menu; here the owner adds the
 * ones this outlet serves, removes the ones it does not, and
 * puts them in order with up/down. An outlet does not have to
 * take every dish. Every change saves straight away through
 * the same server function onboarding uses, so a later master
 * republish keeps this outlet's picks and order.
 */
function MasterDishesPicker({
  outlet,
  onChanged,
}: {
  outlet: FranchiseOutletDetail;
  onChanged: () => void;
}) {
  const dishById = new Map(outlet.dishes.map((d) => [d.id, d]));
  const { data: state, isPending } = useQuery({
    queryKey: ["franchise-outlet-menu-state", outlet.franchiseId, outlet.outletUserId],
    queryFn: () =>
      franchiseOutletMenuState({
        data: { franchiseId: outlet.franchiseId, outletUserId: outlet.outletUserId },
      }),
  });
  const [items, setItems] = useState<{ dishId: string; hidden: boolean }[] | null>(null);
  // Hold-and-drag reorder (Mukesh 2026-12-13): hold a dish card
  // (or its handle) and drag up/down. Arrows stay as backup.
  const listRef = useRef<HTMLUListElement | null>(null);
  const dragRef = useRef<{
    dishId: string;
    from: number;
    over: number;
    startY: number;
    centres: number[];
  } | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [drag, setDrag] = useState<{ dishId: string; over: number; dy: number } | null>(null);

  function beginDrag(dishId: string, from: number, startY: number) {
    const centres = Array.from(listRef.current?.children ?? []).map((el) => {
      const rect = (el as HTMLElement).getBoundingClientRect();
      return rect.top + rect.height / 2;
    });
    dragRef.current = { dishId, from, over: from, startY, centres };
    setDrag({ dishId, over: from, dy: 0 });
  }

  useEffect(() => {
    if (!drag) return;
    function onMove(e: PointerEvent) {
      const d = dragRef.current;
      if (!d) return;
      e.preventDefault();
      d.over = dragTargetIndex(e.clientY, d.centres);
      setDrag({ dishId: d.dishId, over: d.over, dy: e.clientY - d.startY });
    }
    function onUp() {
      const d = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!d || d.over === d.from) return;
      const base = items ?? outlet.dishes.map((dish) => ({ dishId: dish.id, hidden: false }));
      const next = reorderListItem(base, d.from, d.over);
      setItems(next);
      // Save through the same path as the arrows, with rollback.
      save.mutate({ next, previous: base });
    }
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag?.dishId]);

  useEffect(() => {
    if (items !== null || isPending) return;
    const loaded =
      state?.available && state.items
        ? state.items.filter((it) => dishById.has(it.dishId))
        : outlet.dishes.map((d) => ({ dishId: d.id, hidden: false }));
    // Master dishes added after this outlet was set up join at
    // the end, shown — the owner can remove them here.
    const known = new Set(loaded.map((it) => it.dishId));
    setItems([
      ...loaded,
      ...outlet.dishes
        .filter((d) => !known.has(d.id))
        .map((d) => ({ dishId: d.id, hidden: false })),
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, isPending]);

  const save = useMutation({
    mutationFn: (input: {
      next: { dishId: string; hidden: boolean }[];
      previous: { dishId: string; hidden: boolean }[];
    }) =>
      setFranchiseOutletMenu({
        data: {
          franchiseId: outlet.franchiseId,
          outletUserId: outlet.outletUserId,
          items: input.next,
        },
      }),
    onSuccess: (result, input) => {
      if (result.ok) {
        onChanged();
      } else if ("error" in result) {
        // Roll back the optimistic change: nothing was saved,
        // so the picker must keep showing the server state.
        setItems(input.previous);
        toast.error(result.error);
      }
    },
    onError: (_error, input) => {
      setItems(input.previous);
      toast.error("Could not save this outlet's dishes. Please try again.");
    },
  });

  function apply(next: { dishId: string; hidden: boolean }[]) {
    const previous = items ?? outlet.dishes.map((d) => ({ dishId: d.id, hidden: false }));
    setItems(next);
    save.mutate({ next, previous });
  }

  if (outlet.dishes.length === 0) {
    return (
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="font-bold">This outlet's menu</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          No dishes in the master menu yet. Upload dishes in the shared menu first, then add them to
          this outlet here.
        </p>
      </section>
    );
  }

  const rows = items ?? outlet.dishes.map((d) => ({ dishId: d.id, hidden: false }));
  const serving = rows.filter((it) => !it.hidden).length;

  return (
    <section className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">This outlet&apos;s menu</h2>
        <span className="rounded-full bg-[#D2E823] px-3 py-1 text-sm font-semibold text-[#1E2330]">
          {serving} of {rows.length} served here
        </span>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Add or remove shared dishes for {outlet.name}, set the order customers see, and set this
        outlet&apos;s price below. Hold a dish card and drag it up or down to change the order. Leave a price blank to use the master price. Changes
        save for this outlet only.
      </p>
      <ul ref={listRef} className="mt-4 space-y-3">
        {rows.map((item, index) => {
          const dish = dishById.get(item.dishId);
          if (!dish) return null;
          const override =
            outlet.overrides.find((o) => o.dishId === dish.id)?.price ?? "";
          return (
            <li
              key={item.dishId}
              data-dish-row={item.dishId}
              style={
                drag?.dishId === item.dishId
                  ? { transform: `translateY(${drag.dy}px)`, touchAction: "none" }
                  : undefined
              }
              className={`relative w-full min-w-0 rounded-2xl border bg-background p-3 ${
                item.hidden && drag?.dishId !== item.dishId ? "opacity-60" : ""
              } ${
                drag?.dishId === item.dishId
                  ? "z-10 shadow-lg ring-2 ring-[#D2E823]"
                  : drag && drag.over === index
                    ? "ring-2 ring-[#1E2330]/40"
                    : ""
              }`}
            >
              <div
                className="flex min-w-0 select-none items-center gap-3"
                onPointerDown={(e) => {
                  // Hold the card itself to drag; buttons keep
                  // their normal tap, scrolling stays normal
                  // until the hold actually starts a drag.
                  if ((e.target as HTMLElement).closest("button,input,a")) return;
                  const startY = e.clientY;
                  const startX = e.clientX;
                  if (holdTimer.current) clearTimeout(holdTimer.current);
                  holdTimer.current = setTimeout(
                    () => beginDrag(item.dishId, index, startY),
                    300,
                  );
                  const cancel = (ev: PointerEvent) => {
                    if (Math.abs(ev.clientY - startY) > 10 || Math.abs(ev.clientX - startX) > 10) {
                      if (holdTimer.current) clearTimeout(holdTimer.current);
                      window.removeEventListener("pointermove", cancel);
                    }
                  };
                  window.addEventListener("pointermove", cancel);
                  window.addEventListener(
                    "pointerup",
                    () => {
                      if (holdTimer.current) clearTimeout(holdTimer.current);
                      window.removeEventListener("pointermove", cancel);
                    },
                    { once: true },
                  );
                }}
              >
                <DishThumb name={dish.name} photo={dishCoverPhoto(dish)} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words font-semibold">{dish.name}</span>
                  <span className="line-clamp-2 break-words text-sm text-muted-foreground">
                    {dish.category}
                    {dish.price ? ` · master ${dish.price}` : ""}
                    {item.hidden ? " · not served here" : ""}
                  </span>
                </span>
                <Button
                  type="button"
                  variant={item.hidden ? "default" : "outline"}
                  disabled={save.isPending}
                  onClick={() =>
                    apply(
                      rows.map((it) =>
                        it.dishId === item.dishId ? { ...it, hidden: !it.hidden } : it,
                      ),
                    )
                  }
                  className="min-h-[44px] shrink-0 rounded-full px-4"
                >
                  {item.hidden ? "Add" : "Remove"}
                </Button>
              </div>
              <div className="mt-3 flex min-w-0 items-center gap-1 border-t pt-3">
                <button
                  type="button"
                  aria-label={`Hold and drag to move ${dish.name}`}
                  disabled={save.isPending}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    beginDrag(item.dishId, index, e.clientY);
                  }}
                  className="flex min-h-[44px] min-w-0 flex-1 touch-none select-none items-center gap-1.5 rounded-full px-2 text-left text-sm font-semibold text-muted-foreground active:bg-[#D2E823]/40"
                >
                  <GripVertical className="h-5 w-5 shrink-0" aria-hidden />
                  <span className="truncate">Hold to move</span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Move ${dish.name} up`}
                  disabled={index === 0 || save.isPending}
                  onClick={() => apply(reorderListItem(rows, index, index - 1))}
                  className="min-h-[44px] min-w-[44px] shrink-0"
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Move ${dish.name} down`}
                  disabled={index === rows.length - 1 || save.isPending}
                  onClick={() => apply(reorderListItem(rows, index, index + 1))}
                  className="min-h-[44px] min-w-[44px] shrink-0"
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
              </div>
              <div className="mt-2 w-full min-w-0">
                <OutletDishPrice
                  key={`${dish.id}-${override}`}
                  outlet={outlet}
                  dishId={dish.id}
                  dishName={dish.name}
                  masterPrice={dish.price}
                  override={override}
                  onChanged={onChanged}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * This outlet's menu appearance: theme style + brand colours,
 * saved on the outlet's own profile (the same columns a single
 * restaurant uses). Free themes work for every outlet; Pro
 * themes and custom colours show on the public page while the
 * outlet is covered by the brand bill (Pro), exactly as for a
 * single restaurant. Preview updates as colours are picked;
 * nothing saves until "Save appearance" is tapped.
 */
export function OutletAppearanceSection({
  outlet,
  onChanged,
}: {
  outlet: FranchiseOutletDetail;
  onChanged: () => void;
}) {
  const pro = outlet.coveredByFranchiseBill;
  const [theme, setTheme] = useState<ThemeId>(
    (THEMES.find((t) => t.id === outlet.theme)?.id ?? "light") as ThemeId,
  );
  const stored = parseBrandColors(outlet.brandColor);
  const [custom, setCustom] = useState<BrandColors | null>(stored);
  const [hexTexts, setHexTexts] = useState<Record<keyof BrandColors, string>>(() => {
    const seed = stored ?? themeSeedColors(theme);
    return { bg: seed.bg, btn: seed.btn, text: seed.text };
  });
  const shown: BrandColors = custom ?? themeSeedColors(theme);
  const anyHexError = (["bg", "btn", "text"] as const).some((k) => !parseHexColor(hexTexts[k]));

  function pickTheme(id: ThemeId) {
    setTheme(id);
    if (!custom) {
      const seed = themeSeedColors(id);
      setHexTexts({ bg: seed.bg, btn: seed.btn, text: seed.text });
    }
  }
  function pickColor(key: keyof BrandColors, value: string) {
    const parsed = parseHexColor(value);
    if (!parsed) return;
    setCustom({ ...shown, [key]: parsed });
    setHexTexts((h) => ({ ...h, [key]: parsed }));
  }
  function typeHex(key: keyof BrandColors, value: string) {
    setHexTexts((h) => ({ ...h, [key]: value }));
    const parsed = parseHexColor(value);
    if (parsed) setCustom({ ...shown, [key]: parsed });
  }

  const save = useMutation({
    mutationFn: () =>
      updateFranchiseOutletAppearance({
        data: {
          franchiseId: outlet.franchiseId,
          outletUserId: outlet.outletUserId,
          theme,
          brandColor: pro && custom ? serializeBrandColors(custom) : null,
        },
      }),
    onSuccess: (result) => {
      if (result.ok) {
        if (result.degraded) {
          toast.error(
            "Theme saved. Custom colours need a database update (migration 0014) before they can save.",
          );
        } else {
          toast.success(`Appearance saved for ${outlet.name}.`);
        }
        onChanged();
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not save the appearance. Please try again."),
  });

  return (
    <section className="rounded-xl border bg-card p-5" aria-label="Menu appearance">
      <h2 className="font-bold">Menu appearance</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Brand colours and style for {outlet.name} only — other outlets keep their own look. Light
        and Dark are free. Pro themes and your own colours show while this outlet is on Pro
        (₹99/month per outlet on the brand bill).
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {THEMES.map((t) => {
          const locked = !t.free && !pro;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={theme === t.id}
              onClick={() =>
                locked
                  ? toast("Pro theme", {
                      description: "Start the brand bill to put every outlet on Pro.",
                    })
                  : pickTheme(t.id)
              }
              className={`flex min-h-[44px] flex-col items-center gap-1.5 ${locked ? "opacity-60" : ""}`}
            >
              <span
                className={`theme-${t.id} flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 bg-page-bg p-2 ${theme === t.id ? "border-primary" : "border-transparent"}`}
              >
                <span className="h-1.5 w-3/4 rounded-full bg-page-btn" />
                <span className="h-1.5 w-3/4 rounded-full bg-page-btn" />
              </span>
              <span className="flex items-center gap-1 text-sm font-medium">
                {locked && <Lock className="h-3 w-3" />}
                {t.name}
              </span>
            </button>
          );
        })}
      </div>

      <h3 className="mt-6 flex items-center gap-1.5 font-bold">
        {!pro && <Lock className="h-4 w-4" />} Brand colours
      </h3>
      {pro ? (
        <div className="mt-3 space-y-3">
          {(
            [
              { key: "bg", label: "Background" },
              { key: "btn", label: "Button" },
              { key: "text", label: "Text" },
            ] as { key: keyof BrandColors; label: string }[]
          ).map(({ key, label }) => (
            <div key={key} className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-sm font-semibold">{label}</span>
              <input
                type="color"
                aria-label={`Pick ${label.toLowerCase()} colour for ${outlet.name}`}
                value={shown[key].toLowerCase()}
                onChange={(e) => pickColor(key, e.target.value)}
                className="h-12 w-16 shrink-0 cursor-pointer rounded-xl border bg-card p-1"
              />
              <Input
                aria-label={`${label} hex code for ${outlet.name}`}
                value={hexTexts[key]}
                onChange={(e) => typeHex(key, e.target.value)}
                placeholder="#1E2330"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="off"
                className="min-h-[44px] max-w-[160px] font-mono uppercase"
              />
            </div>
          ))}
          {anyHexError && (
            <p className="text-sm text-destructive">Enter valid colours like #1E2330.</p>
          )}
          {custom && (
            <Button
              type="button"
              variant="ghost"
              className="min-h-[44px] px-2"
              onClick={() => {
                setCustom(null);
                const seed = themeSeedColors(theme);
                setHexTexts({ bg: seed.bg, btn: seed.btn, text: seed.text });
              }}
            >
              Reset to theme colours
            </Button>
          )}
        </div>
      ) : (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Your own background, button and text colours are a Pro feature for this outlet.
        </p>
      )}

      {/* Live style preview in the picked colours */}
      <div
        aria-hidden="true"
        data-testid="outlet-appearance-preview"
        className="mt-5 rounded-2xl border p-4 text-center"
        style={{ backgroundColor: shown.bg, color: shown.text }}
      >
        <p className="text-lg font-bold">{outlet.name}</p>
        <p className="mt-0.5 text-sm opacity-70">Menu</p>
        <span
          className="mt-3 inline-block rounded-full px-5 py-2.5 text-sm font-semibold"
          style={{ backgroundColor: shown.btn, color: shown.bg }}
        >
          Save order
        </span>
      </div>

      <Button
        type="button"
        disabled={save.isPending || anyHexError}
        onClick={() => save.mutate()}
        className="mt-5 min-h-[52px] w-full text-base font-semibold sm:w-auto"
      >
        {save.isPending ? "Saving…" : "Save appearance"}
      </Button>
    </section>
  );
}
