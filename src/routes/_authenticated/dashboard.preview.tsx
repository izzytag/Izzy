import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Eye, Palette } from "lucide-react";
import { accountQuery } from "@/lib/account";
import {
  franchiseDashboard,
  franchiseOutletDetail,
  franchiseOutletMenuState,
} from "@/lib/franchise.functions";
import { outletMenuPreviewDishes } from "@/lib/franchise";
import { shopTypeOf, typeWords } from "@/lib/shop-type";
import { showCartTotalOf, showCategoryTabsOf, showTagOf } from "@/lib/profile-identity";
import { gatePublicItems, isOutletLive } from "@/lib/plan-gating";
import { FranchiseMenuPreview } from "@/components/FranchiseMenuPreview";
import { MenuLookPicker, useMenuLookDraft } from "@/components/MenuLookPicker";
import { OutletAppearanceSection } from "@/components/FranchiseOutletView";
import { Button } from "@/components/ui/button";
import { DashboardLoading } from "@/components/DashboardLoading";

export const Route = createFileRoute("/_authenticated/dashboard/preview")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(accountQuery);
  },
  pendingComponent: DashboardLoading,
  component: PreviewPage,
});

/**
 * Preview tab (Mukesh nav spec, 2026-12-13): "on preview user
 * can redesign look of the menu."
 *
 * Multiple-restaurant owners pick an outlet, see its menu
 * exactly as customers see it, and redesign that outlet's look
 * — theme styles and brand colours (background / button /
 * text) with a live style preview, saved per outlet. The
 * brand-level default look stays on the appearance page and is
 * linked from here.
 *
 * Shop / Single owners reaching this route directly are sent
 * to their existing preview (My Shop / My Menu), unchanged.
 */
function PreviewPage() {
  const qc = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ["franchise-dashboard"],
    queryFn: () => franchiseDashboard(),
    retry: false,
  });
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);

  if (isPending) return <DashboardLoading />;

  if (!data?.available || !data.franchise) {
    return <StandardPreviewFallback />;
  }

  const franchise = data.franchise;
  const selected =
    franchise.outlets.find((o) => o.outletUserId === selectedOutletId) ?? franchise.outlets[0];

  function refresh() {
    void qc.invalidateQueries({ queryKey: ["franchise-dashboard"] });
    if (selected) {
      void qc.invalidateQueries({
        queryKey: ["franchise-outlet-detail", selected.outletUserId],
      });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <Eye className="h-6 w-6" /> Preview
        </h1>
        <p className="mt-1 text-base text-muted-foreground">
          See each outlet&apos;s menu as customers see it, and redesign the look of the menu —
          theme style and brand colours, per outlet.
        </p>
      </div>

      {franchise.outlets.length === 0 ? (
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">No outlets yet</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Add your first outlet from Home. Its menu preview and look will be managed here.
          </p>
          <Button asChild className="mt-4 min-h-[48px] text-base font-semibold">
            <Link to="/dashboard/franchise">Go to Home — add an outlet</Link>
          </Button>
        </section>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Choose an outlet">
            {franchise.outlets.map((outlet) => (
              <Button
                key={outlet.outletUserId}
                type="button"
                variant={selected?.outletUserId === outlet.outletUserId ? "default" : "outline"}
                aria-pressed={selected?.outletUserId === outlet.outletUserId}
                onClick={() => setSelectedOutletId(outlet.outletUserId)}
                className="min-h-[48px] rounded-full px-5 text-base font-semibold"
              >
                {outlet.name}
              </Button>
            ))}
          </div>
          {selected && (
            <OutletPreviewAndLook outletUserId={selected.outletUserId} brandName={franchise.name} onChanged={refresh} />
          )}
        </>
      )}

      <section className="rounded-xl border bg-card p-5" aria-label="Brand default look">
        <h2 className="flex items-center gap-2 font-bold">
          <Palette className="h-5 w-5" /> Brand default look
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          The brand menu link uses your brand colours and style. Each outlet above can keep its own
          look — changing one outlet never changes another.
        </p>
        <Button asChild variant="outline" className="mt-4 min-h-[48px] text-base font-semibold">
          <Link to="/dashboard/appearance">Brand colours &amp; style</Link>
        </Button>
      </section>
    </div>
  );
}

function OutletPreviewAndLook({
  outletUserId,
  brandName,
  onChanged,
}: {
  outletUserId: string;
  brandName: string;
  onChanged: () => void;
}) {
  const { data, isPending } = useQuery({
    queryKey: ["franchise-outlet-detail", outletUserId],
    queryFn: () => franchiseOutletDetail({ data: { outletUserId } }),
  });
  const outlet = data?.available ? data.outlet : null;
  const { data: acc } = useQuery({
    queryKey: accountQuery.queryKey,
    queryFn: accountQuery.queryFn,
  });
  const qc = useQueryClient();
  const look = useMenuLookDraft(acc?.profile.socials as Record<string, string> | null);
  const { data: menuState } = useQuery({
    queryKey: ["franchise-outlet-menu-state", outlet?.franchiseId, outletUserId],
    queryFn: () =>
      franchiseOutletMenuState({
        data: { franchiseId: outlet!.franchiseId, outletUserId },
      }),
    enabled: !!outlet,
  });

  if (isPending) return <DashboardLoading />;
  if (!outlet) {
    return (
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">That outlet was not found</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          It may have been deleted from this brand. Pick another outlet above.
        </p>
      </section>
    );
  }

  const dishById = new Map(outlet.dishes.map((d) => [d.id, d]));
  const arrangedDishes =
    menuState?.available && menuState.items && menuState.items.length > 0
      ? menuState.items
          .filter((it) => !it.hidden)
          .map((it) => dishById.get(it.dishId))
          .filter((d): d is NonNullable<typeof d> => !!d)
      : null;
  // Preview must never show an empty menu card while the
  // shared menu has dishes: if the outlet arrangement is
  // missing/empty (not published yet, stale rows), fall back
  // to the full shared menu — that is what the outlet starts
  // with (Mukesh, 2026-12-13: "preview page nothing showing").
  const servingDishes = arrangedDishes ?? outlet.dishes;
  const allPreviewDishes = outletMenuPreviewDishes(
    servingDishes,
    outlet.overrides,
    outlet.outletUserId,
    outlet.ownDishes,
  );
  const gatedPreview = gatePublicItems(allPreviewDishes, outlet.isPro);
  const previewDishes = gatedPreview.visible;
  const previewLocked = !isOutletLive(outlet.outletIndex, outlet.isPro);

  return (
    <>
      <MenuLookPicker
        draft={look.draft}
        saved={look.saved}
        onChange={look.setDraft}
        userId={acc?.user.id}
        socials={acc?.profile.socials as Record<string, string> | null}
        onSaved={() => {
          void qc.invalidateQueries({ queryKey: accountQuery.queryKey });
          onChanged();
        }}
      />
      {/* Menu card first — the hero of Preview (Mukesh
          2026-12-13); redesign-look controls below it. */}
      <FranchiseMenuPreview
        hero
        brandName={brandName}
        franchiseName={outlet.name}
        dishes={previewDishes}
        heading={`Menu card — ${brandName}, as customers see it`}
        logoUrl={acc?.profile.avatar_url ?? outlet.profile.avatarUrl}
        tag={acc?.profile.category}
        showTag={showTagOf(acc?.profile.socials as Record<string, string> | null)}
        showCategoryTabs={showCategoryTabsOf(acc?.profile.socials as Record<string, string> | null)}
        showCartTotal={showCartTotalOf(acc?.profile.socials as Record<string, string> | null)}
        menuLook={look.draft}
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
      <OutletAppearanceSection outlet={outlet} onChanged={onChanged} />
      <p className="text-sm">
        <a
          href={`/${outlet.outletUsername}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] items-center font-semibold text-primary underline-offset-2 hover:underline"
        >
          Open the live menu page — izzytag.shop/{outlet.outletUsername} →
        </a>
      </p>
    </>
  );
}

function StandardPreviewFallback() {
  const { data: acc } = useQuery({
    queryKey: accountQuery.queryKey,
    queryFn: accountQuery.queryFn,
  });
  const words = acc ? typeWords(shopTypeOf(acc.profile)) : null;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <Eye className="h-6 w-6" /> Preview
        </h1>
        <p className="mt-1 text-base text-muted-foreground">
          Your {words?.place ?? "page"} preview and its look live on the {words?.myPlace ?? "My Shop"}{" "}
          tab.
        </p>
      </div>
      <Button asChild className="min-h-[48px] text-base font-semibold">
        <Link to="/dashboard/store">Open {words?.myPlace ?? "My Shop"} preview</Link>
      </Button>
    </div>
  );
}
