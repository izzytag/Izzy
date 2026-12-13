import { describe, expect, it } from "vitest";
import { activeNavKey, dashboardNav, FRANCHISE_NAV } from "@/lib/dashboard-nav";

describe("dashboard navigation (Mukesh nav spec, 2026-12-13)", () => {
  it("multiple-restaurant owners get Home, Menu, Preview, More", () => {
    const nav = dashboardNav({
      isFranchiseOwner: true,
      itemsLabel: "Menu items",
      placeLabel: "My Menu",
    });
    expect(nav.map((n) => n.label)).toEqual(["Home", "Menu", "Preview", "More"]);
    expect(nav.map((n) => n.to)).toEqual([
      "/dashboard/franchise",
      "/dashboard/products",
      "/dashboard/preview",
      "/dashboard/more",
    ]);
  });

  it("shop and single-restaurant tabs are unchanged", () => {
    expect(
      dashboardNav({ isFranchiseOwner: false, itemsLabel: "Products", placeLabel: "My Shop" }).map(
        (n) => `${n.label}:${n.to}`,
      ),
    ).toEqual([
      "Home:/dashboard",
      "Products:/dashboard/products",
      "My Shop:/dashboard/store",
      "More:/dashboard/more",
    ]);
    expect(
      dashboardNav({ isFranchiseOwner: false, itemsLabel: "Menu items", placeLabel: "My Menu" }).map(
        (n) => n.label,
      ),
    ).toEqual(["Home", "Menu items", "My Menu", "More"]);
  });

  it("an outlet Edit page belongs to Home for franchise owners", () => {
    expect(activeNavKey("/dashboard/franchise", true)).toBe("home");
    expect(activeNavKey("/dashboard/franchise/outlet/out-1", true)).toBe("home");
    expect(activeNavKey("/dashboard/products", true)).toBe("menu");
    expect(activeNavKey("/dashboard/preview", true)).toBe("preview");
    expect(activeNavKey("/dashboard/more", true)).toBe("more");
    // More sub-pages do not light a main tab.
    expect(activeNavKey("/dashboard/qr", true)).toBeNull();
  });

  it("standard active keys keep Home exact", () => {
    expect(activeNavKey("/dashboard", false)).toBe("home");
    expect(activeNavKey("/dashboard/products", false)).toBe("products");
    expect(activeNavKey("/dashboard/store", false)).toBe("store");
    expect(FRANCHISE_NAV).toHaveLength(4);
  });
});
