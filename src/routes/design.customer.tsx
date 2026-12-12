import { createFileRoute } from "@tanstack/react-router";
import { CustomerDesign } from "@/design/Customer";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/design/customer")({
  head: () => seoHead({ title: "Customer page design preview | izzy", description: "Interactive Izzy customer pages: shop cart, restaurant saved order and franchise outlet menu.", path: "/design/customer", robots: "noindex" }),
  component: CustomerDesign,
});
