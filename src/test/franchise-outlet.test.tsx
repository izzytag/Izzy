import { Suspense } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { detailState, franchiseFns } = vi.hoisted(() => {
  const detailState: { detail: unknown } = { detail: null };
  const franchiseFns = {
    franchiseOutletDetail: vi.fn(async () => detailState.detail),
    saveFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    deleteFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    setFranchisePriceOverride: vi.fn(async () => ({ ok: true as const })),
    publishFranchiseMenu: vi.fn(async () => ({ ok: true as const, outlets: 1, dishes: 1 })),
    saveFranchiseOutletDish: vi.fn(async () => ({ ok: true as const })),
    franchiseOutletMenuState: vi.fn(async () => ({ available: true as const, items: null })),
    setFranchiseOutletMenu: vi.fn(async () => ({ ok: true as const })),
    deleteFranchiseOutletDish: vi.fn(async () => ({ ok: true as const })),
  };
  return { detailState, franchiseFns };
});

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/lib/franchise.functions", () => franchiseFns);
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({
      children,
      to,
      className,
    }: {
      children?: React.ReactNode;
      to?: string;
      className?: string;
    }) => (
      <a href={to ?? "#"} className={className}>
        {children}
      </a>
    ),
  };
});

import { FranchiseOutletDetailPage } from "@/routes/_authenticated/dashboard.franchise.outlet.$outletUserId";

const outletDetail = {
  available: true as const,
  outlet: {
    franchiseId: "fr-1",
    franchiseName: "Sunrise Foods",
    outletUserId: "out-1",
    outletUsername: "sunrise_bandra",
    name: "Bandra West",
    area: "Bandra West",
    landmark: "Near the main market",
    liveDishCount: 1,
    coveredByFranchiseBill: false,
    dishes: [
      {
        id: "dish-1",
        name: "Veg Biryani",
        description: "Seasonal vegetables layered with basmati.",
        price: "₹229",
        image: null,
        category: "Main Course",
        position: 0,
      },
    ],
    overrides: [{ dishId: "dish-1", outletUserId: "out-1", price: "₹249" }],
    ownDishes: [
      {
        id: "own-1",
        name: "Bandra Special Thali",
        description: "Only served at this outlet.",
        price: "₹299",
        image: null,
        category: "Main Course",
        position: 0,
      },
    ],
  },
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Suspense fallback={null}>
        <FranchiseOutletDetailPage outletUserId="out-1" />
      </Suspense>
    </QueryClientProvider>,
  );
}

describe("Franchise outlet view (2026-12-08 redesign)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    detailState.detail = outletDetail;
  });

  it("shows the outlet's page link, QR and a View as customer action", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Bandra West" })).toBeInTheDocument(),
    );
    expect(screen.getByText("https://izzytag.shop/sunrise_bandra")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view as customer/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /all outlets/i })).toHaveAttribute(
      "href",
      "/dashboard/franchise",
    );
    // A QR code renders for the outlet's page (the 140px QR svg,
    // distinct from the small lucide icons on the page).
    expect(document.querySelector('svg[width="140"]')).toBeInTheDocument();
  });

  it("previews the outlet menu with its override price and its own dishes", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("franchise-menu-preview")).toBeInTheDocument());
    const preview = screen.getByTestId("franchise-menu-preview");
    // The master dish shows the outlet's price, not the master price.
    expect(within(preview).getByText("Veg Biryani")).toBeInTheDocument();
    expect(within(preview).getByText("₹249")).toBeInTheDocument();
    expect(within(preview).queryByText("₹229")).not.toBeInTheDocument();
    // The outlet's own dish is marked as outlet-only.
    expect(within(preview).getByText("Bandra Special Thali")).toBeInTheDocument();
    expect(within(preview).getByText("₹299")).toBeInTheDocument();
    expect(within(preview).getByText("Only at this outlet")).toBeInTheDocument();
  });

  it("can add a dish that belongs to this outlet only", async () => {
    renderPage();
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Dishes only at this outlet" }),
      ).toBeInTheDocument(),
    );
    fireEvent.change(screen.getByLabelText("Dish name"), {
      target: { value: "Bandra Pav Bhaji" },
    });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "₹179" } });
    fireEvent.click(screen.getByRole("button", { name: /add dish to this outlet/i }));
    await waitFor(() => expect(franchiseFns.saveFranchiseOutletDish).toHaveBeenCalled());
    expect(franchiseFns.saveFranchiseOutletDish).toHaveBeenCalledWith({
      data: expect.objectContaining({
        franchiseId: "fr-1",
        outletUserId: "out-1",
        name: "Bandra Pav Bhaji",
        price: "₹179",
      }),
    });
  });

  it("can set a per-outlet price override for a master dish", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Prices at this outlet" })).toBeInTheDocument(),
    );
    fireEvent.change(screen.getByLabelText("Veg Biryani price at Bandra West"), {
      target: { value: "₹259" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(franchiseFns.setFranchisePriceOverride).toHaveBeenCalled());
    expect(franchiseFns.setFranchisePriceOverride).toHaveBeenCalledWith({
      data: {
        franchiseId: "fr-1",
        outletUserId: "out-1",
        dishId: "dish-1",
        price: "₹259",
      },
    });
  });

  it("picks dishes from the master menu — remove saves the outlet menu", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Dishes at this outlet" })).toBeInTheDocument(),
    );
    expect(screen.getByText(/serves 1 of 1 dishes/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenCalled());
    expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenCalledWith({
      data: {
        franchiseId: "fr-1",
        outletUserId: "out-1",
        items: [{ dishId: "dish-1", hidden: true }],
      },
    });
    await waitFor(() => expect(screen.getByText(/not served here/)).toBeInTheDocument());
  });

  it("shows a plain message when the outlet is not part of the franchise", async () => {
    detailState.detail = { available: true as const, outlet: null };
    renderPage();
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "That outlet was not found" }),
      ).toBeInTheDocument(),
    );
  });
});
