import { Suspense } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateMock, eqMock, accountState, franchiseFns } = vi.hoisted(() => {
  const eqMock = vi.fn(async (): Promise<{ error: { message: string; code?: string } | null }> => ({
    error: null,
  }));
  const updateMock = vi.fn((_patch: Record<string, unknown>) => ({ eq: eqMock }));
  const accountState: { current: unknown } = { current: null };
  const franchiseFns = {
    createFranchise: vi.fn(
      async (): Promise<{
        ok: boolean;
        franchiseId?: string;
        unavailable?: boolean;
        error?: string;
      }> => ({ ok: true, franchiseId: "fr-1" }),
    ),
    updateFranchise: vi.fn(async () => ({ ok: true as const })),
    franchiseDashboard: vi.fn(async (): Promise<FranchiseDashboardData> => ({
      available: true as const,
      franchise: {
        id: "fr-1",
        name: "Sunrise Foods",
        city: "Bhopal",
        createdAt: null,
        outlets: [],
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
    createFranchiseOutlet: vi.fn(async () => ({
      ok: true as const,
      username: "shivaji_nagar",
      outletUserId: "out-1",
      menuPublished: true,
    })),
    saveFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    publishFranchiseMenu: vi.fn(async () => ({ ok: true as const, outlets: 1, dishes: 1 })),
    franchiseOutletMenuState: vi.fn(async () => ({
      available: true as const,
      items: null as { dishId: string; position: number; hidden: boolean }[] | null,
    })),
    setFranchiseOutletMenu: vi.fn(async () => ({ ok: true as const })),
    deleteFranchiseDish: vi.fn(async () => ({ ok: true as const })),
    removeFranchiseOutlet: vi.fn(async () => ({ ok: true as const })),
    addFranchiseDishesBulk: vi.fn(async () => ({ ok: true as const, dishIds: [] as string[] })),
  };
  return { updateMock, eqMock, accountState, franchiseFns };
});

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: updateMock,
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
    }),
    storage: { from: () => ({ upload: vi.fn(), createSignedUrl: vi.fn() }) },
    auth: { signOut: vi.fn() },
  },
}));
vi.mock("@/lib/account", () => ({
  accountQuery: { queryKey: ["account"], queryFn: async () => accountState.current },
  linksQuery: (uid: string) => ({ queryKey: ["links", uid], queryFn: async () => [] }),
}));
vi.mock("@/lib/referral.functions", () => ({
  claimReferralAttribution: vi.fn(async () => ({ attributed: false, reason: "none" })),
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
    useNavigate: () => vi.fn(),
  };
});

import { OnboardingPage } from "@/routes/_authenticated/onboarding";
import type { FranchiseDashboardData } from "@/lib/franchise.functions";

function setProfile(overrides: Record<string, unknown> = {}) {
  accountState.current = {
    user: { id: "user-1" },
    isPro: false,
    sub: null,
    profile: {
      id: "user-1",
      display_name: null,
      bio: null,
      category: null,
      whatsapp: null,
      avatar_url: null,
      username: null,
      shop_type: null,
      ...overrides,
    },
  };
}

function renderOnboarding() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <Suspense fallback={null}>
        <OnboardingPage />
      </Suspense>
    </QueryClientProvider>,
  );
}

async function chooseMenuCard() {
  renderOnboarding();
  fireEvent.click(await screen.findByRole("button", { name: /^Menu For restaurants/ }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(await screen.findByText("How many restaurants do you run?")).toBeTruthy();
}

describe("Franchise onboarding question", () => {
  beforeEach(() => {
    updateMock.mockClear();
    eqMock.mockResolvedValue({ error: null });
    franchiseFns.createFranchise.mockResolvedValue({ ok: true, franchiseId: "fr-1" });
    franchiseFns.createFranchiseOutlet.mockClear();
    franchiseFns.setFranchiseOutletMenu.mockClear();
    franchiseFns.franchiseOutletMenuState.mockResolvedValue({
      available: true as const,
      items: null,
    });
    franchiseFns.franchiseDashboard.mockResolvedValue({
      available: true as const,
      franchise: {
        id: "fr-1",
        name: "Sunrise Foods",
        city: "Bhopal",
        createdAt: null,
        outlets: [],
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
    });
    setProfile();
  });

  /** A saved franchise, as the server returns it after the owner left halfway. */
  function savedFranchise(overrides: Record<string, unknown> = {}) {
    return {
      available: true as const,
      franchise: {
        id: "fr-1",
        name: "Sunrise Foods",
        city: "Bhopal",
        createdAt: null,
        outlets: [],
        dishes: [],
        overrides: [],
        billing: {
          status: "none" as const,
          outletCount: 0,
          amountInr: 0,
          periodEnd: null,
          razorpaySubscriptionId: null,
        },
        ...overrides,
      },
    };
  }

  /** Reach the outlets step of the franchise path. */
  async function reachOutletsStep() {
    await chooseMenuCard();
    fireEvent.click(screen.getByRole("button", { name: /^Multiple Restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(await screen.findByLabelText("Main brand name"), {
      target: { value: "Sunrise Foods" },
    });
    fireEvent.change(await screen.findByLabelText("City"), { target: { value: "Bhopal" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Add your first outlet to Sunrise Foods")).toBeTruthy();
    expect(screen.getByText("Sunrise Foods is ready — now add your outlets.")).toBeTruthy();
  }

  /** Add one dish through the "Add Dish" pop-up — the same
   * form a single-restaurant owner uses (photos, name, price,
   * category + option, description), opened from the shared
   * menu step. */
  async function addDishViaPopup(name: string, price: string) {
    fireEvent.click(screen.getByRole("button", { name: "Add Dish" }));
    fireEvent.change(await screen.findByLabelText("Dish name"), {
      target: { value: name },
    });
    fireEvent.change(await screen.findByLabelText("Price"), { target: { value: price } });
    fireEvent.click(screen.getByRole("button", { name: "Save dish" }));
    expect(await screen.findByText(name)).toBeTruthy();
  }

  /** Reach the per-outlet menu step with one outlet and two dishes. */
  async function reachOutletMenusStep() {
    await reachOutletsStep();
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create (my first|this) outlet/ }));
    expect(await screen.findByText("Shivaji Nagar")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue to the menu" }));
    expect(await screen.findByText("Your shared menu")).toBeTruthy();
    franchiseFns.saveFranchiseDish.mockResolvedValueOnce({ ok: true, dishId: "dish-1" });
    await addDishViaPopup("Veg Biryani", "229");
    franchiseFns.saveFranchiseDish.mockResolvedValueOnce({ ok: true, dishId: "dish-2" });
    await addDishViaPopup("Paneer Tikka", "199");
    fireEvent.click(screen.getByRole("button", { name: "Publish menu & continue" }));
    expect(await screen.findByText("Each outlet's menu")).toBeTruthy();
    expect(await screen.findByTestId("outlet-menu-shivaji_nagar")).toBeTruthy();
  }

  it("menu signup is asked one or more than one restaurant, with the exact card words", async () => {
    await chooseMenuCard();
    expect(screen.getByRole("button", { name: /^Single Restaurant/ })).toBeTruthy();
    expect(
      screen.getByText(/One visual menu, one QR code\. Free up to 5 dishes, Pro ₹99\/month\./),
    ).toBeTruthy();
    expect(screen.getByText("Most common")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Multiple Restaurants/ })).toBeTruthy();
    expect(screen.getByText(/One brand, many outlets\./)).toBeTruthy();
    // No real business name anywhere in the question.
    expect(screen.queryByText(/Sagar Gaire/)).toBeNull();
  });

  it("picking More than one switches the header to 8 steps before Continue", async () => {
    await chooseMenuCard();
    // Nothing picked yet: the single-restaurant count.
    expect(screen.getByText(/Step 2 of 5 — Restaurants/)).toBeTruthy();
    // The moment "More than one" is tapped — before Continue —
    // the header must agree with the option's "8 short steps".
    fireEvent.click(screen.getByRole("button", { name: /^Multiple Restaurants/ }));
    expect(screen.getByText(/Step 2 of 8 — Restaurants/)).toBeTruthy();
    // And tapping the other option flips it straight back.
    fireEvent.click(screen.getByRole("button", { name: /^Single Restaurant/ }));
    expect(screen.getByText(/Step 2 of 5 — Restaurants/)).toBeTruthy();
  });

  it("shop signup is never asked the restaurant-count question", async () => {
    renderOnboarding();
    fireEvent.click(await screen.findByRole("button", { name: /^Shop For sellers/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/top of your shop/)).toBeTruthy();
    expect(screen.queryByText("How many restaurants do you run?")).toBeNull();
  });

  it("more than one: franchise name + city, then outlets, then shared menu, then each outlet's menu, then the menu link", async () => {
    await chooseMenuCard();
    fireEvent.click(screen.getByRole("button", { name: /^Multiple Restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    // Step: franchise details — name FIRST, then city only.
    // No phone, no extra fields. The city is required: the
    // outlet form shows it pre-filled from here.
    expect(await screen.findByText("What's your main brand name?")).toBeTruthy();
    expect(screen.getByText(/Step 3 of 8 — Brand/)).toBeTruthy();
    expect(
      screen.getByText(/First your main brand name and city, then your first outlet/),
    ).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("Main brand name"), {
      target: { value: "Sunrise Foods" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Enter the city your restaurants are in.")).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("City"), { target: { value: "Bhopal" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Add your first outlet to Sunrise Foods")).toBeTruthy();
    expect(screen.getByText("Sunrise Foods is ready — now add your outlets.")).toBeTruthy();
    expect(franchiseFns.createFranchise).toHaveBeenCalledWith({
      data: { name: "Sunrise Foods", city: "Bhopal" },
    });
    expect(screen.getByText(/Step 4 of 8 — Outlets/)).toBeTruthy();

    // Step: create one outlet. The city is pre-filled from the
    // franchise (read-only — there is no per-outlet city field),
    // and the honest bill line shows before any payment.
    const cityInput = screen.getByLabelText("City") as HTMLInputElement;
    expect(cityInput.value).toBe("Bhopal");
    expect(cityInput.disabled).toBe(true);
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    expect((screen.getByLabelText("Page name") as HTMLInputElement).value).toBe("shivaji_nagar");
    fireEvent.change(await screen.findByLabelText(/Area/), { target: { value: "Linking Road" } });
    fireEvent.click(screen.getByRole("button", { name: /Create (my first|this) outlet/ }));
    expect(await screen.findByText("Shivaji Nagar")).toBeTruthy();
    expect(screen.getByText(/New · @shivaji_nagar/)).toBeTruthy();
    expect(franchiseFns.createFranchiseOutlet).toHaveBeenCalledWith({
      data: {
        franchiseId: "fr-1",
        username: "shivaji_nagar",
        name: "Shivaji Nagar",
        area: "Linking Road",
        landmark: "",
      },
    });
    expect(screen.getByText(/Your bill so far: 1 outlet × ₹99 = ₹99\/month/)).toBeTruthy();
    // The create button is pinned to the bottom of the screen
    // while the owner scrolls the outlet form on a phone — the
    // form runs past the fold, so the primary action must be
    // reachable without a full-page scroll.
    const stickyActions = screen.getByTestId("outlet-sticky-actions");
    expect(stickyActions.className).toMatch(/sticky/);
    expect(stickyActions.className).toMatch(/bottom-0/);
    // Bottom padding clears the phone home indicator, like the
    // cart and dashboard bottom bars.
    expect(stickyActions.className).toContain("env(safe-area-inset-bottom)");
    expect(stickyActions.textContent).toMatch(/Create (my first|this) outlet/);
    fireEvent.click(screen.getByRole("button", { name: "Continue to the menu" }));

    // Step: shared menu — add one dish through the "Add Dish"
    // pop-up (the same form a single-restaurant owner uses),
    // publish, then each outlet's menu.
    expect(await screen.findByText("Your shared menu")).toBeTruthy();
    expect(screen.getByText(/Step 5 of 8 — Menu/)).toBeTruthy();
    await addDishViaPopup("Veg Biryani", "229");
    // The pop-up opens fresh every time — no name or price
    // left behind from the last dish (the duplicate-price trap
    // the old inline form had).
    fireEvent.click(screen.getByRole("button", { name: "Add Dish" }));
    expect(screen.getByLabelText("Dish name")).toHaveValue("");
    const priceInput = screen.getByLabelText("Price") as HTMLInputElement;
    expect(priceInput.value).toBe("");
    expect(priceInput.placeholder).toBe("Price, e.g. ₹499");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    // The menu step shows a live preview of the menu as
    // customers will see it — the saved dish is in it, under
    // the franchise name, before anything is published.
    expect(screen.getByTestId("franchise-menu-preview")).toBeTruthy();
    expect(screen.getByText("Preview before you publish")).toBeTruthy();
    expect(screen.getByText(/One shared menu for every outlet in Sunrise Foods/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Publish menu & continue" }));
    expect(franchiseFns.publishFranchiseMenu).toHaveBeenCalledWith({
      data: { franchiseId: "fr-1" },
    });
    expect(await screen.findByText("Each outlet's menu")).toBeTruthy();
    expect(screen.getByText(/Step 6 of 8 — Outlet menus/)).toBeTruthy();
    // The outlet starts with the full shared menu.
    expect(await screen.findByTestId("outlet-menu-shivaji_nagar")).toBeTruthy();
    expect(screen.getByText("Veg Biryani · ₹229")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue to menu link" }));
    expect(await screen.findByText("Create your menu link")).toBeTruthy();
    expect(screen.getByText(/Step 7 of 8 — Menu link/)).toBeTruthy();
  });

  it("more than one: Done screen offers the franchise dashboard", async () => {
    await chooseMenuCard();
    fireEvent.click(screen.getByRole("button", { name: /^Multiple Restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(await screen.findByLabelText("Main brand name"), {
      target: { value: "Sunrise Foods" },
    });
    fireEvent.change(await screen.findByLabelText("City"), { target: { value: "Bhopal" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Add your first outlet to Sunrise Foods")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Add outlets later from your home page/ }));
    expect(await screen.findByText("Your shared menu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Continue without dishes/ }));
    expect(await screen.findByText("Each outlet's menu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue to menu link" }));
    expect(await screen.findByText("Create your menu link")).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("Menu username"), {
      target: { value: "sunrisefoods" },
    });
    expect(await screen.findByText("Available")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirm my menu link" }));
    expect(await screen.findByRole("button", { name: "Go to your home page" })).toBeTruthy();
    expect(screen.getByText(/Step 8 of 8 — Done/)).toBeTruthy();
  });

  it("a failed Skip clears its error as soon as the owner types a link", async () => {
    await chooseMenuCard();
    fireEvent.click(screen.getByRole("button", { name: /^Multiple Restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(await screen.findByLabelText("Main brand name"), {
      target: { value: "Sunrise Foods" },
    });
    fireEvent.change(await screen.findByLabelText("City"), { target: { value: "Bhopal" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Add your first outlet to Sunrise Foods")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Add outlets later from your home page/ }));
    expect(await screen.findByText("Your shared menu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Continue without dishes/ }));
    expect(await screen.findByText("Each outlet's menu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue to menu link" }));
    expect(await screen.findByText("Create your menu link")).toBeTruthy();
    // The suggested link is taken at the last moment — the Skip
    // fails with a red error. Typing a link of their own must
    // clear that stale error at once.
    eqMock.mockResolvedValueOnce({ error: { message: "duplicate key", code: "23505" } });
    fireEvent.click(screen.getByRole("button", { name: /Skip — use @sunrisefoods/ }));
    expect(await screen.findByText("That link was just taken — type your own above.")).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("Menu username"), {
      target: { value: "sunrisefoods1" },
    });
    expect(screen.queryByText("That link was just taken — type your own above.")).toBeNull();
  });

  it("franchise tables missing: honest message and a one-restaurant fallback", async () => {
    franchiseFns.createFranchise.mockResolvedValue({ ok: false, unavailable: true });
    await chooseMenuCard();
    fireEvent.click(screen.getByRole("button", { name: /^Multiple Restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(await screen.findByLabelText("Main brand name"), {
      target: { value: "Sunrise Foods" },
    });
    fireEvent.change(await screen.findByLabelText("City"), { target: { value: "Bhopal" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/Multiple-restaurant setup is not open yet/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue with one restaurant for now" }));
    // Falls back to today's exact single-restaurant menu flow.
    expect(await screen.findByText(/top of your menu/)).toBeTruthy();
  });

  it("existing user resuming onboarding is never re-asked", async () => {
    // No franchise on this account: the owner resumes at the
    // menu-link step and is never asked the count question again.
    franchiseFns.franchiseDashboard.mockResolvedValue({
      available: true as const,
      franchise: null,
      prefill: { name: "", city: "" },
    });
    setProfile({ shop_type: "menu", display_name: "Sunrise Foods", bio: "" });
    renderOnboarding();
    expect(await screen.findByText("Create your menu link")).toBeTruthy();
    expect(screen.queryByText("How many restaurants do you run?")).toBeNull();
  });

  it("existing user with a saved franchise resumes at the outlets step, name shown", async () => {
    // The owner saved a business step in an earlier visit AND
    // already has a franchise: the franchise is the flow to
    // finish, so they resume at its outlets step — with the
    // franchise name at the top — instead of landing on the
    // menu-link step with no way back to their outlets.
    setProfile({ shop_type: "menu", display_name: "Sunrise Foods", bio: "" });
    renderOnboarding();
    expect(await screen.findByText("Add your first outlet to Sunrise Foods")).toBeTruthy();
    expect(screen.getByText("Outlets inside Sunrise Foods.")).toBeTruthy();
    expect(screen.getByText(/Step 4 of 8 — Outlets/)).toBeTruthy();
    expect(screen.queryByText("How many restaurants do you run?")).toBeNull();
  });

  it("leaving and coming back keeps the outlets and dishes already added", async () => {
    // The owner added one outlet and one dish, then left for the
    // home screen. Both live on the server; returning to
    // onboarding reloads them instead of showing empty lists.
    franchiseFns.franchiseDashboard.mockResolvedValue(
      savedFranchise({
        outlets: [
          {
            outletUserId: "out-1",
            outletUsername: "sunrise_bandra",
            name: "Bandra West",
            area: "Linking Road",
            landmark: "",
            liveDishCount: 0,
            coveredByFranchiseBill: false,
          },
        ],
        dishes: [
          {
            id: "dish-1",
            name: "Veg Biryani",
            description: "",
            price: "₹229",
            image: null,
            category: "Main Course",
            position: 0,
          },
        ],
      }),
    );
    setProfile({ shop_type: "menu", display_name: null, bio: null });
    const first = renderOnboarding();
    // Resumes at the menu step, with the saved dish and bill visible.
    expect(await screen.findByText("Your shared menu")).toBeTruthy();
    expect(screen.getByText(/One shared menu for every outlet in Sunrise Foods/)).toBeTruthy();
    expect(screen.getByText("Veg Biryani")).toBeTruthy();
    expect(screen.getByTestId("franchise-menu-preview")).toBeTruthy();
    expect(screen.getByText(/Your bill so far: 1 outlet × ₹99 = ₹99\/month/)).toBeTruthy();
    expect(screen.queryByText("How many restaurants do you run?")).toBeNull();

    // Leave (unmount — the home screen) and come back: same state.
    first.unmount();
    renderOnboarding();
    expect(await screen.findByText("Your shared menu")).toBeTruthy();
    expect(screen.getByText(/One shared menu for every outlet in Sunrise Foods/)).toBeTruthy();
    expect(screen.getByText("Veg Biryani")).toBeTruthy();
    expect(screen.getByText(/Your bill so far: 1 outlet × ₹99 = ₹99\/month/)).toBeTruthy();
  });

  it("leaving after only the franchise was created resumes at the outlets step", async () => {
    franchiseFns.franchiseDashboard.mockResolvedValue(savedFranchise());
    setProfile({ shop_type: "menu", display_name: null, bio: null });
    renderOnboarding();
    expect(await screen.findByText("Add your first outlet to Sunrise Foods")).toBeTruthy();
    expect(screen.getByText("Outlets inside Sunrise Foods.")).toBeTruthy();
    expect(screen.getByText(/Step 4 of 8 — Outlets/)).toBeTruthy();
    expect(screen.queryByText("How many restaurants do you run?")).toBeNull();
  });

  it("name step advances on the create result alone — a failed dashboard load does not strand the owner", async () => {
    // The old failure: create returned only { ok: true } and the
    // screen needed a second dashboard load to learn the new id.
    // When that load failed, the franchise was created but the
    // screen never advanced. Now the id comes back with the
    // create, so the outlets step opens even when the dashboard
    // load fails outright.
    franchiseFns.franchiseDashboard.mockRejectedValue(new Error("offline"));
    await chooseMenuCard();
    fireEvent.click(screen.getByRole("button", { name: /^Multiple Restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(await screen.findByLabelText("Main brand name"), {
      target: { value: "Sunrise Foods" },
    });
    fireEvent.change(await screen.findByLabelText("City"), { target: { value: "Bhopal" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Add your first outlet to Sunrise Foods")).toBeTruthy();
    expect(screen.getByText("Sunrise Foods is ready — now add your outlets.")).toBeTruthy();
    expect(screen.queryByText(/could not be loaded/)).toBeNull();
  });

  it("tapping Continue again when the franchise already exists picks it up", async () => {
    // A re-test on the same account: the name step's create is
    // refused because the franchise is already there. The owner
    // is carried on to their saved outlets instead of being left
    // on the name step with an error and no way forward.
    franchiseFns.createFranchise.mockResolvedValue({
      ok: false,
      error: "You already have a franchise. One head-office account runs one franchise.",
    });
    await chooseMenuCard();
    fireEvent.click(screen.getByRole("button", { name: /^Multiple Restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(await screen.findByLabelText("Main brand name"), {
      target: { value: "Sunrise Foods" },
    });
    fireEvent.change(await screen.findByLabelText("City"), { target: { value: "Bhopal" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Add your first outlet to Sunrise Foods")).toBeTruthy();
    expect(screen.getByText("Outlets inside Sunrise Foods.")).toBeTruthy();
  });

  it("going Back and editing the name updates the saved franchise", async () => {
    await reachOutletsStep();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByText("What's your main brand name?")).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("Main brand name"), {
      target: { value: "Sunrise Kitchen" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(franchiseFns.updateFranchise).toHaveBeenCalledWith({
      data: { franchiseId: "fr-1", name: "Sunrise Kitchen", city: "Bhopal" },
    });
    expect(await screen.findByText("Add your first outlet to Sunrise Kitchen")).toBeTruthy();
    expect(screen.getByText("Sunrise Kitchen is ready — now add your outlets.")).toBeTruthy();
  });

  it("outlet page name with a space names the problem and suggests the fix", async () => {
    await reachOutletsStep();
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.change(await screen.findByLabelText("Page name"), {
      target: { value: "shivaji nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create (my first|this) outlet/ }));
    expect(
      await screen.findByText(`Usernames can't contain spaces — try "shivajinagar".`),
    ).toBeTruthy();
    expect(franchiseFns.createFranchiseOutlet).not.toHaveBeenCalled();
  });

  it("outlet page name with a hyphen names the problem and suggests the fix", async () => {
    await reachOutletsStep();
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.change(await screen.findByLabelText("Page name"), {
      target: { value: "shivaji-nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create (my first|this) outlet/ }));
    expect(
      await screen.findByText(
        `Usernames can only use lowercase letters, numbers and _ — remove "-" from "shivaji-nagar" and try "shivajinagar".`,
      ),
    ).toBeTruthy();
    expect(franchiseFns.createFranchiseOutlet).not.toHaveBeenCalled();
  });

  it("typing the outlet name suggests its page name", async () => {
    await reachOutletsStep();
    expect(screen.getByRole("button", { name: /Create (my first|this) outlet/ })).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    expect((screen.getByLabelText("Page name") as HTMLInputElement).value).toBe("shivaji_nagar");
    expect(screen.getByText(/izzytag.shop\/shivaji_nagar/)).toBeTruthy();
  });

  it("creating an outlet adds it to the list with its page name", async () => {
    await reachOutletsStep();
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create (my first|this) outlet/ }));
    expect(await screen.findByText("Shivaji Nagar")).toBeTruthy();
    expect(screen.getByText(/New · @shivaji_nagar/)).toBeTruthy();
    expect(franchiseFns.createFranchiseOutlet).toHaveBeenCalledWith({
      data: {
        franchiseId: "fr-1",
        username: "shivaji_nagar",
        name: "Shivaji Nagar",
        area: "",
        landmark: "",
      },
    });
    expect(screen.getByText(/Your bill so far: 1 outlet × ₹99 = ₹99\/month/)).toBeTruthy();
  });

  it("a taken page name shows the suggested alternative instead of a bare error", async () => {
    await reachOutletsStep();
    franchiseFns.createFranchiseOutlet.mockResolvedValueOnce({
      ok: false as const,
      error: `@shivaji_nagar is already taken — try @shivaji_nagar1.`,
    });
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create (my first|this) outlet/ }));
    expect(
      await screen.findByText(`@shivaji_nagar is already taken — try @shivaji_nagar1.`),
    ).toBeTruthy();
    expect(screen.queryByText("Shivaji Nagar")).toBeNull();
  });

  it("a taken page name error clears as soon as the page name changes", async () => {
    await reachOutletsStep();
    franchiseFns.createFranchiseOutlet.mockResolvedValueOnce({
      ok: false as const,
      error: `@shivaji_nagar is already taken — try @shivaji_nagar1.`,
    });
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create (my first|this) outlet/ }));
    expect(
      await screen.findByText(`@shivaji_nagar is already taken — try @shivaji_nagar1.`),
    ).toBeTruthy();
    // The old error must not sit under the form while the owner
    // fixes the handle — the new handle is re-checked on the
    // next submit, not before.
    fireEvent.change(await screen.findByLabelText("Page name"), {
      target: { value: "shivaji_nagar1" },
    });
    expect(screen.queryByText(`@shivaji_nagar is already taken — try @shivaji_nagar1.`)).toBeNull();
  });

  it("a taken page name error clears as soon as the outlet name changes", async () => {
    await reachOutletsStep();
    franchiseFns.createFranchiseOutlet.mockResolvedValueOnce({
      ok: false as const,
      error: `@shivaji_nagar is already taken — try @shivaji_nagar1.`,
    });
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create (my first|this) outlet/ }));
    expect(
      await screen.findByText(`@shivaji_nagar is already taken — try @shivaji_nagar1.`),
    ).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("Outlet name"), {
      target: { value: "Shivaji Nagar West" },
    });
    expect(screen.queryByText(`@shivaji_nagar is already taken — try @shivaji_nagar1.`)).toBeNull();
  });

  it("each outlet's menu starts with every master dish, in master order", async () => {
    await reachOutletMenusStep();
    expect(franchiseFns.franchiseOutletMenuState).toHaveBeenCalledWith({
      data: { franchiseId: "fr-1", outletUserId: "out-1" },
    });
    const section = screen.getByTestId("outlet-menu-shivaji_nagar");
    expect(within(section).getByText("Veg Biryani · ₹229")).toBeTruthy();
    expect(within(section).getByText("Paneer Tikka · ₹199")).toBeTruthy();
    // First dish can't move up, last dish can't move down.
    expect(within(section).getByRole("button", { name: "Move Veg Biryani up" })).toBeDisabled();
    expect(within(section).getByRole("button", { name: "Move Paneer Tikka down" })).toBeDisabled();
    expect(screen.queryByText(/Not served at/)).toBeNull();
  });

  it("removing a dish hides it from that outlet only, and it can be added back", async () => {
    await reachOutletMenusStep();
    const section = screen.getByTestId("outlet-menu-shivaji_nagar");
    fireEvent.click(within(section).getAllByRole("button", { name: "Remove" })[1]);
    await waitFor(() =>
      expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenCalledWith({
        data: {
          franchiseId: "fr-1",
          outletUserId: "out-1",
          items: [
            { dishId: "dish-1", hidden: false },
            { dishId: "dish-2", hidden: true },
          ],
        },
      }),
    );
    expect(screen.getByText("Not served at Shivaji Nagar:")).toBeTruthy();
    expect(within(section).getByRole("button", { name: "Add back" })).toBeTruthy();
    expect(within(section).queryByRole("button", { name: "Move Paneer Tikka up" })).toBeNull();
    // The master menu still has the dish — adding it back restores it.
    fireEvent.click(within(section).getByRole("button", { name: "Add back" }));
    await waitFor(() =>
      expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenLastCalledWith({
        data: {
          franchiseId: "fr-1",
          outletUserId: "out-1",
          items: [
            { dishId: "dish-1", hidden: false },
            { dishId: "dish-2", hidden: false },
          ],
        },
      }),
    );
    expect(screen.queryByText(/Not served at/)).toBeNull();
  });

  it("moving a dish up reorders that outlet's menu and saves the new order", async () => {
    await reachOutletMenusStep();
    const section = screen.getByTestId("outlet-menu-shivaji_nagar");
    fireEvent.click(within(section).getByRole("button", { name: "Move Paneer Tikka up" }));
    await waitFor(() =>
      expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenCalledWith({
        data: {
          franchiseId: "fr-1",
          outletUserId: "out-1",
          items: [
            { dishId: "dish-2", hidden: false },
            { dishId: "dish-1", hidden: false },
          ],
        },
      }),
    );
    // Paneer Tikka is first now: it can't move up any further.
    expect(within(section).getByRole("button", { name: "Move Paneer Tikka up" })).toBeDisabled();
    expect(within(section).getByRole("button", { name: "Move Veg Biryani up" })).toBeEnabled();
  });

  it("a saved per-outlet menu loads back in the owner's order, removed dishes included", async () => {
    // The outlet was arranged in an earlier visit: Paneer Tikka
    // first and hidden, Veg Biryani second and visible.
    franchiseFns.franchiseOutletMenuState.mockResolvedValue({
      available: true as const,
      items: [
        { dishId: "dish-2", position: 0, hidden: true },
        { dishId: "dish-1", position: 1, hidden: false },
      ],
    });
    await reachOutletMenusStep();
    const section = screen.getByTestId("outlet-menu-shivaji_nagar");
    expect(screen.getByText("Not served at Shivaji Nagar:")).toBeTruthy();
    expect(within(section).getByText("Paneer Tikka · ₹199")).toBeTruthy();
    expect(within(section).queryByRole("button", { name: "Move Paneer Tikka up" })).toBeNull();
  });

  it("outlet menus save again on Continue, then the menu link step opens", async () => {
    await reachOutletMenusStep();
    fireEvent.click(screen.getByRole("button", { name: "Continue to menu link" }));
    await waitFor(() =>
      expect(franchiseFns.setFranchiseOutletMenu).toHaveBeenCalledWith({
        data: {
          franchiseId: "fr-1",
          outletUserId: "out-1",
          items: [
            { dishId: "dish-1", hidden: false },
            { dishId: "dish-2", hidden: false },
          ],
        },
      }),
    );
    expect(await screen.findByText("Create your menu link")).toBeTruthy();
    expect(screen.getByText(/Step 7 of 8 — Menu link/)).toBeTruthy();
  });
});
