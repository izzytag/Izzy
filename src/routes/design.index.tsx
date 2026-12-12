import { createFileRoute } from "@tanstack/react-router";
import { DesignHub } from "@/design/Hub";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/design/")({
  head: () => seoHead({ title: "Full-product design preview | izzy", description: "Interactive design preview of the complete Izzy product: onboarding, dashboards and customer pages with demo data.", path: "/design", robots: "noindex" }),
  component: DesignHub,
});
