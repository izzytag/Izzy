import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  Camera, ClipboardList, LayoutGrid, Link2,
  PackagePlus, Palette, Store, UtensilsCrossed,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PricingCards } from "@/components/PricingCards";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";
import { Reveal } from "@/components/Reveal";
import { Section, SectionHeading } from "@/components/Section";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { DEMO_SPICE_ROUTE } from "@/lib/demo-shops";
import { captureReferralFromSearch } from "@/lib/referral";
import { faqPageJsonLd, seoHead } from "@/lib/seo";
import { useRegion } from "@/lib/useRegion";
import { useSession } from "@/lib/useSession";
import type { ThemeId } from "@/lib/themes";

export const Route = createFileRoute("/")({
  head: () => {
    const seo = seoHead({
      title: "Online Menu & Online Shop in India | izzy",
      description: "Create your restaurant's online menu in 2 minutes — dishes with photos and prices, QR code for every table. Or open an online shop and take WhatsApp orders.",
      path: "/",
      ogTitle: "Create your menu in 2 minutes | izzy",
      ogDescription: "Your restaurant menu card or shop page, ready in 2 minutes. Customers see photos and prices and save their order. Free to start.",
    });
    return {
      ...seo,
      // Preload ONLY the hero phone's first dish photo (the LCP
      // candidate inside the Spice Route mockup). The shop logo in
      // the same mockup renders eager, so React preloads it itself.
      // Showcase photos below the fold are loading="lazy" so React
      // no longer preloads them (optimization audit 2026-12-07).
      links: [...seo.links, { rel: "preload", as: "image", href: "/examples/spice-paneer-tikka-800.webp" }],
    // Structured data: only facts — the platform's name, URL and
    // logo, plus the FAQ content rendered on this page. No ratings
    // or reviews are claimed anywhere.
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            { "@type": "Organization", name: "izzy", url: "https://izzytag.shop/", logo: "https://izzytag.shop/favicon.png" },
            // The site is written in Indian English, matching the
            // en-IN document language and og:locale every public
            // page declares, as the Article, FAQ, breadcrumb and
            // ItemList data already do.
            { "@type": "WebSite", name: "izzy", url: "https://izzytag.shop/", inLanguage: "en-IN" },
          ],
        }),
      },
      {
        type: "application/ld+json",
        children: faqPageJsonLd(FAQS),
      },
    ],
    };
  },
  component: Landing,
});

export const SHOWCASE: { label: string; theme: ThemeId; data: PublicData; demoPath: string }[] = [
  {
    label: "Restaurant (Menu Card)", theme: "chai",
    data: DEMO_SPICE_ROUTE,
    demoPath: "/demo/spice-route",
  },
];

/** Static phone-frame mockup of a live storefront (illustration only —
    the whole frame is non-interactive, exactly like a product photo).
    No WhatsApp button inside the frame: the mockup is a static
    illustration, and a floating button would cover catalogue cards. */
function PhoneMockup({ data, theme, height }: { data: PublicData; theme: ThemeId; height: number }) {
  return (
    <div className="anim-float relative mx-auto w-full max-w-[320px]">
      <div className="overflow-hidden rounded-[2.5rem] border-[10px] border-foreground bg-card shadow-soft">
        <div className="pointer-events-none overflow-hidden" style={{ height }} aria-hidden>
          <PublicProfile data={data} theme={theme} showBranding={false} compact shopNameHeading={false} />
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  { n: "01", icon: Store, t: "Create your menu", d: "Sign up free and choose Menu Card. Your link is izzytag.shop/yourname." },
  { n: "02", icon: PackagePlus, t: "Add your dishes", d: "Upload photos — AI names and describes them — or add items by hand with prices. Changes go live instantly." },
  { n: "03", icon: Link2, t: "Share one link", d: "Print the QR code for your tables, or put the link in your Instagram bio. Customers save their order and show it at the counter." },
];

const FEATURES = [
  { icon: ClipboardList, t: "A saved order at the counter (Menu Card)", d: "Customers build their order on their phone and show it at the counter — items and quantities, ready to prepare. Prices stay on the menu; tax stays your business. No WhatsApp needed." },
  { icon: LayoutGrid, t: "A menu that sells for you", d: "Photos, descriptions and prices in one clean page. Add, edit, reorder or draft dishes anytime from your dashboard — changes go live instantly. No website building, no code." },
  { icon: Link2, t: "One link and a QR code", d: "One link — izzytag.shop/yourname — plus a QR code for your tables, counter, packaging or posters. Change a price and every table sees it instantly." },
  { icon: Camera, t: "Photo se Menu", d: "Take a photo of your printed menu card or upload it from your gallery. AI reads the dishes and prices into a draft — you check, publish, and your menu is live." },
  { icon: Palette, t: "Your look, your brand", d: "Eight themes, your logo, your bio — and Pro businesses can set their own brand colours. A page that looks like your business, not a template." },
];

const FAQS = [
  { q: "What is Izzy?", a: "Izzy gives your business one link — izzytag.shop/yourname. Choose a Menu Card to show your restaurant's dishes with prices and a saved order at the counter, or a Shop to sell products with orders on WhatsApp. No website, no technical skills needed." },
  { q: "How do I create my menu card?", a: "Sign up free, pick your name (your link becomes izzytag.shop/yourname), choose Menu Card, then upload dish photos — AI builds the menu, you add prices. Most menus are ready to share in a few minutes. Selling products instead? Choose Shop and add products the same way." },
  { q: "Why does the Menu Card saved order not show prices?", a: "Because tax differs per dish, the saved order lists items and quantities only — prices are shown on the menu itself, and the bill stays between you and your customer." },
  { q: "Menu Card or Shop — which one should I choose?", a: "Choose a Menu Card if you run a restaurant or cafe and customers order at the counter or table. Choose a Shop if you sell products and take orders on WhatsApp. Choose your type when you sign up — menu card or shop. To use the other type, create a new account." },
  { q: "Does Izzy process payments?", a: "No. Izzy never touches the money for your orders: customers pay you directly — UPI, cash, bank transfer, whatever you both agree. (If you choose an Izzy Pro subscription, that subscription is billed separately.)" },
  { q: "Can I edit my items later?", a: "Anytime. From your dashboard you can change prices, photos and descriptions, hide an item, or prepare new items as drafts and switch them on when you're ready. Changes appear on your page straight away." },
  { q: "How do I make a QR code menu for my restaurant?", a: "Create your free Izzy page, choose Menu Card, add your dishes with photos and prices, then print the QR code from your dashboard and place it on every table. Customers scan and see your full menu — no app needed." },
  { q: "How much does a digital menu cost?", a: "Izzy is free to start with up to 5 dishes. Pro is ₹99/month in India ($1 elsewhere) for unlimited dishes, all themes and no branding. There is no commission and no per-scan charge." },
  { q: "Is Izzy really free?", a: "Yes. The Free plan is a free menu card — or online store — with up to 5 items. $0, no card needed, and no commission on your orders. When you grow, Pro (₹99/month in India, $1/month elsewhere) removes the item limit and adds all themes, custom colours and 30-day analytics." },
];

export function Landing() {
  const region = useRegion();
  const signedIn = useSession();
  // Referral capture: arriving via ?ref=<username> stores a first-touch
  // capture (username + timestamp) in localStorage. Attribution itself
  // happens server-side when the new account saves its profile.
  useEffect(() => {
    try {
      captureReferralFromSearch(window.location.search, window.localStorage, Date.now());
    } catch {
      // Storage unavailable — referral capture is best-effort.
    }
  }, []);
  return (
    <div className="min-h-screen">
      <SiteHeader />

      {/* ---------- Hero ---------- */}
      <section className="overflow-hidden bg-[#D2E823] text-[#1E2330]">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 pb-16 pt-10 sm:px-6 sm:pt-16 lg:gap-14 lg:grid-cols-2 lg:px-8 lg:pb-28">
          <div className="text-center lg:text-left">
            <span className="anim-hero-1 inline-flex items-center rounded-full border border-[#1E2330]/20 bg-white max-w-full px-4 py-2 text-center text-[13px] font-semibold leading-snug tracking-wide text-[#1E2330]">
              For restaurants, cafes &amp; cloud kitchens
            </span>
            <h1 className="anim-hero-2 mx-auto mt-5 max-w-xl text-[2.4rem] font-black leading-[1.08] tracking-[-0.02em] sm:text-6xl lg:mx-0">Your restaurant menu card, ready in 2 minutes.</h1>
            <p className="anim-hero-3 mx-auto mt-5 max-w-xl text-xl font-bold leading-snug sm:text-2xl text-[#1E2330] lg:mx-0">Your business deserves more than an Instagram bio.</p>
            <p className="anim-hero-3 mx-auto mt-3 max-w-xl text-[17px] leading-7 sm:text-xl sm:leading-relaxed text-[#1E2330]/80 lg:mx-0">Build your restaurant&apos;s menu card from photos — dishes with prices, a QR code for every table, and a saved order at the counter. Your full menu, one link. No website. No commission.</p>
            <div className="anim-hero-4 mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Button asChild size="lg" className="anim-press min-h-[52px] w-full px-7 text-base sm:w-auto">
                {signedIn ? <Link to="/dashboard">Go to my dashboard</Link> : <Link to="/auth">Create your free menu</Link>}
              </Button>
              <Button asChild size="lg" variant="outline" className="anim-press min-h-[52px] w-full border-[#1E2330] px-7 sm:w-auto bg-transparent text-base text-[#1E2330] hover:bg-white/50 hover:text-[#1E2330]">
                <a href="#examples">See examples</a>
              </Button>
            </div>
            <p className="anim-hero-5 mt-4 text-sm font-medium tracking-wide text-[#1E2330]/70">Free to start · No card needed · Set up in minutes</p>
          </div>
          <div>
            <PhoneMockup data={DEMO_SPICE_ROUTE} theme="chai" height={600} />
          </div>
        </div>
      </section>

      {/* ---------- Menu first, Shop secondary ---------- */}
      <Section className="bg-card py-20 sm:py-28">
        <Reveal>
          <SectionHeading
            title="Built for restaurants first"
            sub="Your menu card is the main page. Shop stays available as a secondary choice."
          />
          <div className="mx-auto mt-12 max-w-3xl">
            <div className="rounded-3xl border border-border bg-background p-7 sm:p-9">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <UtensilsCrossed className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-2xl font-semibold">Menu Card</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">For restaurants, cafes and cloud kitchens. Show your dishes with photos and prices. Customers save their order on their phone and show it at the counter. Print the QR code for your tables — no app, and no printed menu to reprint when prices change. Upload a menu photo and AI builds the draft for you.</p>
            </div>
            <div className="mt-4 flex items-start gap-4 rounded-2xl border border-border bg-background px-5 py-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Store className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-semibold">Also selling products?</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Choose Shop at sign-up to show products and take orders on WhatsApp. One link — izzytag.shop/yourname — free to start.</p>
              </div>
            </div>
          </div>
        </Reveal>
      </Section>

      {/* ---------- How it works ---------- */}
      <Section id="how-it-works" className="py-20 sm:py-28">
        <Reveal>
          <SectionHeading title="Create your digital menu in three steps." />
          <div className="mt-12 grid gap-5 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 90} className="h-full">
                <div className="h-full rounded-xl border border-border bg-card p-7">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <s.icon className="h-5 w-5" />
                    </span>
                    <span className="font-display text-lg font-bold text-muted-foreground">{s.n}</span>
                  </div>
                  <h3 className="mt-5 text-xl font-semibold">{s.t}</h3>
                  <p className="mt-2 leading-relaxed text-muted-foreground">{s.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Reveal>
      </Section>

      {/* ---------- Storefront showcase ----------
          Listing-style cards: one big photo, the shop name and kind,
          a quiet bio line, and a single action — the whole card opens
          the demo shop. */}
      <Section id="examples" className="bg-card py-20 sm:py-28">
        <Reveal>
          <SectionHeading
            title="See a live menu."
            sub="A restaurant menu built with Izzy — dishes, photos, prices and a saved order."
          />
          <div className="mx-auto mt-12 grid max-w-xl gap-8">
            {SHOWCASE.map((s, i) => {
              const photo = s.data.links[0]?.image_urls?.[0] ?? s.data.avatar_url ?? "";
              const firstItemTitle = s.data.links[0]?.title;
              const photoAlt = firstItemTitle ? `${firstItemTitle} — ${s.data.display_name} (${s.label})` : `${s.data.display_name} — ${s.label}`;
              return (
                <Reveal key={s.label} delay={i * 90} className="h-full">
                  <Link to={s.demoPath} className="block h-full overflow-hidden rounded-3xl border border-border bg-card shadow-pin transition-transform duration-300 hover:-translate-y-1">
                    <img
                      src={photo}
                      alt={photoAlt}
                      width={800}
                      height={600}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/3] w-full bg-primary-soft object-cover"
                      onError={(e) => {
                        // Never show a broken-image icon on the homepage:
                        // hide the photo, the card text still works.
                        e.currentTarget.style.visibility = "hidden";
                      }}
                    />
                    <div className="p-6">
                      <h3 className="text-xl font-semibold">{s.data.display_name}</h3>
                      <p className="mt-1 text-sm font-medium text-muted-foreground">{s.label}</p>
                      <p className="mt-2 leading-relaxed text-muted-foreground">{s.data.bio}</p>
                      <span className="mt-4 inline-flex items-center gap-1 font-semibold text-primary">
                        View demo <span aria-hidden>→</span>
                      </span>
                    </div>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </Reveal>
      </Section>

      {/* ---------- Features ---------- */}
      <Section id="features" className="py-20 sm:py-28">
        <Reveal>
          <SectionHeading title="Everything you need to sell — nothing you don't." />
          <div className="mt-12 grid gap-5 sm:grid-cols-2">
            {FEATURES.map((f, i) => (
              <Reveal key={f.t} delay={i * 90} className="h-full">
                <div className="h-full rounded-xl border border-border bg-card p-7">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <f.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 text-xl font-semibold">{f.t}</h3>
                  <p className="mt-2 leading-relaxed text-muted-foreground">{f.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Reveal>
      </Section>

      {/* ---------- Pricing ---------- */}
      <Section id="pricing" className="py-20 sm:py-28">
        <Reveal>
          <div className="mx-auto max-w-3xl">
            <SectionHeading title="Simple, honest pricing." sub="Start free. Upgrade when you grow — cancel anytime." />
            <div className="mt-10">
              <PricingCards
                region={region}
                freeCta={<Button asChild variant="outline" className="anim-press min-h-[48px] w-full text-base"><Link to="/auth">Start free</Link></Button>}
                proCta={<Button asChild className="anim-press min-h-[48px] w-full text-base"><Link to="/auth">Go Pro</Link></Button>}
              />
              <p className="mt-6 text-center text-base text-muted-foreground">
                <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
                  See full pricing and billing questions
                </Link>
              </p>
            </div>
          </div>
        </Reveal>
      </Section>

      {/* ---------- FAQ ---------- */}
      <Section className="bg-card py-20 sm:py-28">
        <Reveal>
          <SectionHeading title="Questions, answered." />
          <div className="mx-auto mt-10 max-w-3xl">
            <Accordion type="single" collapsible>
              {FAQS.map((f) => (
                <AccordionItem key={f.q} value={f.q} className="border-border">
                  <AccordionTrigger className="text-lg font-semibold hover:no-underline">{f.q}</AccordionTrigger>
                  <AccordionContent className="leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
          <p className="mx-auto mt-8 max-w-3xl text-center text-base text-muted-foreground">
            New to selling online? Start with our{" "}
            <Link to="/guides" className="font-semibold text-primary underline underline-offset-2">
              step-by-step guides
            </Link>
            .
          </p>
        </Reveal>
      </Section>

      {/* ---------- Final CTA ---------- */}
      <Section className="py-20 sm:py-28">
        <Reveal>
          <div className="rounded-xl bg-[#2665D6] px-6 py-14 text-center text-white sm:px-12 sm:py-16">
            <h2 className="mx-auto max-w-2xl text-3xl font-black leading-tight tracking-tight sm:text-4xl">Your menu deserves its own space.</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-white/85">Create your menu card today — free to start, ready in minutes.</p>
            <Button asChild size="lg" className="anim-press mt-9 min-h-[52px] bg-[#D2E823] text-[#1E2330] hover:bg-[#D2E823]/90">
              <Link to="/auth">Create your free page</Link>
            </Button>
          </div>
        </Reveal>
      </Section>

      <SiteFooter />
    </div>
  );
}
