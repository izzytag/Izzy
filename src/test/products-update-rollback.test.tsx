import { Suspense } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { toastMock, updateResult } = vi.hoisted(() => ({
  toastMock: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
  updateResult: { current: { error: null as { message: string } | null } },
}));

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: vi.fn(() => ({ eq: vi.fn(async () => updateResult.current) })),
    }),
    storage: { from: () => ({ upload: vi.fn(), createSignedUrl: vi.fn() }) },
    auth: { signOut: vi.fn() },
  },
}));
vi.mock("@/lib/account", () => ({
  accountQuery: {
    queryKey: ["account"],
    queryFn: async () => ({
      user: { id: "owner-1", email: "owner@example.com" },
      isPro: true,
      profile: {
        username: "cake_shop",
        display_name: "Cake Shop",
        shop_type: "shop",
        avatar_url: null,
        whatsapp: "919999999999",
        suspended: false,
      },
    }),
  },
  linksQuery: (uid: string) => ({
    queryKey: ["links", uid],
    queryFn: async () => [
      {
        id: "prod-1",
        user_id: "owner-1",
        kind: "product",
        title: "Chocolate cake",
        url: "",
        position: 0,
        enabled: false,
        price: "₹499",
        description: "",
        image_urls: [],
        category: null,
        option_label: null,
        options: null,
        option_prices: null,
      },
    ],
  }),
}));
vi.mock("@/lib/useRegion", () => ({ useRegion: () => "IN" as const }));
vi.mock("@/lib/franchise.functions", () => ({
  franchiseDashboard: vi.fn(async () => ({ available: true as const, franchise: null })),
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

import { ProductsPage } from "@/routes/_authenticated/dashboard.products";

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

describe("Products tab — failed save rolls back (bug 2026-12-13 19:10)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateResult.current = { error: { message: "Network failed" } };
  });

  it("toggling a draft Live with a failing save returns it to Hidden, with an error and no success toast", async () => {
    renderPage();
    const toggle = await screen.findByRole("switch", { name: "Show product" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith("Network failed"));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Show product" })).not.toBeChecked());
    expect(screen.getByText("Hidden")).toBeInTheDocument();
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("'Switch on your first item' does not toast 'now live' when the save fails", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Switch on your first product" }));
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith("Network failed"));
    expect(toastMock.success).not.toHaveBeenCalledWith(
      expect.stringContaining("is now live"),
    );
    await waitFor(() => expect(screen.getByRole("switch", { name: "Show product" })).not.toBeChecked());
  });

  it("'Switch on your first item' toasts 'now live' only after a successful save", async () => {
    updateResult.current = { error: null };
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Switch on your first product" }));
    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith(
        '"Chocolate cake" is now live on your shop',
      ),
    );
    expect(screen.getByRole("switch", { name: "Show product" })).toBeChecked();
  });
});
