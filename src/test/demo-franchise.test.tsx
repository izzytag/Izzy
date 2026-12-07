import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Route as FranchiseRoute, FranchiseDemoPage } from "@/routes/demo.franchise";
import {
  FRANCHISE_OUTLETS,
  FRANCHISE_PRICE_PER_OUTLET,
  franchiseMonthlyBill,
} from "@/lib/demo-franchise";

describe("franchise demo data (Sagar Gaire example)", () => {
  it("shows five Bhopal outlets", () => {
    expect(FRANCHISE_OUTLETS).toHaveLength(5);
    expect(FRANCHISE_OUTLETS.map((o) => o.area)).toEqual([
      "Shivaji Nagar",
      "TT Nagar",
      "Idgah Hills",
      "Berasia Road",
      "Ayodhya Bypass",
    ]);
  });

  it("bills five outlets at ₹99/month Pro — ₹495/month combined", () => {
    expect(FRANCHISE_PRICE_PER_OUTLET).toBe(99);
    expect(franchiseMonthlyBill(FRANCHISE_OUTLETS.length)).toBe(495);
  });
});

describe("franchise demo page", () => {
  it("is noindex — an example, not a real customer page", () => {
    const head = (FranchiseRoute as { options: { head: () => { meta?: Record<string, unknown>[] } } }).options.head();
    expect(head.meta?.find((m) => m["name"] === "robots")?.["content"]).toBe("noindex");
  });

  it("renders the franchise view with the demo disclaimer and bill", async () => {
    const rootRoute = createRootRoute({ component: () => <Outlet /> });
    const franchiseRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: "/demo/franchise",
      component: FranchiseDemoPage,
    });
    const authRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: "/auth",
      component: () => null,
    });
    const spiceRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: "/demo/spice-route",
      component: () => null,
    });
    const router = createRouter({
      routeTree: rootRoute.addChildren([franchiseRoute, authRoute, spiceRoute]),
      history: createMemoryHistory({ initialEntries: ["/demo/franchise"] }),
    });
    await router.load();
    render(<RouterProvider router={router} />);

    expect(screen.getByText("One menu. Five outlets.")).toBeInTheDocument();
    expect(screen.getByText(/Example franchise/)).toBeInTheDocument();
    expect(screen.getByText(/not an Izzy customer/)).toBeInTheDocument();
    expect(screen.getByText("₹495/month")).toBeInTheDocument();
    expect(screen.getAllByText(/Combined billing is a future build/)).toHaveLength(2);
    for (const outlet of FRANCHISE_OUTLETS) {
      expect(screen.getByText(outlet.name)).toBeInTheDocument();
    }
    expect(screen.getByText(/Price override — example/)).toBeInTheDocument();
    expect(screen.getByText("How it works for a franchise")).toBeInTheDocument();
  });
});
