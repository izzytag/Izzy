import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider, type RouteComponent } from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DesignHub } from "@/design/Hub";
import { OnboardingDesign } from "@/design/Onboarding";
import { DashboardsDesign } from "@/design/Dashboards";
import { CustomerDesign } from "@/design/Customer";

async function renderPage(path: string, component: RouteComponent) {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const pageRoute = createRoute({ getParentRoute: () => rootRoute, path, component });
  const stubs = ["/", "/design", "/design/onboarding", "/design/dashboard", "/design/customer"]
    .filter(p => p !== path)
    .map(p => createRoute({ getParentRoute: () => rootRoute, path: p, component: () => null }));
  const router = createRouter({ routeTree: rootRoute.addChildren([pageRoute, ...stubs]), history: createMemoryHistory({ initialEntries: [path] }) });
  await router.load();
  return render(<RouterProvider router={router} />);
}

describe("full-product design preview", () => {
  it("hub explains the three product paths", async () => {
    await renderPage("/design", DesignHub);
    expect(screen.getByText("How Izzy should really look and work.")).toBeInTheDocument();
    expect(screen.getByText("Multiple restaurants")).toBeInTheDocument();
    expect(screen.getByText(/Demo data only/)).toBeInTheDocument();
  });

  it("onboarding requires explicit Menu/Shop and Single/Multiple choices", async () => {
    await renderPage("/design/onboarding", OnboardingDesign);
    fireEvent.click(screen.getByRole("button", { name: /Create free account/ }));
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose Menu or Shop");
    fireEvent.click(screen.getByRole("button", { name: /Menu.*visual online menu/ }));
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose Single Restaurant or Multiple Restaurants");
  });

  it("franchise dashboard shows create outlet, master menu and outlet profiles", async () => {
    await renderPage("/design/dashboard", DashboardsDesign);
    expect(screen.getByRole("button", { name: /Create a new outlet/ })).toBeInTheDocument();
    expect(screen.getByText("Master menu")).toBeInTheDocument();
    expect(screen.getByText("Your outlets")).toBeInTheDocument();
    expect(screen.getByText(/5 outlets × ₹99 = ₹495\/month/)).toBeInTheDocument();
  });

  it("customer menu defaults spice to Medium and saves without prices in order", async () => {
    await renderPage("/design/customer", CustomerDesign);
    fireEvent.click(screen.getByRole("button", { name: /Paneer Tikka/ }));
    expect(screen.getByRole("button", { name: "Medium" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Add to saved order" }));
    fireEvent.click(screen.getAllByRole("button", { name: /View saved order/ })[1]);
    expect(screen.getByText("Your saved order")).toBeInTheDocument();
    expect(screen.getAllByText(/tax differs per dish/).length).toBeGreaterThan(0);
  });
});
