import { Suspense } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { accountState, dashboardState, franchiseFns } = vi.hoisted(() => {
  const accountState: { current: unknown } = { current: null };
  const dashboardState: { outlets: Array<Record<string, unknown>> } = { outlets: [] };
  const franchiseFns = {
    franchiseDashboard: vi.fn(async () => ({
      available: true as const,
      franchise: {
        id: "fr-1",
        name: "Hey",
        city: "Bhopal",
        createdAt: null,
        outlets: dashboardState.outlets,
        dishes: [],
        overrides: [],
        billing: {
          status: "none" as const,
          outletCount: 0,
          amountInr: 0,
          periodEnd: null,
          razorpaySubscriptionId: null,
        },
      },
    })),
    createFranchise: vi.fn(async () => ({ ok: true as const })),
    updateFranchise: vi.fn(async () => ({ ok: true as const })),
    createFranchiseOutlet: vi.fn(
      async (input: {
        data: { username: string; name: string; area: string; landmark: string };
      }) => {
        dashboardState.outlets = [
          {
            outletUserId: "out-1",
            outletUsername: input.data.username,
            name: input.data.name,
            area: input.data.area,
            landmark: input.data.landmark,
            liveDishCount: 0,
            coveredByFranchiseBill: false,
          },
        ];
        return { ok: true as const, username: input.data.username };
      },
    ),
    addFranchiseOutlet: vi.fn(
      async (input: {
        data: { username: string; name: string; area: string; landmark: string };
      }) => {
        if (input.data.username.includes(" ")) {
          return {
            ok: false as const,
            error: `Usernames can't contain spaces — try "sunrisebandra".`,
          };
        }
        dashboardState.outlets = [
          {
            outletUserId: "out-1",
            outletUsername: input.data.username,
            name: input.data.name,
            area: input.data.area,
            landmark: input.data.landmark,
            liveDishCount: 0,
            coveredByFranchiseBill: false,
          },
        ];
        return { ok: true as const };
      },
    ),
    removeFranchiseOutlet: vi.fn(async () => ({ ok: true as const })),
    saveFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    deleteFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    setFranchisePriceOverride: vi.fn(async () => ({ ok: true as const })),
    publishFranchiseMenu: vi.fn(async () => ({ ok: true as const, outlets: 1, dishes: 0 })),
    createFranchiseSubscription: vi.fn(async () => ({ ok: true as const })),
    verifyFranchisePayment: vi.fn(async () => ({ ok: true as const })),
    cancelFranchiseSubscription: vi.fn(async () => ({ ok: true as const })),
  };
  return { accountState, dashboardState, franchiseFns };
});

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/lib/account", () => ({
  accountQuery: { queryKey: ["account"], queryFn: async () => accountState.current },
}));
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

import { FranchiseDashboardPage } from "@/routes/_authenticated/dashboard.franchise";

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Suspense fallback={null}>
        <FranchiseDashboardPage />
      </Suspense>
    </QueryClientProvider>,
  );
}

describe("Franchise dashboard — add outlet (2026-12-08 fix)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dashboardState.outlets = [];
    accountState.current = { user: { id: "owner-1", email: "owner@example.com" } };
  });

  it("'Add an outlet first' reveals and focuses the outlet form (create mode, name first)", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("add-outlet-first")).toBeInTheDocument());
    fireEvent.click(screen.getByTestId("add-outlet-first"));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Outlet name")), {
      timeout: 2000,
    });
  });

  it("submitting a valid outlet adds it to the list", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("outlet-username")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Link an existing page" }));
    fireEvent.change(screen.getByTestId("outlet-username"), {
      target: { value: "sunrise_bandra" },
    });
    fireEvent.change(screen.getByLabelText("Outlet name"), {
      target: { value: "Bandra West" },
    });
    fireEvent.click(screen.getByRole("button", { name: /link outlet/i }));
    await waitFor(() =>
      expect(screen.getByText(/izzytag\.shop\/sunrise_bandra/)).toBeInTheDocument(),
    );
    expect(franchiseFns.addFranchiseOutlet).toHaveBeenCalled();
  });

  it("a username with a space shows a specific visible error, not silence", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("outlet-username")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Link an existing page" }));
    fireEvent.change(screen.getByTestId("outlet-username"), {
      target: { value: "sunrise bandra" },
    });
    fireEvent.change(screen.getByLabelText("Outlet name"), {
      target: { value: "Bandra West" },
    });
    fireEvent.click(screen.getByRole("button", { name: /link outlet/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("can't contain spaces"),
    );
    expect(screen.queryByText(/izzytag\.shop\/sunrise/)).not.toBeInTheDocument();
  });
});

describe("Franchise home — built around outlets, Add outlet first (2026-12-08 redesign)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dashboardState.outlets = [];
    accountState.current = { user: { id: "owner-1", email: "owner@example.com" } };
  });

  it("the main action is a big Add outlet button, first on the page", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("add-outlet")).toBeInTheDocument());
    const button = screen.getByTestId("add-outlet");
    expect(button).toHaveTextContent("Create a new outlet");
    // It is the first button on the page — ahead of the bill card.
    const buttons = screen.getAllByRole("button");
    expect(buttons[0]).toBe(button);
    expect(button.className).toMatch(/min-h-\[56px\]/);
  });

  it("home shows the franchise profile, master menu card and outlets", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText("Master menu")).toBeInTheDocument());
    expect(screen.getByText(/upload dishes here/)).toBeInTheDocument();
    const upload = screen.getByRole("link", { name: /upload dishes/i });
    expect(upload).toHaveAttribute("href", "/dashboard/products");
    expect(screen.getByText("Your outlets")).toBeInTheDocument();
  });

  it("tapping Add outlet reveals and focuses the outlet form (create mode, name first)", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("add-outlet")).toBeInTheDocument());
    fireEvent.click(screen.getByTestId("add-outlet"));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Outlet name")), {
      timeout: 2000,
    });
  });

  it("tapping an outlet opens its management view, not the public page", async () => {
    dashboardState.outlets = [
      {
        outletUserId: "out-1",
        outletUsername: "sunrise_bandra",
        name: "Bandra West",
        area: "Bandra West",
        landmark: "",
        liveDishCount: 0,
        coveredByFranchiseBill: false,
      },
    ];
    renderPage();
    await waitFor(() =>
      expect(screen.getByText(/izzytag\.shop\/sunrise_bandra/)).toBeInTheDocument(),
    );
    const link = screen.getByRole("link", { name: /Bandra West/ });
    expect(link).toHaveAttribute("href", "/dashboard/franchise/outlet/$outletUserId");
  });
});

describe("Franchise dashboard home — master menu moved to Menu items (2026-12-08)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dashboardState.outlets = [];
    accountState.current = { user: { id: "owner-1", email: "owner@example.com" } };
  });

  it("home has no master-menu editing — header, bill and outlets only", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText("Combined bill")).toBeInTheDocument());
    // Header, bill card and outlets stay.
    expect(screen.getByRole("heading", { name: "Hey" })).toBeInTheDocument();
    expect(screen.getByText("Your outlets")).toBeInTheDocument();
    expect(screen.getByTestId("add-outlet-first")).toBeInTheDocument();
    // No dish editing on home any more.
    expect(
      screen.queryByRole("button", { name: /add dish to master menu/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /publish menu to all outlets/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Dish name")).not.toBeInTheDocument();
    expect(screen.queryByText("Price per outlet")).not.toBeInTheDocument();
    expect(franchiseFns.publishFranchiseMenu).not.toHaveBeenCalled();
  });

  it("bill card links to the master menu on the Menu items tab", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText("Combined bill")).toBeInTheDocument());
    const link = screen.getByRole("link", { name: /manage master menu/i });
    expect(link).toHaveAttribute("href", "/dashboard/products");
  });
});

describe("Franchise dashboard — create an outlet in place (2026-12-10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dashboardState.outlets = [];
    accountState.current = { user: { id: "owner-1", email: "owner@example.com" } };
  });

  it("create is the default tab and typing the name suggests the page name", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("outlet-username")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Create outlet" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    expect((screen.getByTestId("outlet-username") as HTMLInputElement).value).toBe("shivaji_nagar");
    expect(screen.getByText(/izzytag.shop\/shivaji_nagar/)).toBeTruthy();
  });

  it("creating an outlet adds it to the list with link and QR", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("outlet-username")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create outlet" }));
    await waitFor(() =>
      expect(screen.getByText(/izzytag\.shop\/shivaji_nagar ·/)).toBeInTheDocument(),
    );
    expect(franchiseFns.createFranchiseOutlet).toHaveBeenCalledWith({
      data: {
        franchiseId: "fr-1",
        username: "shivaji_nagar",
        name: "Shivaji Nagar",
        area: "",
        landmark: "",
      },
    });
    expect(franchiseFns.addFranchiseOutlet).not.toHaveBeenCalled();
    // The bill now counts the new outlet.
    expect(screen.getByText("1 outlet × ₹99 = ₹99/month")).toBeInTheDocument();
  });

  it("a taken page name shows the suggested alternative inline", async () => {
    franchiseFns.createFranchiseOutlet.mockResolvedValueOnce({
      ok: false as const,
      error: `@shivaji_nagar is already taken — try @shivaji_nagar1.`,
    });
    renderPage();
    await waitFor(() => expect(screen.getByTestId("outlet-username")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create outlet" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("already taken — try @shivaji_nagar1"),
    );
    expect(screen.queryByText(/izzytag\.shop\/shivaji_nagar ·/)).not.toBeInTheDocument();
  });

  it("a taken page name error clears as soon as the page name changes", async () => {
    franchiseFns.createFranchiseOutlet.mockResolvedValueOnce({
      ok: false as const,
      error: `@shivaji_nagar is already taken — try @shivaji_nagar1.`,
    });
    renderPage();
    await waitFor(() => expect(screen.getByTestId("outlet-username")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create outlet" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("already taken — try @shivaji_nagar1"),
    );
    // The old error must not sit under the form while the owner
    // fixes the handle — the new handle is re-checked on the
    // next submit, not before.
    fireEvent.change(screen.getByTestId("outlet-username"), {
      target: { value: "shivaji_nagar1" },
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("switching to link mode keeps the old link flow working", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("outlet-username")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Link an existing page" }));
    expect(screen.getByRole("button", { name: /link outlet/i })).toBeInTheDocument();
    fireEvent.change(screen.getByTestId("outlet-username"), {
      target: { value: "sunrise_bandra" },
    });
    fireEvent.change(screen.getByLabelText("Outlet name"), {
      target: { value: "Bandra West" },
    });
    fireEvent.click(screen.getByRole("button", { name: /link outlet/i }));
    await waitFor(() =>
      expect(screen.getByText(/izzytag\.shop\/sunrise_bandra/)).toBeInTheDocument(),
    );
    expect(franchiseFns.createFranchiseOutlet).not.toHaveBeenCalled();
  });
});
