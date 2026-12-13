import { Suspense } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    addFranchiseOutletDishesBulk: vi.fn(async () => ({ ok: true as const, added: 1 })),
    deleteFranchiseOutletDish: vi.fn(async () => ({ ok: true as const })),
    franchiseOutletMenuState: vi.fn(async () => ({
      available: true as const,
      items: [{ dishId: "dish-1", position: 0, hidden: false }],
    })),
    setFranchiseOutletMenu: vi.fn(async () => ({ ok: true as const })),
    updateFranchiseOutletAppearance: vi.fn(async () => ({ ok: true as const })),
  };
  return { detailState, franchiseFns };
});

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/lib/franchise.functions", () => franchiseFns);
vi.mock("@/lib/account", () => ({
  accountQuery: {
    queryKey: ["account"],
    queryFn: async () => ({
      user: { id: "owner-1", email: "owner@example.com" },
      profile: { avatar_url: null, category: null, socials: null },
    }),
  },
}));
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

import { toast } from "sonner";
import { FranchiseOutletDetailPage } from "@/routes/_authenticated/dashboard.franchise.outlet.$outletUserId";
import { OutletAppearanceSection } from "@/components/FranchiseOutletView";
import { dragTargetIndex, reorderListItem } from "@/lib/franchise";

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
    theme: "light",
    brandColor: null,
    ownDishes: [
      {
        id: "own-1",
        name: "Bandra Special Thali",
        description: "Only served at this outlet.",
        price: "₹299",
        image: null,
        imageUrls: [],
        category: "Main Course",
        optionLabel: null,
        options: [],
        optionPrices: [],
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

  it("Edit has no Add food box; menu and prices are one merged section", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "This outlet's menu" })).toBeInTheDocument(),
    );
    // Mukesh 2026-12-13: Add food box removed, Prices merged in.
    expect(
      screen.queryByRole("heading", { name: "Add food to this outlet's menu" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Dish" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /upload photos in bulk/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Prices at this outlet" })).not.toBeInTheDocument();
    // One row carries Add/Remove AND this outlet's price together.
    const row = screen
      .getAllByText("Veg Biryani")
      .map((el) => el.closest("li"))
      .find((el) => el !== null);
    expect(row).not.toBeNull();
    expect(within(row!).getByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(within(row!).getByLabelText("Veg Biryani price at Bandra West")).toHaveValue("₹249");
    expect(within(row!).getByRole("button", { name: "Save price" })).toBeInTheDocument();
    expect(within(row!).getByRole("button", { name: "Move Veg Biryani up" })).toBeInTheDocument();
  });

  it("Edit lands on this outlet's menu first; no appearance controls on Edit", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "This outlet's menu" })).toBeInTheDocument(),
    );
    const headings = screen
      .getAllByRole("heading")
      .map((h) => h.textContent ?? "");
    const pickMenu = headings.findIndex((t) => t === "This outlet's menu");
    const preview = headings.findIndex((t) => t.includes("as customers see it"));
    expect(pickMenu).toBeGreaterThanOrEqual(0);
    expect(preview).toBeGreaterThan(pickMenu);
    // Menu look changes ONLY in the Preview tab (Mukesh,
    // 2026-12-13): Edit has no appearance section or save.
    expect(headings).not.toContain("Menu appearance");
    expect(screen.queryByRole("button", { name: "Save appearance" })).not.toBeInTheDocument();
    // Menu preview on Edit shows brand name only at the top.
    expect(
      screen.getByRole("heading", { name: /Menu — Sunrise Foods, as customers see it/ }),
    ).toBeInTheDocument();
    // Remove controls for shared dishes are on this same screen.
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
  });

  it("can set a per-outlet price override for a master dish", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "This outlet's menu" })).toBeInTheDocument(),
    );
    fireEvent.change(screen.getByLabelText("Veg Biryani price at Bandra West"), {
      target: { value: "₹259" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save price" }));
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

  it("manages this outlet's menu separately: removing a shared dish saves only this outlet", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "This outlet's menu" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenCalled());
    expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenCalledWith({
      data: {
        franchiseId: "fr-1",
        outletUserId: "out-1",
        items: [{ dishId: "dish-1", hidden: true }],
      },
    });
  });

  it("rolls the picker back when removing a dish fails to save (server error result)", async () => {
    // Regression (bug hunt 2026-12-13 17:20 IST): apply() set
    // the new items optimistically and a failed save only
    // toasted, so the picker kept showing "not served here"
    // for a change the server never saved.
    franchiseFns.setFranchiseOutletMenu.mockResolvedValueOnce({
      ok: false,
      error: "Could not update this outlet's menu.",
    } as never);
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "This outlet's menu" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Could not update this outlet's menu."),
    );
    // The dish is served again, exactly as the server has it.
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(screen.queryByText(/not served here/i)).not.toBeInTheDocument();
  });

  it("rolls the picker back when removing a dish fails to save (network error)", async () => {
    franchiseFns.setFranchiseOutletMenu.mockRejectedValueOnce(new Error("offline"));
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "This outlet's menu" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Could not save this outlet's dishes. Please try again.",
      ),
    );
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(screen.queryByText(/not served here/i)).not.toBeInTheDocument();
  });

  it("Preview appearance section: theme style saves for this outlet only", async () => {
    // OutletAppearanceSection is rendered only by the Preview
    // tab now; render it directly as Preview does.
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <OutletAppearanceSection outlet={outletDetail.outlet as never} onChanged={() => {}} />
      </QueryClientProvider>,
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Menu appearance" })).toBeInTheDocument(),
    );
    expect(screen.getByTestId("outlet-appearance-preview")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Dark/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save appearance" }));
    await waitFor(() => expect(franchiseFns.updateFranchiseOutletAppearance).toHaveBeenCalled());
    expect(franchiseFns.updateFranchiseOutletAppearance).toHaveBeenCalledWith({
      data: { franchiseId: "fr-1", outletUserId: "out-1", theme: "dark", brandColor: null },
    });
  });

  it("a failed load shows an honest error with Try again, never the false database message", async () => {
    // Regression (Mukesh, 2026-12-13): the outlet detail server
    // function crashed (undefined outletTheme), the query
    // errored, and the screen falsely said "Outlet is not set
    // up yet — database update has not been applied".
    franchiseFns.franchiseOutletDetail.mockRejectedValueOnce(new Error("boom"));
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Could not load this outlet" })).toBeInTheDocument(),
    );
    expect(screen.queryByText(/database update has not been applied/i)).not.toBeInTheDocument();
    // Try again re-runs the load and the outlet screen appears.
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "This outlet's menu" })).toBeInTheDocument(),
    );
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

  it("Edit dish card fits phone: price row is full width below move controls, not squeezed beside arrows", async () => {
    // Regression (Mukesh phone screenshot 2026-12-13 22:17 IST):
    // arrows + Price here + input + Save price shared one row, so
    // the input was squeezed narrow and Save price was cut off.
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "This outlet's menu" })).toBeInTheDocument(),
    );
    const price = screen.getByTestId("outlet-dish-price");
    expect(price.className).toContain("w-full");
    expect(price.className).toContain("min-w-0");
    const input = within(price).getByLabelText("Veg Biryani price at Bandra West");
    expect(input.className).toContain("min-w-[7rem]");
    expect(input.className).toContain("flex-1");
    const savePrice = within(price).getByRole("button", { name: "Save price" });
    expect(savePrice.className).toContain("whitespace-nowrap");
    expect(savePrice.className).toContain("min-h-[44px]");
    // Arrows / drag handle are NOT inside the price row.
    expect(within(price).queryByRole("button", { name: "Move Veg Biryani up" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hold and drag to move Veg Biryani" })).toBeInTheDocument();
    expect(screen.getByText("Hold to move")).toBeInTheDocument();
  });

  it("hold-and-drag reorder logic moves a dish and clamps to the ends", () => {
    const rows = [{ dishId: "a" }, { dishId: "b" }, { dishId: "c" }];
    expect(reorderListItem(rows, 0, 2).map((r) => r.dishId)).toEqual(["b", "c", "a"]);
    expect(reorderListItem(rows, 2, 0).map((r) => r.dishId)).toEqual(["c", "a", "b"]);
    expect(reorderListItem(rows, 1, 1)).toEqual(rows);
    expect(reorderListItem(rows, 0, 9)).toEqual(rows);
    // Pointer over the third row centre, above first, below last.
    expect(dragTargetIndex(250, [50, 150, 250])).toBe(2);
    expect(dragTargetIndex(-100, [50, 150, 250])).toBe(0);
    expect(dragTargetIndex(9999, [50, 150, 250])).toBe(2);
  });

  it("dragging a dish handle down saves the new order for this outlet", async () => {
    detailState.detail = {
      ...outletDetail,
      outlet: {
        ...outletDetail.outlet,
        dishes: [
          outletDetail.outlet.dishes[0],
          { ...outletDetail.outlet.dishes[0], id: "dish-2", name: "Paneer Tikka", position: 1 },
        ],
      },
    };
    franchiseFns.franchiseOutletMenuState.mockResolvedValueOnce({
      available: true as const,
      items: [
        { dishId: "dish-1", position: 0, hidden: false },
        { dishId: "dish-2", position: 1, hidden: false },
      ],
    } as never);
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Hold and drag to move Veg Biryani" })).toBeInTheDocument(),
    );
    // jsdom has no layout: give the two rows fixed centres.
    const rowsEls = document.querySelectorAll("[data-dish-row]");
    rowsEls.forEach((el, i) => {
      (el as HTMLElement).getBoundingClientRect = () =>
        ({ top: i * 200, height: 180, bottom: i * 200 + 180, left: 0, right: 320, width: 320, x: 0, y: i * 200, toJSON: () => {} }) as DOMRect;
    });
    fireEvent.pointerDown(screen.getByRole("button", { name: "Hold and drag to move Veg Biryani" }), { clientY: 90 });
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientY: 290, bubbles: true }));
    });
    act(() => {
      window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    });
    await waitFor(() => expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenCalled());
    expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenCalledWith({
      data: {
        franchiseId: "fr-1",
        outletUserId: "out-1",
        items: [
          { dishId: "dish-2", hidden: false },
          { dishId: "dish-1", hidden: false },
        ],
      },
    });
  });
});
