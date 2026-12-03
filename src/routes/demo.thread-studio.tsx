import { createFileRoute } from "@tanstack/react-router";
import { DemoShopPage } from "@/routes/demo";
import { DEMO_THREAD_STUDIO } from "@/lib/demo-shops";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/demo/thread-studio")({
  head: () => ({
    ...seoHead({
      title: "Thread Studio — Demo shop — izzy",
      description: "Try Thread Studio, an example Izzy fashion shop: browse the catalogue, open a product, and see how ordering on WhatsApp works.",
      path: "/demo/thread-studio",
      // An example shop is not a real business — keep it out of search results.
      robots: "noindex",
    }),
  }),
  component: ThreadStudioDemoPage,
});

export function ThreadStudioDemoPage() {
  return <DemoShopPage shop={DEMO_THREAD_STUDIO} />;
}
