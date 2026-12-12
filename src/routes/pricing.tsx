import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PricingCards } from "@/components/PricingCards";
import { proPriceLine } from "@/lib/billing";
import { regionFromCountryCode, type Region } from "@/lib/geo";
import { getVisitorCountry } from "@/lib/geo.functions";
import { faqPageJsonLd, seoHead } from "@/lib/seo";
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
      description: "Start free with 5 items. Pro is ₹99/month in India or $1 elsewhere for unlimited items, all themes, custom colours, no branding and full analytics.",
      path: "/pricing",
      ogTitle: "izzy pricing — Free menu card, Pro ₹99/month",
      ogDescription: "Start free with 5 dishes or products. Pro is ₹99/month in India for unlimited items, all themes, custom colours and no branding.",
    }),
    // FAQ structured data for the billing questions rendered below.
    scripts: [
      {
        type: "application/ld+json",
        children: faqPageJsonLd(BILLING_FAQ),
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
    a: "Your page moves back to Free and nothing is deleted — all your items stay live, whether you run a Shop or a Menu Card. If you have more than 5, you just can't add new ones until you're under the Free limit or back on Pro. Pro themes and custom colours stop applying, the \"Made with Izzy\" footer returns, and analytics goes back to the last 7 days.",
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
    a: "Yes. One Pro plan covers a single restaurant or a shop. Choose Menu or Shop when you sign up; to use the other type, create a new account.",
  },
  {
    q: "How does franchise pricing work?",
    a: "Multiple restaurants pay ₹99/month per outlet on one combined bill — five outlets are ₹495/month. The master menu, outlet pages and per-outlet QR codes are included. Add an outlet anytime from the franchise home page; it joins the next combined bill.",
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
        <p className="mt-2 text-base text-muted-foreground sm:text-center">Start with a free online menu or online store — up to 5 items, no card needed. Single restaurants and shops use the plans below; multiple restaurants pay ₹99/month per outlet on one combined bill.</p>
        <div className="mt-10"><PricingCards region={region} headingLevel="h2" freeCta={cta("Start free")} proCta={cta("Go Pro", true)} /></div>
        <section className="mt-14 rounded-3xl bg-[#1E2330] p-6 text-white sm:p-8" aria-labelledby="franchise-pricing-heading">
          <p className="text-sm font-black uppercase tracking-wide text-[#D2E823]">Multiple restaurants</p>
          <h2 id="franchise-pricing-heading" className="mt-2 text-3xl font-extrabold">One master menu. ₹99 per outlet.</h2>
          <p className="mt-3 leading-relaxed text-white/75">Build the menu once, link dishes to each outlet, and give every outlet its own page and QR code. Five outlets are ₹495/month on one combined bill — no separate payment per outlet.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[["2 outlets","₹198/month"],["5 outlets","₹495/month"],["10 outlets","₹990/month"]].map(([a,b]) => (
              <div key={a} className="rounded-3xl bg-white/10 p-4"><p className="text-sm font-bold text-white/65">{a}</p><p className="mt-1 text-xl font-extrabold">{b}</p></div>
            ))}
          </div>
          <Link to="/design/onboarding" className="mt-6 inline-flex min-h-[52px] items-center justify-center rounded-full bg-[#D2E823] px-7 font-bold text-[#1E2330]">See franchise onboarding</Link>
        </section>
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
