import { createFileRoute,
  Link,
  Navigate,
  Outlet,
  redirect,
  useLocation,
  useNavigate,
} from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  BarChart3,
  ChevronUp,
  CreditCard,
  Ellipsis,
  Eye,
  House,
  LifeBuoy,
  LogOut,
  Package,
  QrCode,
  Settings,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { accountQuery } from "@/lib/account";
import { franchiseDashboard } from "@/lib/franchise.functions";
import { needsOnboardingRedirect } from "@/lib/dashboard-guard";
import { shopTypeOf, typeWords } from "@/lib/shop-type";
import { dashboardNav, type DashboardNavKey } from "@/lib/dashboard-nav";
import { Logo } from "@/components/Logo";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { DashboardLoading } from "@/components/DashboardLoading";
import { DashboardProfile } from "@/components/DashboardProfile";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — izzy" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context, location }) => {
    const acc = await context.queryClient.ensureQueryData(accountQuery);
    // Owners who have not claimed a shop link yet go through
    // onboarding first — every shop screen needs a username.
    // Owners with one never see onboarding again. The partner
    // and franchise pages are exempt: applying to become a partner
    // or running a franchise must not require shop setup (see
    // src/lib/dashboard-guard.ts).
    if (!acc.profile.username) {
      // A franchise head office may have no username (menu link
      // skipped in onboarding) — check before bouncing them.
      let hasFranchise = false;
      try {
        const franchiseData = await context.queryClient.ensureQueryData({
          queryKey: ["franchise-dashboard"],
          queryFn: () => franchiseDashboard(),
        });
        hasFranchise = franchiseData.available === true && !!franchiseData.franchise;
      } catch {
        hasFranchise = false;
      }
      if (needsOnboardingRedirect(acc.profile.username, location.pathname, hasFranchise))
        throw redirect({ to: "/onboarding" });
    }
    return acc;
  },
  pendingComponent: DashboardLoading,
  component: DashboardLayout,
});

/**
 * Exactly four main tabs. Shop / Single: Home, Products (or
 * Menu items), My Shop (or My Menu), More. Multiple
 * restaurants (Mukesh, 2026-12-13): Home, Menu, Preview, More —
 * Home is the outlet list, Menu the shared master menu,
 * Preview the customer menu + its look. See
 * src/lib/dashboard-nav.ts.
 */
const NAV_ICONS: Record<DashboardNavKey, typeof House> = {
  home: House,
  menu: UtensilsCrossed,
  preview: Eye,
  products: Package,
  store: Store,
  more: Ellipsis,
};

/** Everything inside More — also listed in the desktop sidebar. Existing routes stay live. */
const NAV_MORE = [
  { to: "/dashboard/analytics", label: "Views & taps", icon: BarChart3 },
  { to: "/dashboard/qr", label: "QR code", icon: QrCode },
  { to: "/dashboard/upgrade", label: "Plan", icon: CreditCard },
  { to: "/dashboard/settings", label: "Settings", icon: Settings },
  { to: "/dashboard/support", label: "Help", icon: LifeBuoy },
] as const;

function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
}

function DashboardLayout() {
  const { data } = useSuspenseQuery(accountQuery);
  const qc = useQueryClient();
  const signOut = useSignOut();
  const location = useLocation();
  const p = data.profile;
  const franchiseQuery = useQuery({
    queryKey: ["franchise-dashboard"],
    queryFn: () => franchiseDashboard(),
    retry: false,
  });
  const isFranchiseOwner =
    franchiseQuery.data?.available === true && !!franchiseQuery.data.franchise;
  // The loader guard only runs when this layout first matches.
  // A partner-only account (no shop link yet) starts on the
  // partner page; if they then tap a shop screen, send them to
  // onboarding here instead of rendering a screen that needs a
  // username. A franchise head office without a username is
  // exempt on every tab — wait for the franchise check before
  // deciding, so Preview/Menu/More never bounce to onboarding.
  if (!p.username && franchiseQuery.isPending) {
    if (needsOnboardingRedirect(p.username, location.pathname)) return <DashboardLoading />;
  } else if (needsOnboardingRedirect(p.username, location.pathname, isFranchiseOwner)) {
    return <Navigate to="/onboarding" replace />;
  }
  const businessName = p.display_name || p.username || "Your shop";
  // Menu Card sellers see menu words in the nav ("Menu items",
  // "My Menu"); shop wording is exactly as before. Franchise
  // owners get Home / Menu / Preview / More instead. Same
  // cached query as the franchise home and products pages; a
  // failed check falls back to the normal tabs, never a dead nav.
  const words = typeWords(shopTypeOf(p));
  const navMain = dashboardNav({
    isFranchiseOwner,
    itemsLabel: words.items,
    placeLabel: words.myPlace,
  }).map((n) => ({ ...n, icon: NAV_ICONS[n.key] }));

  // Common Profile for Shop, Single and Multiple restaurants
  // (Mukesh, 2026-12-13): same logo/name/tag/category-tabs
  // design in mobile header and desktop sidebar.
  const profileButton = (
    <DashboardProfile
      name={businessName}
      avatarUrl={p.avatar_url}
      userId={data.user.id}
      category={p.category}
      socials={(p.socials as Record<string, string> | null) ?? null}
      shopType={shopTypeOf(p)}
      username={p.username}
      email={data.user.email}
      accountType={
        isFranchiseOwner
          ? "Multiple Restaurants"
          : shopTypeOf(p) === "menu"
            ? "Menu Card"
            : "Shop"
      }
      isPro={data.isPro}
      franchise={
        franchiseQuery.data?.available === true && franchiseQuery.data.franchise
          ? {
              id: franchiseQuery.data.franchise.id,
              name: franchiseQuery.data.franchise.name,
              city: franchiseQuery.data.franchise.city,
              outlets: franchiseQuery.data.franchise.outlets,
            }
          : null
      }
      onSignOut={() => void signOut()}
      onChanged={() => {
        void qc.invalidateQueries({ queryKey: ["franchise-dashboard"] });
        void qc.invalidateQueries({ queryKey: ["account"] });
      }}
    />
  );

  return (
    <div className="min-h-dvh touch-manipulation bg-background lg:flex">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-card lg:flex">
        <div className="flex items-center gap-2 px-5 pb-2 pt-5">
          <Logo />
          <Badge variant={data.isPro ? "default" : "secondary"}>
            {data.isPro ? "Pro" : "Free"}
          </Badge>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Dashboard">
          {navMain.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.exact }}
              className="flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-base font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
              activeProps={{
                className:
                  "bg-primary-soft font-semibold text-primary hover:bg-primary-soft hover:text-primary",
              }}
            >
              <n.icon className="h-5 w-5 shrink-0" /> {n.label}
            </Link>
          ))}
          <div className="my-3 border-t" />
          {NAV_MORE.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-base font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
              activeProps={{
                className:
                  "bg-primary-soft font-semibold text-primary hover:bg-primary-soft hover:text-primary",
              }}
            >
              <n.icon className="h-5 w-5 shrink-0" /> {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1 border-t p-3">
          {profileButton}
          <DropdownMenu>
            <DropdownMenuTrigger className="flex min-h-[52px] w-full items-center gap-3 rounded-lg px-2 text-left transition hover:bg-muted">
              {p.avatar_url ? (
                <img
                  src={p.avatar_url}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                  {businessName[0]?.toUpperCase()}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold leading-tight">
                  {businessName}
                </span>
                {p.username && (
                  <span className="block truncate text-sm text-muted-foreground">
                    @{p.username}
                  </span>
                )}
              </span>
              <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-56">
              <DropdownMenuItem asChild>
                <Link to="/dashboard/settings">
                  <Settings className="h-4 w-4" /> Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/dashboard/support">
                  <LifeBuoy className="h-4 w-4" /> Help / Support
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void signOut()}>
                <LogOut className="h-4 w-4" /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Suspended shop (Step 06): the owner keeps full dashboard
            access — only the public storefront is unavailable — and is
            told plainly, with a path to support. */}
        {p.suspended && (
          <div
            className="border-b border-destructive/40 bg-destructive/10 px-4 py-3 sm:px-5"
            role="alert"
          >
            <p className="mx-auto max-w-6xl text-base leading-relaxed">
              <strong>Your shop is suspended.</strong> Customers see it as temporarily unavailable
              and can't place orders right now. Your products and data are untouched. If you think
              this is a mistake,{" "}
              <Link to="/dashboard/support" className="font-semibold underline underline-offset-2">
                contact support
              </Link>
              .
            </p>
          </div>
        )}

        {/* ---------- Mobile header ---------- */}
        <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <Logo />
              <Badge variant={data.isPro ? "default" : "secondary"}>
                {data.isPro ? "Pro" : "Free"}
              </Badge>
            </div>
            {/* Profile replaces the hamburger (Mukesh,
                2026-12-13): brand, city, account, add/remove
                outlets, and every old hamburger action. */}
            {profileButton}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-5 lg:pb-6">
          <Outlet />
        </main>
      </div>

      {/* ---------- Mobile bottom navigation ---------- */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Dashboard"
      >
        <div className="grid grid-cols-4">
          {navMain.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.exact }}
              className={cn(
                "flex min-h-[60px] touch-manipulation flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-muted-foreground transition",
              )}
              activeProps={{ className: "text-primary" }}
            >
              <n.icon className="h-6 w-6" />
              <span className="max-w-full truncate">{n.label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
