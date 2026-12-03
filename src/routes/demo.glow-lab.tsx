import { createFileRoute } from "@tanstack/react-router";
import { DemoShopPage } from "@/routes/demo";
import { DEMO_GLOW_LAB } from "@/lib/demo-shops";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/demo/glow-lab")({
  head: () => ({
    ...seoHead({
      title: "Glow Lab — Demo shop — izzy",
      description: "Try Glow Lab, an example Izzy beauty shop: browse the catalogue, open a product, and see how ordering on WhatsApp works.",
      path: "/demo/glow-lab",
      // An example shop is not a real business — keep it out of search results.
      robots: "noindex",
    }),
  }),
  component: GlowLabDemoPage,
});

export function GlowLabDemoPage() {
  return <DemoShopPage shop={DEMO_GLOW_LAB} />;
}
