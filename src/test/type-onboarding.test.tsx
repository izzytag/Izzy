import { Suspense } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateMock, eqMock, accountState, availabilityMock } = vi.hoisted(() => {
  const eqMock = vi.fn(async (): Promise<{ error: { message: string; code?: string } | null }> => ({
    error: null,
  }));
  const updateMock = vi.fn((_patch: Record<string, unknown>) => ({ eq: eqMock }));
  const accountState: { current: unknown } = { current: null };
  const availabilityMock = vi.fn(
    async (_username: string): Promise<{ data: { id: string } | null }> => ({ data: null }),
  );
  return { updateMock, eqMock, accountState, availabilityMock };
});

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: updateMock,
      // Username availability check: no existing profile → available.
      select: () => ({
        eq: (_col: string, username: string) => ({
          maybeSingle: () => availabilityMock(username),
        }),
      }),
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
import { businessCategoriesFor } from "@/lib/categories";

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

async function fillBusiness(name: string) {
  fireEvent.change(await screen.findByLabelText("Business name"), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

describe("Type-based onboarding flow", () => {
  beforeEach(() => {
    updateMock.mockClear();
    availabilityMock.mockClear();
    availabilityMock.mockResolvedValue({ data: null });
    eqMock.mockResolvedValue({ error: null });
    setProfile();
  });

  it("type cards show shop and menu layout previews", async () => {
    renderOnboarding();
    expect(await screen.findByTestId("shop-layout-preview")).toBeTruthy();
    expect(screen.getByTestId("menu-layout-preview")).toBeTruthy();
    // Card labels stay readable for screen readers and tests.
    expect(screen.getByRole("button", { name: /^Shop For sellers/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Menu For restaurants/ })).toBeTruthy();
  });

  it("menu selected: dish wording, menu categories, and NO WhatsApp step", async () => {
    renderOnboarding();
    fireEvent.click(await screen.findByRole("button", { name: /^Menu For restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    // One-restaurant choice: today's exact menu flow continues.
    expect(await screen.findByText("How many restaurants do you run?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Single Restaurant/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    // Business step speaks menu: wording + restaurant categories.
    expect(await screen.findByText(/top of your menu/)).toBeTruthy();
    expect(screen.getByPlaceholderText(/What do you serve\?/)).toBeTruthy();
    expect(screen.getByRole("option", { name: "Restaurant" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Fashion & Clothing" })).toBeNull();
    expect(screen.getByText(/Step 3 of 5 — Business/)).toBeTruthy();

    await fillBusiness("Spice Route");

    // Straight to the menu link step — no WhatsApp step anywhere.
    expect(await screen.findByText("Create your menu link")).toBeTruthy();
    expect(screen.queryByText(/Where should your customers contact you/)).toBeNull();
    expect(screen.queryByLabelText("WhatsApp number")).toBeNull();
    expect(screen.getByText(/Step 4 of 5 — Menu link/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm my menu link" })).toBeTruthy();
  });

  it("menu Done screen: first dish, dish categories, table QR — no WhatsApp row", async () => {
    renderOnboarding();
    fireEvent.click(await screen.findByRole("button", { name: /^Menu For restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Single Restaurant/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await fillBusiness("Spice Route");
    fireEvent.change(await screen.findByLabelText("Menu username"), {
      target: { value: "spiceroute" },
    });
    expect(await screen.findByText("Available")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirm my menu link" }));

    expect(await screen.findByText(/Add your first dish/)).toBeTruthy();
    expect(
      screen.getByText(/Group dishes under Starters, Main Course, Breads & Rice, Desserts, Drinks/),
    ).toBeTruthy();
    expect(screen.getByText("Menu link")).toBeTruthy();
    expect(screen.getByText("Table QR")).toBeTruthy();
    expect(screen.queryByText("WhatsApp for orders")).toBeNull();
    expect(screen.getByText(/Step 5 of 5 — Done/)).toBeTruthy();
  });

  it("shop selected: current onboarding unchanged, WhatsApp step included", async () => {
    renderOnboarding();
    fireEvent.click(await screen.findByRole("button", { name: /^Shop For sellers/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByText(/top of your shop/)).toBeTruthy();
    expect(screen.getByPlaceholderText(/What do you sell\?/)).toBeTruthy();
    expect(screen.getByRole("option", { name: "Fashion & Clothing" })).toBeTruthy();
    expect(screen.getByText(/Step 2 of 5 — Business/)).toBeTruthy();

    await fillBusiness("Priya's Kitchen");
    expect(await screen.findByText("Where should your customers contact you?")).toBeTruthy();
    expect(screen.getByLabelText("WhatsApp number")).toBeTruthy();
    expect(screen.getByText(/Step 3 of 5 — WhatsApp/)).toBeTruthy();
  });

  it("Shop picked explicitly = shop onboarding (WhatsApp step, shop wording)", async () => {
    renderOnboarding();
    fireEvent.click(await screen.findByRole("button", { name: /^Shop For sellers/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/top of your shop/)).toBeTruthy();
    await fillBusiness("Priya's Kitchen");
    expect(await screen.findByText("Where should your customers contact you?")).toBeTruthy();
  });

  it("resume with saved menu type goes straight to the menu link step", async () => {
    // bio "" = the business step was saved (it always writes bio).
    setProfile({ shop_type: "menu", display_name: "Spice Route", bio: "" });
    renderOnboarding();
    expect(await screen.findByText("Create your menu link")).toBeTruthy();
    expect(screen.queryByText("Menu")).toBeNull();
    expect(screen.queryByText(/Where should your customers contact you/)).toBeNull();
  });

  it("resume with saved shop type and business name goes to the WhatsApp step", async () => {
    setProfile({ shop_type: "shop", display_name: "Priya's Kitchen", bio: "" });
    renderOnboarding();
    expect(await screen.findByText("Where should your customers contact you?")).toBeTruthy();
  });

  it("fresh signup with auto-filled name still sees the Type question first", async () => {
    // The signup trigger pre-fills display_name from the email, but
    // bio stays null until the business step is saved — onboarding
    // must start at Shop/Menu, not skip to a later step.
    setProfile({ display_name: "priya" });
    renderOnboarding();
    expect(await screen.findByRole("button", { name: /^Shop For sellers/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Menu For restaurants/ })).toBeTruthy();
    expect(screen.getByText(/Step 1 of 5 — Type/)).toBeTruthy();
  });

  it("a slow 'taken' answer for an old spelling does not overwrite a free name", async () => {
    // The taken-name lookup hangs; the free-name lookup answers fast.
    let resolveTaken!: (v: { data: { id: string } | null }) => void;
    availabilityMock.mockImplementation((username: string) =>
      username === "takenname"
        ? new Promise((resolve) => {
            resolveTaken = resolve;
          })
        : Promise.resolve({ data: null }),
    );
    setProfile({ shop_type: "menu", display_name: "Spice Route", bio: "" });
    renderOnboarding();
    const input = await screen.findByLabelText("Menu username");

    fireEvent.change(input, { target: { value: "takenname" } });
    await vi.waitFor(() => expect(availabilityMock).toHaveBeenCalledWith("takenname"));

    fireEvent.change(input, { target: { value: "freename" } });
    expect(await screen.findByText("Available")).toBeTruthy();

    // The stale "taken" answer lands last — it must be ignored.
    await act(async () => {
      resolveTaken({ data: { id: "someone-else" } });
    });
    expect(screen.getByText("Available")).toBeTruthy();
    expect(screen.queryByText(/That username is taken/)).toBeNull();
    expect(
      (screen.getByRole("button", { name: "Confirm my menu link" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
});

describe("businessCategoriesFor", () => {
  it("shop keeps today's list, menu gets restaurant types", () => {
    expect(businessCategoriesFor("shop")).toContain("Fashion & Clothing");
    expect(businessCategoriesFor("menu")).toContain("Restaurant");
    expect(businessCategoriesFor("menu")).not.toContain("Fashion & Clothing");
  });
});
