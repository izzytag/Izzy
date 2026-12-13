import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateMock, eqMock } = vi.hoisted(() => {
  const eqMock = vi.fn(async (): Promise<{ error: { message: string; code?: string } | null }> => ({ error: null }));
  const updateMock = vi.fn(() => ({ eq: eqMock }));
  return { updateMock, eqMock };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ update: updateMock }),
    storage: { from: () => ({ upload: vi.fn(), createSignedUrl: vi.fn() }) },
  },
}));

import { toast } from "sonner";
import { isMissingOrdersColumnError, ordersEnabled, withoutOrdersField } from "@/lib/whatsapp-orders";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";
import { BusinessDetails } from "@/components/BusinessDetails";

describe("ordersEnabled", () => {
  it("treats a missing column (pre-0013) as ON — today's behaviour", () => {
    expect(ordersEnabled(undefined)).toBe(true);
    expect(ordersEnabled(null)).toBe(true);
    expect(ordersEnabled({})).toBe(true);
    expect(ordersEnabled({ whatsapp_orders_enabled: null })).toBe(true);
  });

  it("respects an explicit on/off", () => {
    expect(ordersEnabled({ whatsapp_orders_enabled: true })).toBe(true);
    expect(ordersEnabled({ whatsapp_orders_enabled: false })).toBe(false);
  });
});

describe("isMissingOrdersColumnError", () => {
  it("recognises PostgREST missing-column errors for the switch column", () => {
    expect(
      isMissingOrdersColumnError({
        message: "Could not find the 'whatsapp_orders_enabled' column of 'profiles' in the schema cache",
        code: "PGRST204",
      }),
    ).toBe(true);
    expect(isMissingOrdersColumnError({ message: 'column profiles.whatsapp_orders_enabled does not exist', code: "42703" })).toBe(true);
  });

  it("ignores unrelated errors", () => {
    expect(isMissingOrdersColumnError({ message: "permission denied for table profiles", code: "42501" })).toBe(false);
    expect(isMissingOrdersColumnError({ message: "Could not find the 'options' column", code: "PGRST204" })).toBe(false);
    expect(isMissingOrdersColumnError(null)).toBe(false);
    expect(isMissingOrdersColumnError(undefined)).toBe(false);
  });

  it("withoutOrdersField strips only the switch field", () => {
    expect(withoutOrdersField({ whatsapp_orders_enabled: false, display_name: "Cake Factory" })).toEqual({
      display_name: "Cake Factory",
    });
  });
});

const SHOP: PublicData = {
  display_name: "Cake Factory",
  username: "cakefactory",
  bio: "Fresh cakes daily",
  category: "Bakery",
  avatar_url: null,
  socials: {},
  whatsapp: "919999999999",
  upi_id: null,
  links: [
    { id: "1", title: "Chocolate cake", url: "", kind: "product", price: "₹499", image_urls: [] },
    { id: "2", title: "Sourdough loaf", url: "", kind: "product", price: "₹199", image_urls: [] },
  ],
};

describe("PublicProfile WhatsApp orders switch", () => {
  it("OFF: shop stays visible but ordering is paused — no cart, no order buttons", () => {
    render(<PublicProfile data={{ ...SHOP, whatsapp_orders_enabled: false }} theme="light" showBranding={false} />);
    // Shop fully visible: name, products, prices.
    expect(screen.getByRole("heading", { name: "Cake Factory" })).toBeTruthy();
    expect(screen.getByText("Chocolate cake")).toBeTruthy();
    expect(screen.getByText("₹499")).toBeTruthy();
    // No cart anywhere.
    expect(screen.queryByRole("button", { name: /View cart/ })).toBeNull();
    // Product view: paused note instead of order actions.
    fireEvent.click(screen.getByRole("button", { name: "View Chocolate cake" }));
    expect(screen.getByText("Orders are paused right now.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Order on WhatsApp/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Add to cart/ })).toBeNull();
    expect(screen.queryByText(/hasn't added WhatsApp ordering yet/)).toBeNull();
  });

  it("ON (field absent, pre-0013): exactly today's behaviour", () => {
    render(<PublicProfile data={SHOP} theme="light" showBranding={false} />);
    expect(screen.getByRole("button", { name: "View cart" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View Chocolate cake" }));
    expect(screen.getByRole("button", { name: /Order on WhatsApp/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Add to cart/ })).toBeTruthy();
    expect(screen.queryByText("Orders are paused right now.")).toBeNull();
  });

  it("ON (explicit true): exactly today's behaviour", () => {
    render(<PublicProfile data={{ ...SHOP, whatsapp_orders_enabled: true }} theme="light" showBranding={false} />);
    expect(screen.getByRole("button", { name: "View cart" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View Sourdough loaf" }));
    expect(screen.getByRole("button", { name: /Order on WhatsApp/ })).toBeTruthy();
    expect(screen.queryByText("Orders are paused right now.")).toBeNull();
  });

  it("OFF with no WhatsApp number keeps the existing no-WhatsApp note", () => {
    render(<PublicProfile data={{ ...SHOP, whatsapp: null, whatsapp_orders_enabled: false }} theme="light" showBranding={false} />);
    fireEvent.click(screen.getByRole("button", { name: "View Chocolate cake" }));
    expect(screen.getByText(/hasn't added WhatsApp ordering yet/)).toBeTruthy();
    expect(screen.queryByText("Orders are paused right now.")).toBeNull();
  });

  it("demo shops are unaffected by the switch", () => {
    render(<PublicProfile data={{ ...SHOP, whatsapp: null, whatsapp_orders_enabled: false }} theme="light" showBranding={false} demoMode />);
    expect(screen.getByRole("button", { name: "View cart" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View Chocolate cake" }));
    expect(screen.getByRole("link", { name: "Create your own shop" })).toBeTruthy();
    expect(screen.queryByText("Orders are paused right now.")).toBeNull();
  });

  it("OFF: the WhatsApp social icon is hidden, other socials stay", () => {
    render(<PublicProfile data={{ ...SHOP, socials: { whatsapp: "919999999999", instagram: "cakefactory" }, whatsapp_orders_enabled: false }} theme="light" showBranding={false} />);
    expect(screen.queryByRole("link", { name: "whatsapp" })).toBeNull();
    expect(screen.getByRole("link", { name: "instagram" })).toBeTruthy();
  });

  it("ON: the WhatsApp social icon shows alongside other socials", () => {
    render(<PublicProfile data={{ ...SHOP, socials: { whatsapp: "919999999999", instagram: "cakefactory" } }} theme="light" showBranding={false} />);
    expect(screen.getByRole("link", { name: "whatsapp" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "instagram" })).toBeTruthy();
  });

  it("an already-open order form closes when orders are paused", () => {
    const { rerender } = render(<PublicProfile data={SHOP} theme="light" showBranding={false} />);
    fireEvent.click(screen.getByRole("button", { name: "View Chocolate cake" }));
    fireEvent.click(screen.getByRole("button", { name: /Order on WhatsApp/ }));
    expect(screen.getByText("Send order on WhatsApp")).toBeTruthy();
    rerender(<PublicProfile data={{ ...SHOP, whatsapp_orders_enabled: false }} theme="light" showBranding={false} />);
    expect(screen.queryByText("Send order on WhatsApp")).toBeNull();
    expect(screen.getByText("Orders are paused right now.")).toBeTruthy();
  });
});

const PROFILE = {
  display_name: "Cake Factory",
  bio: null,
  category: null,
  whatsapp: "919999999999",
  avatar_url: null,
  username: "cakefactory",
};

function renderDetails(profile: typeof PROFILE & { whatsapp_orders_enabled?: boolean | null }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <BusinessDetails profile={profile} userId="user-1" />
    </QueryClientProvider>,
  );
}

describe("BusinessDetails Accept WhatsApp orders switch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    eqMock.mockResolvedValue({ error: null });
  });

  it("renders the switch with its label and helper text, ON when the column is missing", () => {
    renderDetails(PROFILE);
    expect(screen.getByText("Accept WhatsApp orders")).toBeTruthy();
    expect(screen.getByText("When off, buyers can see your shop but cannot order.")).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Accept WhatsApp orders" }).getAttribute("aria-checked")).toBe("true");
  });

  it("starts OFF when the seller saved it off", () => {
    renderDetails({ ...PROFILE, whatsapp_orders_enabled: false });
    expect(screen.getByRole("switch", { name: "Accept WhatsApp orders" }).getAttribute("aria-checked")).toBe("false");
  });

  it("saves immediately on flip and keeps the new state", async () => {
    renderDetails(PROFILE);
    const toggle = screen.getByRole("switch", { name: "Accept WhatsApp orders" });
    fireEvent.click(toggle);
    await vi.waitFor(() => expect(updateMock).toHaveBeenCalledWith({ whatsapp_orders_enabled: false }));
    expect(eqMock).toHaveBeenCalledWith("id", "user-1");
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("reverts with an honest toast when migration 0013 is not applied yet", async () => {
    eqMock.mockResolvedValue({
      error: {
        message: "Could not find the 'whatsapp_orders_enabled' column of 'profiles' in the schema cache",
        code: "PGRST204",
      },
    });
    renderDetails(PROFILE);
    const toggle = screen.getByRole("switch", { name: "Accept WhatsApp orders" });
    fireEvent.click(toggle);
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "The orders on/off switch needs a database update before it can save — ask for migration 0013 to be applied.",
      ),
    );
    expect(toggle.getAttribute("aria-checked")).toBe("true");
  });

  it("reverts with the error message on any other save failure", async () => {
    eqMock.mockResolvedValue({ error: { message: "network unavailable" } });
    renderDetails({ ...PROFILE, whatsapp_orders_enabled: false });
    const toggle = screen.getByRole("switch", { name: "Accept WhatsApp orders" });
    fireEvent.click(toggle);
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("network unavailable"));
    expect(toggle.getAttribute("aria-checked")).toBe("false");
  });
});

describe("BusinessDetails WhatsApp number trunk 0", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    eqMock.mockResolvedValue({ error: null });
  });

  it.each(["098765 43210", "+91 098765 43210"])(
    "saves %s as 919876543210 so customer links work",
    async (typed) => {
      renderDetails(PROFILE);
      fireEvent.change(screen.getByLabelText("WhatsApp number for orders"), {
        target: { value: typed },
      });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      await vi.waitFor(() =>
        expect(updateMock).toHaveBeenCalledWith(
          expect.objectContaining({ whatsapp: "919876543210" }),
        ),
      );
    },
  );
});
