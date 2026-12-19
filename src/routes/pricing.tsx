import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PricingCards } from "@/components/PricingCards";
import { proPriceLine } from "@/lib/billing";
import { regionFromCountryCode, type Region } from "@/lib/geo";
import { getVisitorCountry } from "@/lib/geo.functions";
import { breadcrumbJsonLd, faqPageJsonLd, seoHead } from "@/lib/seo";
import { useRegion } from "@/lib/useRegion";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export const Route = createFileRoute("/pricing")({
  // Resolve the visitor's pricing region on the server (geo header) so
  // the server HTML carries the real Pro price — ₹99 in India, $1
  // elsewhere — instead of a neutral placeholder. Visibility only:
  // prices themselves are unchanged, and exactly one price is shown.
  loader: async () => {
    try {
      const { country } = await getVisitorCountry();
      return { initialRegion: regionFromCountryCode(country) };
    } catch {
      return { initialRegion: null };
    }
  },
  head: () => ({
    ...seoHead({
      title: "Pricing — Free Menu Card & Online Shop Plans | izzy",
      description: "Start free — upload unlimited items, customers see the first 5. Pro is ₹99/month in India or $1 elsewhere to show every item, all themes, custom colours, no branding and full analytics.",
      path: "/pricing",
      ogTitle: "izzy pricing — Free menu card, Pro ₹99/month",
      ogDescription: "Start free — upload unlimited dishes or products, customers see the first 5. Pro is ₹99/month in India to show every item, all themes, custom colours and no branding.",
    }),
    // FAQ structured data for the billing questions rendered below,
    // plus the page's position in the site (Home → Pricing).
    scripts: [
      {
        type: "application/ld+json",
        children: faqPageJsonLd(BILLING_FAQ),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Pricing", path: "/pricing" },
        ]),
      },
    ],
  }),
  component: PricingPage,
});

const cta = (label: string, primary = false) => (
  <Link to="/auth" className={`flex min-h-[52px] items-center justify-center rounded-xl text-lg font-semibold ${primary ? "bg-primary text-primary-foreground" : "border"}`}>{label}</Link>
);

const BILLING_FAQ = [
  {
    q: "How does billing work?",
    a: "In India, Pro is ₹99/month through Razorpay — pay by card, UPI or netbanking, and your subscription renews automatically each month until you cancel. Outside India, Pro is $1/month and checkout is coming soon.",
  },
  {
    q: "When does my subscription renew?",
    a: "Every month, on the same cycle as your first payment. The Plan page in your dashboard shows your current period end — while your subscription is active, that's the day it renews.",
  },
  {
    q: "How do I cancel?",
    a: "Any time from your dashboard: Plan & billing → Cancel subscription. Cancellation takes effect at the end of your paid period, so you keep Pro until then and there's no charge after that. There's no refund for the current period.",
  },
  {
    q: "What happens when Pro ends?",
    a: "Your page moves back to Free and nothing is deleted, whether you run a Menu Card or a Shop. You can keep uploading items, but customers see the first 5 until you are back on Pro. Pro themes and custom colours stop applying, the \"Made with Izzy\" footer returns, and analytics goes back to the last 7 days.",
  },
  {
    q: "Is there an annual plan or a discount?",
    a: "No — Pro is monthly only, at one simple price. There are no setup fees and no discounts to chase.",
  },
  {
    q: "What if a payment goes wrong?",
    a: "Pro only activates after Razorpay confirms your payment on our server — a failed payment never activates Pro and is never charged as a subscription. If a charge looks wrong or Pro didn't switch on after a successful payment, contact us and we'll sort it out.",
  },
  {
    q: "Does Pro cost the same for a Menu Card?",
    a: "Yes. One Pro plan covers both page types — the price is the same whether your page is a Menu Card or a Shop. You choose your type when you sign up; to use the other type, create a new account.",
  },
];

function PricingPage() {
  const { initialRegion } = Route.useLoaderData();
  return <Pricing initialRegion={initialRegion} />;
}

export function Pricing({ initialRegion }: { initialRegion?: Region | null } = {}) {
  const region = useRegion(initialRegion);
  return (
    <div className="min-h-screen bg-hero">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="text-4xl font-extrabold sm:text-center">Simple pricing</h1>
        <p className="mt-3 text-base text-muted-foreground sm:text-center">{`${proPriceLine(region)} for Pro. No surprises.`}</p>
        <p className="mt-2 text-base text-muted-foreground sm:text-center">Start with a free online menu or online store — upload unlimited items, customers see the first 5, no card needed. One plan covers both: your page is a Menu Card or a Shop, the price is the same.</p>
        <div className="mt-10"><PricingCards region={region} headingLevel="h2" freeCta={cta("Start free")} proCta={cta("Go Pro", true)} /></div>
        <section className="mt-14">
          <h2 className="text-2xl font-bold sm:text-center">Billing questions</h2>
          <Accordion type="single" collapsible className="mt-6">
            {BILLING_FAQ.map((f) => (
              <AccordionItem key={f.q} value={f.q} className="border-border">
                <AccordionTrigger className="text-lg font-semibold hover:no-underline">{f.q}</AccordionTrigger>
                <AccordionContent className="leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <p className="mt-6 text-sm leading-relaxed text-muted-foreground sm:text-center">
            The full terms are in our <Link to="/terms" className="font-semibold text-primary underline">Terms</Link>.
            Still stuck? <Link to="/contact" className="font-semibold text-primary underline">Contact us</Link> and we&apos;ll help.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
