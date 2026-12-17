import { Suspense } from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { accountState } = vi.hoisted(() => {
  const accountState: { current: unknown } = { current: null };
  return { accountState };
});

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/lib/account", () => ({
  accountQuery: { queryKey: ["account"], queryFn: async () => accountState.current },
  linksQuery: (uid: string) => ({ queryKey: ["links", uid], queryFn: async () => [] }),
}));
vi.mock("@/components/BusinessDetails", () => ({
  BusinessDetails: () => <div>Business details</div>,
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
  };
});

import { HomePage } from "@/routes/_authenticated/dashboard.index";

function setProfile(overrides: Record<string, unknown> = {}) {
  accountState.current = {
    user: { id: "user-1" },
    isPro: false,
    sub: null,
    profile: {
      id: "user-1",
      display_name: "Test Business",
      bio: null,
      category: null,
      whatsapp: null,
      avatar_url: null,
      username: "testbusiness",
      shop_type: null,
      ...overrides,
    },
  };
}

function renderHome() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <Suspense fallback={null}>
        <HomePage />
      </Suspense>
    </QueryClientProvider>,
  );
}

describe("Dashboard Home shows only the chosen type (2026-12-03)", () => {
  beforeEach(() => setProfile());

  it("menu profile sees the menu card only", async () => {
    setProfile({ shop_type: "menu" });
    renderHome();
    expect((await screen.findAllByText("Add")).length).toBeGreaterThan(0);
    expect(screen.queryByText("This is the page type you chose.")).toBeNull();
  });

  it("shop profile sees the shop card only", async () => {
    setProfile({ shop_type: "shop" });
    renderHome();
    expect((await screen.findAllByText("Add")).length).toBeGreaterThan(0);
    expect(screen.queryByText("This is the page type you chose.")).toBeNull();
  });

  it("legacy profile (no shop_type) sees the shop card only", async () => {
    setProfile({ shop_type: null });
    renderHome();
    expect((await screen.findAllByText("Add")).length).toBeGreaterThan(0);
    expect(screen.queryByText("This is the page type you chose.")).toBeNull();
  });
});
