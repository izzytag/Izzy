import { Suspense } from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { accountState } = vi.hoisted(() => {
  const accountState: { current: unknown } = { current: null };
  return { accountState };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/account", () => ({
  accountQuery: { queryKey: ["account"], queryFn: async () => accountState.current },
}));
vi.mock("qrcode", () => ({
  default: {
    toCanvas: vi.fn(async () => {}),
    toString: vi.fn(async () => "<svg></svg>"),
  },
}));

import { QrPage } from "@/routes/_authenticated/dashboard.qr";

function setProfile(overrides: Record<string, unknown> = {}) {
  accountState.current = {
    user: { id: "user-1" },
    isPro: false,
    sub: null,
    profile: {
      id: "user-1",
      display_name: "Spice Route",
      bio: null,
      category: null,
      whatsapp: null,
      avatar_url: null,
      username: "spiceroute",
      shop_type: "shop",
      ...overrides,
    },
  };
}

function renderQr() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <Suspense fallback={null}>
        <QrPage />
      </Suspense>
    </QueryClientProvider>,
  );
}

describe("QR page (brand design, 2026-12-03)", () => {
  beforeEach(() => setProfile());

  it("shop: renders the QR card with shop wording and actions", async () => {
    renderQr();
    expect(await screen.findByText("Take your shop offline.")).toBeTruthy();
    expect(screen.getByText("Scan to explore our shop.")).toBeTruthy();
    expect(screen.getByRole("img", { name: /QR code linking to/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Download PNG/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Print/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open shop/ })).toBeTruthy();
    expect(screen.getByText("Labelled share links")).toBeTruthy();
  });

  it("menu: renders menu wording (table QR)", async () => {
    setProfile({ shop_type: "menu" });
    renderQr();
    expect(await screen.findByText("Your menu, one scan away.")).toBeTruthy();
    expect(screen.getByText("Scan to see our menu.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open menu/ })).toBeTruthy();
    expect(screen.queryByText("Take your shop offline.")).toBeNull();
  });
});
