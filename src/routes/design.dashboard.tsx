import { createFileRoute } from "@tanstack/react-router";
import { DashboardsDesign } from "@/design/Dashboards";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/design/dashboard")({
  head: () => seoHead({ title: "Dashboard design preview | izzy", description: "Interactive Izzy dashboard design for shop, single restaurant and multiple restaurants.", path: "/design/dashboard", robots: "noindex" }),
  component: DashboardsDesign,
});
