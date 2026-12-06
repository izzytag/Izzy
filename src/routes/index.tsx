import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  ClipboardList, LayoutGrid, Link2, MessageCircle,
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
  head: () => ({
    // SEO title/description target the searches sellers actually
    // type — "online shop India", "sell on WhatsApp", home bakers
    // and handmade sellers. Only the search-facing title/description
    // move here; the visible H1 carries the free-online-shop intent.
    ...seoHead({
      title: "Create your online shop in India — sell on WhatsApp | izzy",
      description: "Create a free online shop in India for home bakers, handmade sellers or restaurant menu cards. Add photos and prices, share one link, take WhatsApp orders.",
      path: "/",
      ogTitle: "Create your menu in 2 minutes | izzy",
      ogDescription: "Your restaurant menu card or shop page, ready in 2 minutes. Customers see photos and prices and save their order. Free to start.",
    }),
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
  }),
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
  { n: "01", icon: Store, t: "Create your page", d: "Sign up free and choose: a Shop or a Menu Card. Your link is izzytag.shop/yourname." },
  { n: "02", icon: PackagePlus, t: "Add your items", d: "Upload photos, descriptions and prices — products for a shop, dishes for a menu. Changes go live instantly." },
  { n: "03", icon: Link2, t: "Share one link", d: "Put it in your Instagram bio, on WhatsApp Status, or print the QR code. Shop customers order on WhatsApp; menu customers save their order and show it at the counter." },
];

const FEATURES = [
  { icon: LayoutGrid, t: "A catalogue that sells for you", d: "Photos, descriptions and prices in one clean page. Add, edit, reorder or draft items anytime from your dashboard — changes go live instantly. No website building, no code." },
  { icon: MessageCircle, t: "Orders on WhatsApp (Shop)", d: "Customers tap Order on a product and reach you on WhatsApp with the product already in the message. A cart lets them order several items in one message." },
  { icon: ClipboardList, t: "A saved order at the counter (Menu Card)", d: "Customers build their order on their phone and show it at the counter — items and quantities, ready to prepare. Prices stay on the menu; tax stays your business." },
  { icon: Link2, t: "One link and a QR code", d: "One link — izzytag.shop/yourname — for your Instagram bio, stories, status and everywhere else, plus a QR code for your counter, packaging, posters or tables." },
  { icon: Palette, t: "Your look, your brand", d: "Eight themes, your logo, your bio — and Pro sellers can set their own brand colours. A page that looks like your business, not a template." },
];

const FAQS = [
  { q: "What is Izzy?", a: "Izzy gives your business one link — izzytag.shop/yourname. Choose a Shop to sell products with orders on WhatsApp, or a Menu Card to show your restaurant's dishes with a saved order at the counter. No website, no technical skills needed." },
  { q: "Shop or Menu Card — which one should I choose?", a: "Choose a Shop if you sell products and take orders on WhatsApp. Choose a Menu Card if you run a restaurant or cafe and customers order at the counter or table. You can switch later from your dashboard — your link and items stay the same." },
  { q: "How do I create my online shop?", a: "Sign up free, pick your name (your link becomes izzytag.shop/yourname), choose Shop or Menu Card, then add items with photos and prices. Most pages are ready to share in a few minutes." },
  { q: "Does Izzy process payments?", a: "No. Izzy never touches the money for your orders: customers pay you directly — UPI, cash, bank transfer, whatever you both agree. (If you choose an Izzy Pro subscription, that subscription is billed separately.)" },
  { q: "Why does the Menu Card saved order not show prices?", a: "Because tax differs per dish, the saved order lists items and quantities only — prices are shown on the menu itself, and the bill stays between you and your customer." },
  { q: "Can I edit my items later?", a: "Anytime. From your dashboard you can change prices, photos and descriptions, hide an item, or prepare new items as drafts and switch them on when you're ready. Changes appear on your page straight away." },
  { q: "Is Izzy really free?", a: "Yes. The Free plan is a free online store — or menu card — with up to 5 items. $0, no card needed, and no commission on your orders. When you grow, Pro (₹99/month in India, $1/month elsewhere) removes the item limit and adds all themes, custom colours and 30-day analytics." },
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
              For small businesses, creators, restaurants &amp; local shops
            </span>
            <h1 className="anim-hero-2 mx-auto mt-6 max-w-xl text-[2.75rem] font-black leading-[1.02] tracking-tight sm:text-6xl lg:mx-0">Your free online shop in India.</h1>
            <p className="anim-hero-3 mx-auto mt-4 max-w-xl text-2xl font-bold leading-snug text-[#1E2330] lg:mx-0">Your business deserves more than an Instagram bio.</p>
            <p className="anim-hero-3 mx-auto mt-3 max-w-xl text-xl leading-relaxed text-[#1E2330]/80 lg:mx-0">Create your own free online shop and take orders directly on WhatsApp — or build a menu card for your restaurant, with a QR code for every table. One link. No website. No commission.</p>
            <div className="anim-hero-4 mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Button asChild size="lg" className="anim-press min-h-[52px] text-base">
                {signedIn ? <Link to="/dashboard">Go to my dashboard</Link> : <Link to="/auth">Create your free shop</Link>}
              </Button>
              <Button asChild size="lg" variant="outline" className="anim-press min-h-[52px] border-[#1E2330] bg-transparent text-base text-[#1E2330] hover:bg-white/50 hover:text-[#1E2330]">
                <a href="#examples">See examples</a>
              </Button>
            </div>
            <p className="anim-hero-5 mt-4 text-base text-[#1E2330]/70">Free to start · No card needed · Set up in minutes</p>
          </div>
          <div>
            <PhoneMockup data={HERO_SHOP} theme="light" height={600} />
          </div>
        </div>
      </section>

      {/* ---------- Two ways to use Izzy ---------- */}
      <Section className="bg-card py-20 sm:py-28">
        <Reveal>
          <SectionHeading
            title="Two ways to use Izzy"
            sub="Choose the page that fits your business."
          />
          <div className="mt-12 grid gap-5 sm:grid-cols-2">
            <Reveal className="h-full">
              <div className="h-full rounded-xl border border-border bg-background p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Store className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-xl font-semibold">Shop</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">For home bakers, handmade sellers, boutiques and local stores. Show your products with photos and prices. Customers add items to a cart and order on WhatsApp. You talk to them directly and keep every rupee — Izzy takes no commission.</p>
              </div>
            </Reveal>
            <Reveal delay={90} className="h-full">
              <div className="h-full rounded-xl border border-border bg-background p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <UtensilsCrossed className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-xl font-semibold">Menu Card</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">For restaurants and cafes. Show your dishes with photos and prices. Customers save their order on their phone and show it at the counter. Print the QR code for your tables — no app, no printed menu to reprint when prices change.</p>
              </div>
            </Reveal>
          </div>
          <p className="mx-auto mt-10 max-w-2xl text-center text-lg leading-relaxed text-muted-foreground">
            Both run on one link — izzytag.shop/yourname — and both are free to start. You choose at sign-up and can switch later from your dashboard.
          </p>
        </Reveal>
      </Section>

      {/* ---------- How it works ---------- */}
      <Section id="how-it-works" className="py-20 sm:py-28">
        <Reveal>
          <SectionHeading title="Your online shop in three simple steps." />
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
            sub="Shops and menus built with Izzy, across different kinds of businesses."
          />
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {SHOWCASE.map((s, i) => {
              const photo = s.data.links[0]?.image_urls?.[0] ?? s.data.avatar_url ?? "";
              const firstItemTitle = s.data.links[0]?.title;
              const photoAlt = firstItemTitle ? `${firstItemTitle} — ${s.data.display_name} (${s.label})` : `${s.data.display_name} — ${s.label}`;
              return (
                <Reveal key={s.label} delay={i * 90} className="h-full">
                  <Link to={s.demoPath} className="block h-full overflow-hidden rounded-3xl border border-border bg-card shadow-pin transition-transform duration-300 hover:-translate-y-1">
                    <img src={photo} alt={photoAlt} className="aspect-[4/3] w-full object-cover" />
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
          <p className="mx-auto mt-8 max-w-xl text-center text-lg leading-relaxed text-muted-foreground">
            <strong className="font-semibold text-foreground">Running a restaurant?</strong> Your Menu Card works without WhatsApp — customers save their order and show it at the counter.
          </p>
        </Reveal>
      </Section>

      {/* ---------- Pricing ---------- */}
      <Section id="pricing" className="py-20 sm:py-28">
        <Reveal>
          <div className="mx-auto max-w-3xl">
            <SectionHeading title="Simple, honest pricing." sub="Start free. Upgrade when you grow — cancel anytime. The same plans cover Shops and Menu Cards." />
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
            <h2 className="mx-auto max-w-2xl text-3xl font-black leading-tight tracking-tight sm:text-4xl">Your business deserves its own space.</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-white/85">Create your shop or menu card today — free to start, ready in minutes.</p>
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
