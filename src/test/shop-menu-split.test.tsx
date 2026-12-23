import { Suspense } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateMock, eqMock, accountState } = vi.hoisted(() => {
  const eqMock = vi.fn(async (): Promise<{ error: { message: string; code?: string } | null }> => ({
    error: null,
  }));
  const updateMock = vi.fn((_patch: Record<string, unknown>) => ({ eq: eqMock }));
  const accountState: { current: unknown } = { current: null };
  return { updateMock, eqMock, accountState };
});

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ update: updateMock }),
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

import { toast } from "sonner";
import type { CartEntry } from "@/lib/cart";
import { CartSheet } from "@/components/WhatsAppCart";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";
import { BusinessDetails } from "@/components/BusinessDetails";
import { OnboardingPage } from "@/routes/_authenticated/onboarding";

const ENTRIES: CartEntry[] = [
  { key: "1|", id: "1", title: "Butter Chicken", price: "₹349", quantity: 2 },
  { key: "2|", id: "2", title: "Garlic Naan", price: "₹79", quantity: 1 },
];

function renderSheet(overrides: Partial<Parameters<typeof CartSheet>[0]> = {}) {
  return render(
    <CartSheet
      open
      onClose={vi.fn()}
      entries={ENTRIES}
      onQuantity={vi.fn()}
      onRemove={vi.fn()}
      whatsapp="919999999999"
      shopName="Spice Route"
      pageUrl="https://izzytag.shop/spiceroute"
      {...overrides}
    />,
  );
}

describe("CartSheet in menu mode (saved order)", () => {
  it("shows items and quantities only — no prices, no total, no WhatsApp checkout", () => {
    const { container } = renderSheet({ menuMode: true });
    expect(screen.getByText("Your order")).toBeTruthy();
    expect(screen.getByText("Butter Chicken")).toBeTruthy();
    expect(screen.getByText("Garlic Naan")).toBeTruthy();
    // No per-item price, no line total, no grand total anywhere.
    expect(screen.queryByText(/₹349/)).toBeNull();
    expect(screen.queryByText(/₹79/)).toBeNull();
    expect(screen.queryByText("Total")).toBeNull();
    expect(screen.queryByText(/Order on WhatsApp/)).toBeNull();
    expect(container.querySelectorAll('a[href*="wa.me"]')).toHaveLength(0);
    expect(screen.getByText(/Show it at the counter/)).toBeTruthy();
  });

  it("demo menu shows the menu signup CTA, not a WhatsApp message preview", () => {
    renderSheet({ menuMode: true, demoMode: true, whatsapp: null });
    expect(screen.getByRole("link", { name: "Create your own menu card" })).toHaveAttribute(
      "href",
      "/auth",
    );
    expect(screen.queryByText(/opens WhatsApp/)).toBeNull();
  });

  it("shop mode is unchanged: prices, total and WhatsApp checkout", () => {
    renderSheet();
    expect(screen.getByText("Your cart")).toBeTruthy();
    expect(screen.getByText("₹349 each")).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();
    expect(screen.getByText("₹777")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Order on WhatsApp/ })).toBeTruthy();
  });
});

const MENU_DATA: PublicData = {
  display_name: "Spice Route",
  username: "spiceroute",
  bio: "North Indian kitchen in Bandra.",
  avatar_url: null,
  socials: { whatsapp: "919999999999", instagram: "spiceroute" },
  whatsapp: "919999999999",
  upi_id: null,
  shop_type: "menu",
  links: [
    {
      id: "1",
      title: "Butter Chicken",
      url: "#",
      kind: "product",
      price: "₹349",
      description: "Tomato-butter gravy.",
      image_urls: [],
      category: "Main Course",
    },
    {
      id: "2",
      title: "Garlic Naan",
      url: "#",
      kind: "product",
      price: "₹79",
      description: "Garlic and coriander.",
      image_urls: [],
      category: "Breads & Rice",
    },
  ],
};

describe("PublicProfile menu mode", () => {
  it("keeps prices on items, removes every WhatsApp path, keeps Add to cart", async () => {
    const { container } = render(
      <PublicProfile data={MENU_DATA} theme="light" showBranding={false} />,
    );
    // Prices still show on the cards.
    expect(screen.getByText("₹349")).toBeTruthy();
    expect(screen.getByText("₹79")).toBeTruthy();
    // No WhatsApp social icon, no wa.me links anywhere.
    expect(screen.queryByLabelText("whatsapp")).toBeNull();
    expect(container.querySelectorAll('a[href*="wa.me"]')).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "View Butter Chicken" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("₹349")).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: /Add to cart/ })).toBeTruthy();
    expect(within(dialog).queryByText(/Order on WhatsApp/)).toBeNull();
    expect(within(dialog).queryByText(/hasn't added WhatsApp/)).toBeNull();
    expect(within(dialog).getByText("More from this menu")).toBeTruthy();
  });

  it("shop mode is unchanged: WhatsApp order button in the product view", async () => {
    render(
      <PublicProfile
        data={{ ...MENU_DATA, shop_type: "shop" }}
        theme="light"
        showBranding={false}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "View Butter Chicken" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: /Order on WhatsApp/ })).toBeTruthy();
    expect(within(dialog).getByText("More from this shop")).toBeTruthy();
  });

  it("missing shop_type (pre-migration) renders as a shop", async () => {
    const { shop_type: _drop, ...noType } = MENU_DATA;
    render(<PublicProfile data={noType} theme="light" showBranding={false} />);
    fireEvent.click(screen.getByRole("button", { name: "View Butter Chicken" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: /Order on WhatsApp/ })).toBeTruthy();
  });
});

const PROFILE = {
  display_name: "Spice Route",
  bio: null,
  category: null,
  whatsapp: "919999999999",
  whatsapp_orders_enabled: true,
  shop_type: "shop",
  avatar_url: null,
  username: "spiceroute",
};

function renderBusinessDetails() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <BusinessDetails profile={PROFILE} userId="user-1" />
    </QueryClientProvider>,
  );
}

describe("BusinessDetails has no page-type control (2026-12-03)", () => {
  beforeEach(() => {
    updateMock.mockClear();
    eqMock.mockResolvedValue({ error: null });
    vi.mocked(toast.error).mockClear();
  });

  it("renders business fields without a Page type switch", () => {
    renderBusinessDetails();
    expect(screen.getByText("Business details")).toBeTruthy();
    expect(screen.queryByText("Page type")).toBeNull();
    expect(screen.queryByRole("group", { name: "Page type" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Menu Card" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Shop" })).toBeNull();
    // Nothing writes shop_type from this form any more.
    expect(updateMock).not.toHaveBeenCalled();
  });
});

describe("Onboarding Shop/Menu question", () => {
  beforeEach(() => {
    updateMock.mockClear();
    eqMock.mockResolvedValue({ error: null });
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
      },
    };
  });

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

  it("asks Menu or Shop first (Menu first) and saves the choice on Continue", async () => {
    renderOnboarding();
    expect(await screen.findByText("Shop")).toBeTruthy();
    expect(screen.getByText("Menu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Menu For restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(updateMock).toHaveBeenCalledWith({ shop_type: "menu" });
    // Menu signup is asked one or more restaurants first.
    fireEvent.click(await screen.findByRole("button", { name: /^Single Restaurant/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("About your business")).toBeTruthy();
  });

  it("no pre-selected card and no Skip: Continue stays disabled until Menu or Shop is picked", async () => {
    renderOnboarding();
    expect(await screen.findByText("Shop")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(updateMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Shop For sellers/ }));
    expect(screen.getByRole("button", { name: "Continue" })).not.toBeDisabled();
  });

  it("pre-migration: choice cannot save, honest toast, onboarding continues", async () => {
    eqMock.mockResolvedValueOnce({
      error: {
        message: "Could not find the 'shop_type' column of 'profiles' in the schema cache",
        code: "PGRST204",
      },
    });
    renderOnboarding();
    expect(await screen.findByText("Shop")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Menu For restaurants/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Single Restaurant/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("About your business")).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("could not be saved just now"));
  });
});
