import { createFileRoute } from "@tanstack/react-router";
import { OnboardingDesign } from "@/design/Onboarding";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/design/onboarding")({
  head: () => seoHead({ title: "Onboarding design preview | izzy", description: "Interactive Izzy onboarding design: Menu or Shop, Single or Multiple Restaurants, preview before publishing.", path: "/design/onboarding", robots: "noindex" }),
  component: OnboardingDesign,
});
