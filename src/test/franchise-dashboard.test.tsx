import { Suspense } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { accountState, dashboardState, franchiseFns, locationState } = vi.hoisted(() => {
  const locationState: { pathname: string } = { pathname: "/dashboard/franchise" };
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
            live: true,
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
            live: true,
          },
        ];
        return { ok: true as const };
      },
    ),
    removeFranchiseOutlet: vi.fn(async () => ({ ok: true as const })),
    setFranchiseOutletLive: vi.fn(async () => ({ ok: true as const })),
    saveFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    deleteFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    setFranchisePriceOverride: vi.fn(async () => ({ ok: true as const })),
    publishFranchiseMenu: vi.fn(async () => ({ ok: true as const, outlets: 1, dishes: 0 })),
    createFranchiseSubscription: vi.fn(async () => ({ ok: true as const })),
    verifyFranchisePayment: vi.fn(async () => ({ ok: true as const })),
    cancelFranchiseSubscription: vi.fn(async () => ({ ok: true as const })),
  };
  return { accountState, dashboardState, franchiseFns, locationState };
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
    useLocation: () => ({ pathname: locationState.pathname }),
    Outlet: () => <div data-testid="outlet-edit-child">Outlet edit screen</div>,
    Link: ({
      children,
      to,
      params,
      className,
      "aria-label": ariaLabel,
    }: {
      children?: React.ReactNode;
      to?: string;
      params?: Record<string, string>;
      className?: string;
      "aria-label"?: string;
    }) => {
      let href = to ?? "#";
      for (const [key, value] of Object.entries(params ?? {})) {
        href = href.replace(`$${key}`, value);
      }
      return (
        <a href={href} className={className} aria-label={ariaLabel}>
          {children}
        </a>
      );
    },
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

async function openAddOutletPopup() {
  await waitFor(() => expect(screen.getByTestId("add-outlet")).toBeInTheDocument());
  fireEvent.click(screen.getByTestId("add-outlet"));
  await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
}

describe("Franchise dashboard — add outlet (2026-12-08 fix)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    locationState.pathname = "/dashboard/franchise";
    dashboardState.outlets = [];
    accountState.current = { user: { id: "owner-1", email: "owner@example.com" } };
  });

  it("Add a new outlet opens a pop-up with the outlet form (create mode, name first)", async () => {
    renderPage();
    await openAddOutletPopup();
    expect(screen.getByRole("dialog")).toHaveTextContent("Add a new outlet");
    expect(screen.getByLabelText("Outlet name")).toBeInTheDocument();
    // Cancel closes the pop-up without creating anything.
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(franchiseFns.createFranchiseOutlet).not.toHaveBeenCalled();
  });

  it("submitting a valid outlet adds it to the list", async () => {
    renderPage();
    await openAddOutletPopup();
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
      expect(screen.getByText(/Bandra West · @sunrise_bandra/)).toBeInTheDocument(),
    );
    expect(franchiseFns.addFranchiseOutlet).toHaveBeenCalled();
  });

  it("a username with a space shows a specific visible error, not silence", async () => {
    renderPage();
    await openAddOutletPopup();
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
    expect(screen.queryByText(/Bandra West · @/)).not.toBeInTheDocument();
  });
});

describe("Franchise home — built around outlets, Add outlet first (2026-12-08 redesign)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    locationState.pathname = "/dashboard/franchise";
    dashboardState.outlets = [];
    accountState.current = { user: { id: "owner-1", email: "owner@example.com" } };
  });

  it("the main action is a big Add outlet button, first on the page", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId("add-outlet")).toBeInTheDocument());
    const button = screen.getByTestId("add-outlet");
    expect(button).toHaveTextContent("Add a new outlet");
    // It is the first button on the page — ahead of the bill card.
    const buttons = screen.getAllByRole("button");
    expect(buttons[0]).toBe(button);
    expect(button.className).toMatch(/min-h-\[52px\]/);
  });

  it("tapping Add outlet opens the pop-up (create mode, name first)", async () => {
    renderPage();
    await openAddOutletPopup();
    expect(screen.getByLabelText("Outlet name")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create outlet" })).toBeInTheDocument();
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
            live: true,
      },
    ];
    renderPage();
    await waitFor(() =>
      expect(screen.getByText(/Bandra West · @sunrise_bandra/)).toBeInTheDocument(),
    );
    const link = screen.getByRole("link", { name: /Bandra West · @sunrise_bandra/ });
    expect(link).toHaveAttribute("href", "/dashboard/franchise/outlet/out-1");
  });
});

describe("Franchise Home — outlet list with Edit and Delete (Mukesh nav spec, 2026-12-13)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    locationState.pathname = "/dashboard/franchise";
    dashboardState.outlets = [
      {
        outletUserId: "out-1",
        outletUsername: "sunrise_bandra",
        name: "Bandra West",
        area: "Bandra West",
        landmark: "",
        liveDishCount: 2,
        coveredByFranchiseBill: false,
            live: true,
      },
    ];
    accountState.current = { user: { id: "owner-1", email: "owner@example.com" } };
  });

  it("each outlet has exactly Edit and Delete buttons; Edit opens outlet menu editing", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByText(/Bandra West · @sunrise_bandra/)).toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: "Edit Bandra West" })).toHaveAttribute(
      "href",
      "/dashboard/franchise/outlet/out-1",
    );
    expect(screen.getByRole("button", { name: "Delete Bandra West" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /manage menu/i })).not.toBeInTheDocument();
    // Mukesh 2026-12-13: outlet is a card, Edit/Delete at its
    // BOTTOM — after the outlet info in DOM order, in one row.
    const card = screen.getByText(/Bandra West · @sunrise_bandra/).closest("li")!;
    const edit = screen.getByRole("link", { name: "Edit Bandra West" });
    const del = screen.getByRole("button", { name: "Delete Bandra West" });
    expect(card).toContainElement(edit);
    expect(card).toContainElement(del);
    expect(edit.parentElement).toBe(del.parentElement);
    expect(
      screen
        .getByText(/Bandra West · @sunrise_bandra/)
        .compareDocumentPosition(edit) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("Edit route renders the outlet edit child screen, not Home (2026-12-13 fix)", async () => {
    // Regression: dashboard.franchise is the parent route of
    // the outlet edit route; without rendering <Outlet /> for
    // child paths, tapping Edit changed the URL but Home
    // stayed on screen and the edit screen never appeared.
    locationState.pathname = "/dashboard/franchise/outlet/out-1";
    renderPage();
    await waitFor(() => expect(screen.getByTestId("outlet-edit-child")).toBeInTheDocument());
    expect(screen.queryByTestId("add-outlet")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit Bandra West" })).not.toBeInTheDocument();
  });

  it("Delete asks first, explains what happens, and only then deletes", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Delete Bandra West" })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete Bandra West" }));
    // Confirm step explains the consequence before anything is deleted.
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "shared menu dishes come off its page",
    );
    expect(franchiseFns.removeFranchiseOutlet).not.toHaveBeenCalled();
    // Keeping the outlet closes the confirm without deleting.
    fireEvent.click(screen.getByRole("button", { name: "Keep this outlet" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(franchiseFns.removeFranchiseOutlet).not.toHaveBeenCalled();
    // Confirming deletes exactly that outlet.
    fireEvent.click(screen.getByRole("button", { name: "Delete Bandra West" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete Bandra West" }));
    await waitFor(() => expect(franchiseFns.removeFranchiseOutlet).toHaveBeenCalled());
    expect(franchiseFns.removeFranchiseOutlet).toHaveBeenCalledWith({
      data: { franchiseId: "fr-1", outletUserId: "out-1" },
    });
  });
});

describe("Franchise Home — simplified (Mukesh Home spec, 2026-12-13)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    locationState.pathname = "/dashboard/franchise";
    dashboardState.outlets = [
      {
        outletUserId: "out-1",
        outletUsername: "sunrise_bandra",
        name: "Bandra West",
        area: "Bandra West",
        landmark: "",
        liveDishCount: 2,
        coveredByFranchiseBill: false,
        live: true,
      },
    ];
    accountState.current = { user: { id: "owner-1", email: "owner@example.com" } };
  });

  it("Home is only header, Add outlet and outlet cards — other cards removed", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByText(/Bandra West · @sunrise_bandra/)).toBeInTheDocument(),
    );
    expect(screen.getByRole("heading", { name: "Hey" })).toBeInTheDocument();
    expect(screen.getByTestId("add-outlet")).toBeInTheDocument();
    expect(screen.getByText("Outlets")).toBeInTheDocument();
    // Removed from Home: menu-management card, combined bill,
    // inline create/link form.
    expect(screen.queryByText("Menu management")).not.toBeInTheDocument();
    expect(screen.queryByText("Combined bill")).not.toBeInTheDocument();
    expect(screen.queryByTestId("start-combined-bill")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Outlet name")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("outlet card Live toggle pauses and resumes that outlet", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Live toggle for Bandra West" })).toBeInTheDocument(),
    );
    const toggle = screen.getByRole("switch", { name: "Live toggle for Bandra West" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Live")).toBeInTheDocument();
    fireEvent.click(toggle);
    await waitFor(() => expect(franchiseFns.setFranchiseOutletLive).toHaveBeenCalled());
    expect(franchiseFns.setFranchiseOutletLive).toHaveBeenCalledWith({
      data: { franchiseId: "fr-1", outletUserId: "out-1", live: false },
    });
    expect(screen.getByText("Paused")).toBeInTheDocument();
  });
});

describe("Franchise dashboard — create an outlet in place (2026-12-10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    locationState.pathname = "/dashboard/franchise";
    dashboardState.outlets = [];
    accountState.current = { user: { id: "owner-1", email: "owner@example.com" } };
  });

  it("create is the default tab and typing the name suggests the page name", async () => {
    renderPage();
    await openAddOutletPopup();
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
    await openAddOutletPopup();
    await waitFor(() => expect(screen.getByTestId("outlet-username")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create outlet" }));
    await waitFor(() =>
      expect(screen.getByText(/Shivaji Nagar · @shivaji_nagar/)).toBeInTheDocument(),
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
    // Pop-up closes and the new outlet card is in the list.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("a taken page name shows the suggested alternative inline", async () => {
    franchiseFns.createFranchiseOutlet.mockResolvedValueOnce({
      ok: false as const,
      error: `@shivaji_nagar is already taken — try @shivaji_nagar1.`,
    });
    renderPage();
    await openAddOutletPopup();
    await waitFor(() => expect(screen.getByTestId("outlet-username")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create outlet" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("already taken — try @shivaji_nagar1"),
    );
    expect(screen.queryByText(/Shivaji Nagar · @/)).not.toBeInTheDocument();
  });

  it("a taken page name error clears as soon as the page name changes", async () => {
    franchiseFns.createFranchiseOutlet.mockResolvedValueOnce({
      ok: false as const,
      error: `@shivaji_nagar is already taken — try @shivaji_nagar1.`,
    });
    renderPage();
    await openAddOutletPopup();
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
    await openAddOutletPopup();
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
      expect(screen.getByText(/Bandra West · @sunrise_bandra/)).toBeInTheDocument(),
    );
    expect(franchiseFns.createFranchiseOutlet).not.toHaveBeenCalled();
  });
});
