import { Suspense } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { accountState, franchiseState, franchiseFns } = vi.hoisted(() => {
  const accountState: { current: unknown } = { current: null };
  const franchiseState: { franchise: unknown } = { franchise: null };
  const franchiseFns = {
    franchiseDashboard: vi.fn(async () => ({
      available: true as const,
      franchise: franchiseState.franchise,
    })),
    saveFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    deleteFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    setFranchisePriceOverride: vi.fn(async () => ({ ok: true as const })),
    publishFranchiseMenu: vi.fn(async () => ({ ok: true as const, outlets: 1, dishes: 1 })),
  };
  return { accountState, franchiseState, franchiseFns };
});

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ update: vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) })) }),
    storage: { from: () => ({ upload: vi.fn(), createSignedUrl: vi.fn() }) },
    auth: { signOut: vi.fn() },
  },
}));
vi.mock("@/lib/account", () => ({
  accountQuery: { queryKey: ["account"], queryFn: async () => accountState.current },
  linksQuery: (uid: string) => ({ queryKey: ["links", uid], queryFn: async () => [] }),
}));
vi.mock("@/lib/useRegion", () => ({ useRegion: () => "IN" as const }));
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
    useNavigate: () => vi.fn(),
  };
});

import { ProductsPage } from "@/routes/_authenticated/dashboard.products";

const franchise = {
  id: "fr-1",
  name: "Sunrise Foods",
  city: "Mumbai",
  createdAt: null,
  outlets: [
    {
      outletUserId: "out-1",
      outletUsername: "sunrise_bandra",
      name: "Bandra West",
      area: "Bandra West",
      landmark: "",
      liveDishCount: 1,
      coveredByFranchiseBill: false,
    },
  ],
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
  overrides: [],
  billing: {
    status: "none" as const,
    outletCount: 1,
    amountInr: 99,
    periodEnd: null,
    razorpaySubscriptionId: null,
  },
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Suspense fallback={null}>
        <ProductsPage />
      </Suspense>
    </QueryClientProvider>,
  );
}

function menuOwnerAccount() {
  accountState.current = {
    user: { id: "owner-1", email: "owner@example.com" },
    isPro: true,
    profile: {
      username: "sunrise_head",
      display_name: "Sunrise Foods",
      shop_type: "menu",
      avatar_url: null,
      whatsapp: null,
      suspended: false,
    },
  };
}

describe("Menu items tab — franchise owner sees the master menu (2026-12-08)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    menuOwnerAccount();
    franchiseState.franchise = franchise;
  });

  it("shows the master menu, not the head-office catalogue", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Master menu" })).toBeInTheDocument(),
    );
    expect(
      screen.getByText("One menu for every outlet — publish once, live everywhere."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Veg Biryani · ₹229/)).toBeInTheDocument();
    expect(screen.getByText("Price per outlet")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /publish menu to all outlets/i }),
    ).toBeInTheDocument();
    // No regular catalogue UI for a franchise owner — the
    // "Add Dish" button here opens the master-menu pop-up, not
    // the head-office catalogue. Bulk upload + AI IS offered,
    // pointed at the master menu like a single restaurant's.
    expect(screen.queryByRole("heading", { name: "Menu items" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /upload photos in bulk/i })).toBeInTheDocument();
  });

  it("can add a dish to the master menu", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Master menu" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add Dish" }));
    fireEvent.change(await screen.findByLabelText("Dish name"), {
      target: { value: "Paneer Tikka" },
    });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "₹249" } });
    fireEvent.click(screen.getByRole("button", { name: "Save dish" }));
    await waitFor(() => expect(franchiseFns.saveFranchiseDish).toHaveBeenCalled());
    expect(franchiseFns.saveFranchiseDish).toHaveBeenCalledWith({
      data: expect.objectContaining({
        franchiseId: "fr-1",
        name: "Paneer Tikka",
        price: "₹249",
      }),
    });
  });

  it("can edit a master dish", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Master menu" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit Veg Biryani" }));
    expect(screen.getByLabelText("Dish name")).toHaveValue("Veg Biryani");
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "₹259" } });
    fireEvent.click(screen.getByRole("button", { name: "Save dish" }));
    await waitFor(() => expect(franchiseFns.saveFranchiseDish).toHaveBeenCalled());
    expect(franchiseFns.saveFranchiseDish).toHaveBeenCalledWith({
      data: expect.objectContaining({ franchiseId: "fr-1", dishId: "dish-1", price: "₹259" }),
    });
  });

  it("can publish the master menu to all outlets", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Master menu" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: /publish menu to all outlets/i }));
    await waitFor(() => expect(franchiseFns.publishFranchiseMenu).toHaveBeenCalled());
    expect(franchiseFns.publishFranchiseMenu).toHaveBeenCalledWith({
      data: { franchiseId: "fr-1" },
    });
  });
});

describe("Menu items tab — live preview of the master menu (2026-12-08)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    menuOwnerAccount();
    franchiseState.franchise = franchise;
  });

  it("shows a live preview of the menu as customers will see it", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("franchise-menu-preview")).toBeInTheDocument());
    const preview = screen.getByTestId("franchise-menu-preview");
    expect(
      within(preview).getByRole("heading", { name: "How customers will see it" }),
    ).toBeInTheDocument();
    expect(within(preview).getByText("Veg Biryani")).toBeInTheDocument();
    expect(within(preview).getByText("₹229")).toBeInTheDocument();
    expect(within(preview).getByText("Main Course")).toBeInTheDocument();
  });

  it("the dish form is the same Add Dish form a single restaurant uses", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("franchise-menu-preview")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Add Dish" }));
    // Photos are uploaded, not pasted as a link; name, price,
    // category chips (optional, with a custom category), and
    // description — exactly the single-restaurant form.
    expect(await screen.findByText("Dish photos")).toBeInTheDocument();
    expect(screen.getByLabelText("Dish name")).toHaveAttribute("placeholder", "Dish name");
    expect(screen.getByLabelText("Price")).toHaveAttribute("placeholder", "Price, e.g. ₹499");
    expect(screen.getByRole("button", { name: "No category" })).toBeInTheDocument();
    for (const section of ["Starters", "Main Course", "Breads & Rice", "Desserts", "Drinks"]) {
      expect(screen.getByRole("button", { name: section })).toBeInTheDocument();
    }
    expect(screen.getByLabelText("Description")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save dish" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(screen.getByText("Nothing is saved until you tap Save dish.")).toBeInTheDocument();
    // No photo-link field and no category dropdown any more.
    expect(screen.queryByLabelText(/Photo link/)).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    // Nothing saved yet — the pop-up saves nothing until Save.
    expect(franchiseFns.saveFranchiseDish).not.toHaveBeenCalled();
  });

  it("picking a category offers one option, saved with the dish", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("franchise-menu-preview")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Add Dish" }));
    fireEvent.change(await screen.findByLabelText("Dish name"), {
      target: { value: "Paneer Tikka" },
    });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "₹249" } });
    fireEvent.click(screen.getByRole("button", { name: "Main Course" }));
    expect(screen.getByLabelText("Option name")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Option name"), { target: { value: "Size" } });
    fireEvent.change(screen.getByLabelText("Add your own choice"), {
      target: { value: "Half" },
    });
    fireEvent.click(screen.getByRole("button", { name: "+ Add your own" }));
    expect(screen.getByText("Half")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save dish" }));
    await waitFor(() => expect(franchiseFns.saveFranchiseDish).toHaveBeenCalled());
    expect(franchiseFns.saveFranchiseDish).toHaveBeenCalledWith({
      data: expect.objectContaining({
        franchiseId: "fr-1",
        name: "Paneer Tikka",
        optionLabel: "Size",
        options: ["Half"],
      }),
    });
  });
});

describe("Menu items tab — single restaurant keeps its own dishes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    menuOwnerAccount();
    franchiseState.franchise = null;
  });

  it("shows the normal Menu items catalogue, no master menu", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Menu items" })).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Add Dish" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Master menu" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /publish menu to all outlets/i }),
    ).not.toBeInTheDocument();
  });
});
