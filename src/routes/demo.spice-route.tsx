import { createFileRoute } from "@tanstack/react-router";
import { DemoShopPage } from "@/routes/demo";
import { DEMO_SPICE_ROUTE } from "@/lib/demo-shops";
import { MENU_OG_IMAGE, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/demo/spice-route")({
  head: () => ({
    ...seoHead({
      title: "Spice Route — Demo menu — izzy",
      description: "Try Spice Route, an example Izzy digital menu card: browse dishes and prices, save an order, and show it at the counter.",
      path: "/demo/spice-route",
      // Menu demo — shared links carry the menu banner.
      ogImage: MENU_OG_IMAGE,
      // An example menu is not a real business — keep it out of search results.
      robots: "noindex",
    }),
  }),
  component: SpiceRouteDemoPage,
});

export function SpiceRouteDemoPage() {
  return <DemoShopPage shop={DEMO_SPICE_ROUTE} />;
}
