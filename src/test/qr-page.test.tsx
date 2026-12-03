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
    // Mimic the real qrcode canvas renderer: it pins inline
    // style.width/height to the bitmap size (560px), which the page
    // must clear so CSS can size the canvas responsively.
    toCanvas: vi.fn(async (canvas: HTMLCanvasElement) => {
      canvas.style.width = "560px";
      canvas.style.height = "560px";
    }),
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

  it("mobile overflow: qrcode's inline 560px canvas style is cleared so CSS sizes it", async () => {
    renderQr();
    const canvas = await screen.findByRole("img", { name: /QR code linking to/ });
    // The mock sets style.width/height to 560px like the real renderer;
    // the page must clear it, otherwise the canvas overflows phones.
    await vi.waitFor(() => expect((canvas as HTMLElement).style.width).toBe(""));
    expect((canvas as HTMLElement).style.height).toBe("");
    expect(canvas.className).toContain("max-w-full");
    expect(canvas.className).toContain("aspect-square");
  });

  it("mobile overflow: grid action buttons can shrink (min-w-0) inside their columns", async () => {
    renderQr();
    await screen.findByText("Take your shop offline.");
    for (const name of [/Download PNG/, /Print/, /Copy link/, /Share/]) {
      expect(screen.getByRole("button", { name }).className).toContain("min-w-0");
    }
    expect(screen.getByRole("link", { name: /WhatsApp/ }).className).toContain("min-w-0");
    expect(screen.getByRole("link", { name: /Open shop/ }).className).toContain("min-w-0");
  });

  it("mobile overflow: long business names wrap instead of overflowing", async () => {
    setProfile({ display_name: "AVeryLongUnbrokenBusinessNameThatWouldOverflow" });
    renderQr();
    const name = await screen.findByText("AVeryLongUnbrokenBusinessNameThatWouldOverflow");
    expect(name.className).toContain("break-words");
  });
});
