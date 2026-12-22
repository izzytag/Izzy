import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  type RouteComponent,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// Pin the pricing region so the render stays offline (same as the
// other homepage tests).
vi.mock("@/lib/useRegion", () => ({ useRegion: () => "ROW" as const }));

// Controllable session: each test sets whether a seller is signed in.
// Mock the hook directly — useSession dynamically imports the Supabase
// client, which bypasses a client mock under full-suite load and flips
// signed-in back off mid-assertion.
const authState = vi.hoisted(() => ({ session: null as null | { user: { id: string } } }));
vi.mock("@/lib/useSession", () => ({
  useSession: () => authState.session != null,
  hasStoredSession: () => authState.session != null,
}));

import { Landing } from "@/routes/index";

// Landing links to /auth and /dashboard, so render under a minimal
// test tree with stubs for both (same pattern as slim-homepage).
async function renderLanding() {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const pageRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: Landing as RouteComponent });
  const authRoute = createRoute({ getParentRoute: () => rootRoute, path: "/auth", component: () => null });
  const dashboardRoute = createRoute({ getParentRoute: () => rootRoute, path: "/dashboard", component: () => null });
  const testTree = rootRoute.addChildren([pageRoute, authRoute, dashboardRoute]);
  const router = createRouter({ routeTree: testTree, history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load();
  return render(<RouterProvider router={router} />);
}

describe("Go to my dashboard header", () => {
  it("signed-out visitor sees Log in and Create your free menu, no Go to my dashboard", async () => {
    authState.session = null; window.localStorage.clear();
    await renderLanding();
    expect(await screen.findByText("Log in")).toBeInTheDocument();
    expect(screen.getAllByText("Create your free menu").length).toBeGreaterThan(0);
    expect(screen.queryByText("Go to my dashboard")).not.toBeInTheDocument();
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });

  it("signed-in seller sees Go to my dashboard in header and hero, no Log in", async () => {
    authState.session = { user: { id: "seller-1" } }; window.localStorage.setItem("sb-test-auth-token", "{}");
    await renderLanding();
    await waitFor(() => {
      expect(screen.getByText("Dashboard")).toBeInTheDocument();
      expect(screen.getByText("Go to my dashboard")).toBeInTheDocument();
    }, { timeout: 5000 });
    const buttons = [screen.getByText("Dashboard"), screen.getByText("Go to my dashboard")];
    // Compact header button + hero primary CTA.
    expect(screen.getByLabelText("Go to my dashboard")).toHaveAttribute("href", "/dashboard");
    expect(screen.queryByText("Log in")).not.toBeInTheDocument();
    for (const b of buttons) {
      expect(b.closest("a")).toHaveAttribute("href", "/dashboard");
    }
  });
});
