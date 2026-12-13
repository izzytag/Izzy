/**
 * Dashboard navigation, by account type (Mukesh, 2026-12-13).
 *
 * Multiple-restaurant (franchise) owners get exactly four tabs:
 *   Home    — add an outlet, the outlet list, Edit / Delete per outlet
 *   Menu    — the shared master menu (create / upload / edit / delete)
 *   Preview — the menu as customers see it + redesign its look
 *   More    — QR, Plan & billing, Partner, Settings, Help
 *
 * Shop and Single-restaurant owners keep their existing tabs
 * (Home, Products/Menu items, My Shop/My Menu, More) — this
 * module only decides which set a franchise owner sees, so the
 * layout component stays a plain renderer.
 */

export type DashboardNavKey = "home" | "menu" | "preview" | "more" | "products" | "store";

export type DashboardNavItem = {
  key: DashboardNavKey;
  to:
    | "/dashboard"
    | "/dashboard/franchise"
    | "/dashboard/products"
    | "/dashboard/store"
    | "/dashboard/preview"
    | "/dashboard/more";
  label: string;
  /** Exact-match active state (Home for shop/single only). */
  exact: boolean;
};

/** Multiple-restaurant owner tabs: Home, Menu, Preview, More. */
export const FRANCHISE_NAV: DashboardNavItem[] = [
  { key: "home", to: "/dashboard/franchise", label: "Home", exact: false },
  { key: "menu", to: "/dashboard/products", label: "Menu", exact: false },
  { key: "preview", to: "/dashboard/preview", label: "Preview", exact: false },
  { key: "more", to: "/dashboard/more", label: "More", exact: false },
];

/**
 * Shop / Single-restaurant tabs, unchanged. Labels for the
 * items and place tabs come from the account type's words
 * ("Products"/"My Shop" or "Menu items"/"My Menu").
 */
export function standardNav(itemsLabel: string, placeLabel: string): DashboardNavItem[] {
  return [
    { key: "home", to: "/dashboard", label: "Home", exact: true },
    { key: "products", to: "/dashboard/products", label: itemsLabel, exact: false },
    { key: "store", to: "/dashboard/store", label: placeLabel, exact: false },
    { key: "more", to: "/dashboard/more", label: "More", exact: false },
  ];
}

/** The four main tabs for this owner. */
export function dashboardNav({
  isFranchiseOwner,
  itemsLabel,
  placeLabel,
}: {
  isFranchiseOwner: boolean;
  itemsLabel: string;
  placeLabel: string;
}): DashboardNavItem[] {
  return isFranchiseOwner ? FRANCHISE_NAV : standardNav(itemsLabel, placeLabel);
}

/**
 * Which tab a pathname belongs to, for active-state checks and
 * tests. An outlet Edit page (/dashboard/franchise/outlet/…)
 * belongs to Home — the owner reached it from the outlet list.
 */
export function activeNavKey(pathname: string, isFranchiseOwner: boolean): DashboardNavKey | null {
  if (isFranchiseOwner) {
    if (pathname === "/dashboard/franchise" || pathname.startsWith("/dashboard/franchise/"))
      return "home";
    if (pathname.startsWith("/dashboard/products")) return "menu";
    if (pathname.startsWith("/dashboard/preview")) return "preview";
    if (pathname.startsWith("/dashboard/more")) return "more";
    return null;
  }
  if (pathname === "/dashboard" || pathname === "/dashboard/") return "home";
  if (pathname.startsWith("/dashboard/products")) return "products";
  if (pathname.startsWith("/dashboard/store")) return "store";
  if (pathname.startsWith("/dashboard/more")) return "more";
  return null;
}
