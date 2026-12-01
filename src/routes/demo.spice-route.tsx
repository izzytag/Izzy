import { createFileRoute } from "@tanstack/react-router";
import { DemoShopPage } from "@/routes/demo";
import { DEMO_SPICE_ROUTE } from "@/lib/demo-shops";

export const Route = createFileRoute("/demo/spice-route")({
  head: () => ({
    meta: [
      { title: "Spice Route — Demo shop — izzy" },
      {
        name: "description",
        content:
          "Try an example izzy shop: browse Spice Route's menu, open a dish, and see how ordering on WhatsApp works.",
      },
      // An example shop is not a real business — keep it out of search results.
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SpiceRouteDemoPage,
});

export function SpiceRouteDemoPage() {
  return <DemoShopPage shop={DEMO_SPICE_ROUTE} />;
}
