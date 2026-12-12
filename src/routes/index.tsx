import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  Building2, ClipboardList, LayoutGrid, Link2, MessageCircle,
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
import { DEMO_GLOW_LAB, DEMO_PRIYA, DEMO_SPICE_ROUTE, DEMO_THREAD_STUDIO } from "@/lib/demo-shops";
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
      links: [...seo.links, { rel: "preload", as: "image", href: "/examples/spice-paneer-tikka.webp" }],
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
            { "@type": "WebSite", name: "izzy", url: "https://izzytag.shop/" },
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

/* ---------- Demo shops: original demo content rendered by the real
   storefront component, using the site's own example photos. ---------- */

function demoShop(name: string, username: string, bio: string, avatar: string, items: [string, string, string, string][]): PublicData {
  return {
    display_name: name, username, bio, avatar_url: avatar, socials: {}, whatsapp: null, upi_id: null,
    links: items.map(([title, price, description, img], i) => ({
      id: `${username}-${i}`, title, url: "#", kind: "product", price, description, image_urls: [img], category: null,
    })),
  };
}

export const HERO_SHOP = demoShop("Cake Factory", "priya", "Homemade cakes and tiffins in Pune. Order by 10am for lunch.", "/examples/priya-logo.webp", [
  ["Chocolate cake", "₹499", "Rich Belgian chocolate, baked fresh to order.", "/examples/chocolate-cake.webp"],
  ["Sourdough loaf", "₹199", "Slow-fermented, crusty and fresh every morning.", "/examples/sourdough-loaf.webp"],
  ["Chocolate cake (1 kg)", "₹899", "The same Belgian chocolate cake, baked as a 1 kg celebration cake.", "/examples/priya-cake-1kg.webp"],
  ["Sourdough loaf (pack of 2)", "₹349", "Two slow-fermented loaves, baked fresh every morning.", "/examples/priya-sourdough-two.webp"],
]);

export const SHOWCASE: { label: string; theme: ThemeId; data: PublicData; demoPath: string }[] = [
  {
    label: "Restaurant (Menu Card)", theme: "chai",
    data: DEMO_SPICE_ROUTE,
    demoPath: "/demo/spice-route",
  },
  {
    label: "Fashion boutique (Shop)", theme: "rose",
    data: DEMO_THREAD_STUDIO,
    demoPath: "/demo/thread-studio",
  },
  {
    label: "Food & bakery (Shop)", theme: "marigold",
    data: DEMO_PRIYA,
    demoPath: "/demo",
  },
  {
    label: "Beauty & lifestyle (Shop)", theme: "mint",
    data: DEMO_GLOW_LAB,
    demoPath: "/demo/glow-lab",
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
  { n: "01", icon: Store, t: "Create your page", d: "Sign up free and choose: a Menu Card or a Shop. Your link is izzytag.shop/yourname." },
  { n: "02", icon: PackagePlus, t: "Add dishes or products", d: "Upload photos — AI names and describes them — or add items by hand with prices. Changes go live instantly." },
  { n: "03", icon: Link2, t: "Share one link", d: "Print the QR code for your tables, or put the link in your Instagram bio. Menu customers save their order and show it at the counter; shop customers order on WhatsApp." },
];

const FEATURES = [
  { icon: ClipboardList, t: "A saved order at the counter (Menu Card)", d: "Customers build their order on their phone and show it at the counter — items and quantities, ready to prepare. Prices stay on the menu; tax stays your business. No WhatsApp needed." },
  { icon: LayoutGrid, t: "A catalogue that sells for you", d: "Photos, descriptions and prices in one clean page. Add, edit, reorder or draft items anytime from your dashboard — changes go live instantly. No website building, no code." },
  { icon: Link2, t: "One link and a QR code", d: "One link — izzytag.shop/yourname — plus a QR code for your tables, counter, packaging or posters. Change a price and every table sees it instantly." },
  { icon: MessageCircle, t: "Orders on WhatsApp (Shop)", d: "Customers tap Order on a product and reach you on WhatsApp with the product already in the message. A cart lets them order several items in one message." },
  { icon: Palette, t: "Your look, your brand", d: "Eight themes, your logo, your bio — and Pro sellers can set their own brand colours. A page that looks like your business, not a template." },
];

const FAQS = [
  { q: "What is Izzy?", a: "Izzy gives your business one link — izzytag.shop/yourname. Choose a Menu Card to show your restaurant's dishes with prices and a saved order at the counter, or a Shop to sell products with orders on WhatsApp. No website, no technical skills needed." },
  { q: "How do I create my menu card?", a: "Sign up free, pick your name (your link becomes izzytag.shop/yourname), choose Menu Card, then upload dish photos — AI builds the menu, you add prices. Most menus are ready to share in a few minutes. Selling products instead? Choose Shop and add products the same way." },
  { q: "Why does the Menu Card saved order not show prices?", a: "Because tax differs per dish, the saved order lists items and quantities only — prices are shown on the menu itself, and the bill stays between you and your customer." },
  { q: "Menu Card or Shop — which one should I choose?", a: "Choose a Menu Card if you run a restaurant or cafe and customers order at the counter or table. Choose a Shop if you sell products and take orders on WhatsApp. Choose your type when you sign up — shop or menu card. To use the other type, create a new account." },
  { q: "Does Izzy process payments?", a: "No. Izzy never touches the money for your orders: customers pay you directly — UPI, cash, bank transfer, whatever you both agree. (If you choose an Izzy Pro subscription, that subscription is billed separately.)" },
  { q: "Can I edit my items later?", a: "Anytime. From your dashboard you can change prices, photos and descriptions, hide an item, or prepare new items as drafts and switch them on when you're ready. Changes appear on your page straight away." },
  { q: "How do I make a QR code menu for my restaurant?", a: "Create your free Izzy page, choose Menu Card, add your dishes with photos and prices, then print the QR code from your dashboard and place it on every table. Customers scan and see your full menu — no app needed." },
  { q: "How much does a digital menu cost?", a: "Izzy is free to start with up to 5 dishes. Pro is ₹99/month in India ($1 elsewhere) for unlimited dishes, all themes and no branding. There is no commission and no per-scan charge." },
  { q: "I run multiple outlets. How does Izzy work?", a: "Create one franchise account, add each outlet under your brand, and build one master menu. Every outlet links the dishes it serves and keeps its own page and QR code. Pricing is ₹99/month per outlet with one combined bill." },
  { q: "Is Izzy really free?", a: "Yes. The Free plan is a free online store — or menu card — with up to 5 items. ₹0 in India ($0 elsewhere), no card needed, and no commission on your orders. When you grow, Pro (₹99/month in India, $1/month elsewhere) removes the item limit and adds all themes, custom colours and 30-day analytics." },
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
        <div className="mx-auto grid w-full max-w-7xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-2 lg:px-8 lg:pb-28">
          <div className="text-center lg:text-left">
            <span className="anim-hero-1 inline-flex items-center rounded-full border border-[#1E2330]/20 bg-white px-3.5 py-1.5 text-sm font-medium text-[#1E2330]">
              For restaurants, cafes, cloud kitchens &amp; local shops
            </span>
            <h1 className="anim-hero-2 mx-auto mt-6 max-w-xl text-[2.75rem] font-black leading-[1.02] tracking-tight sm:text-6xl lg:mx-0">Your restaurant menu card, ready in 2 minutes.</h1>
            <p className="anim-hero-3 mx-auto mt-4 max-w-xl text-2xl font-bold leading-snug text-[#1E2330] lg:mx-0">Your business deserves more than an Instagram bio.</p>
            <p className="anim-hero-3 mx-auto mt-3 max-w-xl text-xl leading-relaxed text-[#1E2330]/80 lg:mx-0">Build your restaurant&apos;s menu card from photos — dishes with prices, a QR code for every table, and a saved order at the counter. Your full menu, one link. No website. No commission.</p>
            <div className="anim-hero-4 mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Button asChild size="lg" className="anim-press min-h-[52px] text-base">
                {signedIn ? <Link to="/dashboard">Go to my dashboard</Link> : <Link to="/auth">Create your free menu</Link>}
              </Button>
              <Button asChild size="lg" variant="outline" className="anim-press min-h-[52px] border-[#1E2330] bg-transparent text-base text-[#1E2330] hover:bg-white/50 hover:text-[#1E2330]">
                <Link to="/design">See full product design</Link>
              </Button>
            </div>
            <p className="anim-hero-5 mt-4 text-base text-[#1E2330]/70">Free to start · No card needed · Set up in minutes</p>
          </div>
          <div>
            <PhoneMockup data={DEMO_SPICE_ROUTE} theme="chai" height={600} />
          </div>
        </div>
      </section>

      {/* ---------- Two ways to use Izzy ---------- */}
      <Section className="bg-card py-20 sm:py-28">
        <Reveal>
          <SectionHeading
            title="Three ways to use Izzy"
            sub="One restaurant, many outlets, or a shop. Choose the page that fits your business."
          />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            <Reveal className="h-full">
              <div className="h-full rounded-xl border border-border bg-background p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <UtensilsCrossed className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-xl font-semibold">Menu Card</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">For restaurants, cafes and cloud kitchens. Show your dishes with photos and prices. Customers save their order on their phone and show it at the counter. Print the QR code for your tables — no app, and no printed menu to reprint when prices change. Upload dish photos and AI builds the menu for you.</p>
              </div>
            </Reveal>
            <Reveal delay={90} className="h-full">
              <div className="h-full rounded-xl border border-border bg-background p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Store className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-xl font-semibold">Shop</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">For home bakers, handmade sellers, boutiques and local stores. Show your products with photos and prices. Customers add items to a cart and order on WhatsApp. You talk to them directly and keep every rupee — Izzy takes no commission.</p>
              </div>
            </Reveal>
            <Reveal delay={180} className="h-full">
              <div className="h-full rounded-xl border-2 border-primary bg-background p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Building2 className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-xl font-semibold">Multiple Restaurants</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">For brands with more than one outlet. Build one master menu, link dishes to each outlet, and give every outlet its own page and QR code. ₹99/month per outlet, one combined bill.</p>
                <Link to="/design/onboarding" className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2">See franchise onboarding</Link>
              </div>
            </Reveal>
          </div>
          <p className="mx-auto mt-10 max-w-2xl text-center text-lg leading-relaxed text-muted-foreground">
            Every path runs on one link — izzytag.shop/yourname — and starts free. Choose Menu or Shop when you sign up; restaurants then choose Single or Multiple.
          </p>
        </Reveal>
      </Section>

      {/* ---------- How it works ---------- */}
      <Section id="how-it-works" className="py-20 sm:py-28">
        <Reveal>
          <SectionHeading title="Create your menu or shop in three steps." />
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
            title="A page that represents your business."
            sub="Menus and shops built with Izzy, across different kinds of businesses."
          />
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {SHOWCASE.map((s, i) => {
              const photo = s.data.links[0]?.image_urls?.[0] ?? s.data.avatar_url ?? "";
              const firstItemTitle = s.data.links[0]?.title;
              const photoAlt = firstItemTitle ? `${firstItemTitle} — ${s.data.display_name} (${s.label})` : `${s.data.display_name} — ${s.label}`;
              return (
                <Reveal key={s.label} delay={i * 90} className="h-full">
                  <Link to={s.demoPath} className="block h-full overflow-hidden rounded-3xl border border-border bg-card shadow-pin transition-transform duration-300 hover:-translate-y-1">
                    <img src={photo} alt={photoAlt} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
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

      {/* ---------- WhatsApp ordering ---------- */}
      <Section className="bg-card py-20 sm:py-28">
        <Reveal>
          <SectionHeading
            title="Your customers are already on WhatsApp. Meet them there."
          />
          <p className="mx-auto mt-8 max-w-xl text-center text-lg leading-relaxed text-muted-foreground">
            <strong className="font-semibold text-foreground">Running a restaurant?</strong> Your Menu Card needs no WhatsApp — customers save their order and show it at the counter. Selling products? Your customers are already on WhatsApp. Meet them there.
          </p>
          <div className="mx-auto mt-12 max-w-md rounded-xl border border-border bg-background p-5" aria-label="WhatsApp conversation">
          <div className="flex items-center gap-3 border-b border-border pb-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground">C</span>
            <div>
              <p className="text-base font-semibold leading-tight">Cake Factory</p>
              <p className="text-sm text-muted-foreground">WhatsApp</p>
            </div>
          </div>
          <div className="space-y-3 pt-4">
            <p className="max-w-[85%] rounded-xl rounded-tl-sm bg-card p-3.5 leading-relaxed shadow-none">
              Hi! I&apos;m interested in &quot;Chocolate cake&quot; (₹499) listed on Cake Factory&apos;s izzy shop. Could you please share more details?
              <span className="mt-1 block text-sm text-muted-foreground">This message is written for the customer — they just tap send.</span>
            </p>
            <p className="ml-auto max-w-[85%] rounded-xl rounded-tr-sm bg-whatsapp/10 p-3.5 leading-relaxed">
              Hi, thank you! When would you like it delivered?
            </p>
          </div>
          <p className="pt-4 text-center text-sm text-muted-foreground">You and your customer talk directly.</p>
        </div>
        </Reveal>
      </Section>

      {/* ---------- Pricing ---------- */}
      <Section id="pricing" className="py-20 sm:py-28">
        <Reveal>
          <div className="mx-auto max-w-3xl">
            <SectionHeading title="Simple, honest pricing." sub="Start free. Upgrade when you grow — cancel anytime. Single restaurants and shops pay ₹99/month for Pro; franchises pay ₹99/month per outlet on one combined bill." />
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
            <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-white/85">Create your menu card or shop today — free to start, ready in minutes.</p>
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
