import { createFileRoute } from "@tanstack/react-router";
import { DemoShopPage } from "@/routes/demo";
import { seoHead } from "@/lib/seo";

// Cake Factory, the default demo shop at /demo. The parent
// /demo route is a layout that only renders an <Outlet/>, so this
// index child is what actually serves /demo.
export const Route = createFileRoute("/demo/")({
  head: () => ({
    ...seoHead({
      title: "Demo shop — izzy",
      description: "Try an example Izzy shop: browse products and prices, open an item, and see how customers order on WhatsApp from one link.",
      path: "/demo",
      // An example shop is not a real business — keep it out of search results.
      robots: "noindex",
    }),
  }),
  component: DemoShopPage,
});
