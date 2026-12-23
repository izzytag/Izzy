import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideList, GuideP, GuideRelated } from "@/components/GuideArticle";
import { articleJsonLd, breadcrumbJsonLd, faqPageJsonLd, seoHead } from "@/lib/seo";

const HERO_IMAGE = "https://izzytag.shop/examples/spice-cold-coffee-800.webp";

/** The "Common questions about cafe digital menus" Q&A rendered
 *  below, word for word, for FAQPage structured data. Keep the two
 *  in step. */
const CAFE_MENU_FAQS = [
  {
    q: "Do customers need an app to see the menu?",
    a: "No. The QR code opens your menu in the phone browser. Any smartphone camera can scan it.",
  },
  {
    q: "Can I change the menu every day?",
    a: "Yes. Add today's bake, remove a sold-out item, or change a price from your phone — the change is live immediately, and the same printed QR code keeps working.",
  },
  {
    q: "How do orders work?",
    a: "Customers save the items they want on the menu page and show the saved order — items and quantities — at the counter. Billing happens at your counter as usual. Menu mode on Izzy does not take orders on WhatsApp; it is built for in-cafe use.",
  },
  {
    q: "How much does a digital menu for a cafe cost?",
    a: "On Izzy's Free plan you upload unlimited items and customers see the first 5. Pro is ₹99/month in India ($1/month elsewhere) to show every item, all themes, and custom colours. There is no commission and no per-scan charge — see the pricing page for details.",
  },
] as const;

export const Route = createFileRoute("/guides/digital-menu-for-cafes")({
  head: () => ({
    ...seoHead({
      title: "Digital Menu for Cafes — QR Menu Card Guide | izzy",
      description:
        "How a digital menu for cafes works: customers scan the QR at the counter, see coffee and bakes with photos and prices, and save their order. Free to start.",
      path: "/guides/digital-menu-for-cafes",
      ogType: "article",
      articleSection: "Guides",
      ogTitle: "Digital Menu for Cafes — QR Menu Card Guide",
      ogDescription:
        "One QR code at the counter or on every table — customers scan and see your full cafe menu with photos and prices. Here is how a digital menu for cafes works and how to set one up.",
      ogImage: HERO_IMAGE,
      ogImageWidth: "1200",
      ogImageHeight: "1033",
      ogImageAlt: "Digital menu for cafes — cold coffee photo on a cafe menu card customers open by scanning a counter QR code",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "Digital Menu for Cafes — QR Menu Card Guide",
          description:
            "How a digital menu for cafes works: customers scan the QR at the counter, see coffee and bakes with photos and prices, and save their order. Free to start.",
          path: "/guides/digital-menu-for-cafes",
          image: HERO_IMAGE,
        }),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: "Digital Menu for Cafes — QR Menu Card Guide", path: "/guides/digital-menu-for-cafes" },
        ]),
      },
      {
        type: "application/ld+json",
        children: faqPageJsonLd(CAFE_MENU_FAQS),
      },
    ],
  }),
  component: DigitalMenuForCafes,
});

function DigitalMenuForCafes() {
  return (
    <GuideArticle
      title="Digital Menu for Cafes — QR Menu Card Guide"
      intro="A digital menu for cafes replaces the printed menu card with one QR code at the counter and on every table. The customer scans it with their phone camera and your full menu opens — coffee, cold drinks, cakes, and bakes, every item with a photo and a price. No app to download, no menu card to reprint when the day's special changes. This guide explains how a cafe menu works on a QR code, what customers see, and how to set one up for your cafe in about two minutes."
    >
      <img
        src="/examples/spice-cold-coffee-800.webp"
        width={1200}
        height={1033}
        alt="Digital menu for cafes — cold coffee photo on a cafe menu card customers open by scanning a counter QR code"
        fetchPriority="high"
        decoding="async"
        className="mt-6 w-full rounded-xl object-cover"
      />

      <GuideH2>How a digital menu works in a cafe</GuideH2>
      <GuideP>
        Cafes run on counter flow: customers order at the counter, pay, and collect or sit down. A digital menu fits
        that flow without changing it:
      </GuideP>
      <GuideList ordered>
        <li><strong>The customer scans the QR code</strong> at the counter or on the table with their phone camera. Your menu opens in the browser — there is no app to install and no sign-up.</li>
        <li><strong>They browse by category</strong> — Coffee, Cold Drinks, Bakery, Desserts — with a photo and a price on every item, including portion options where you offer them, such as a slice or a full cake.</li>
        <li><strong>They save their order.</strong> Customers add the items they want to a saved order on the page and show it at the counter. The saved order shows items and quantities only — no prices, no total — so billing stays at your counter, where taxes and discounts are handled correctly.</li>
      </GuideList>
      <GuideP>
        Because the QR always points to the same page, the printed code never goes out of date. When today's bake
        sells out or a new special goes on, you edit the menu on your phone and every scan shows the new version
        immediately.
      </GuideP>

      <GuideH2>Why cafes switch to a digital menu</GuideH2>
      <GuideList>
        <li><strong>Daily specials change in seconds.</strong> A cafe menu changes more than most — a new bake, a sold-out cake, a weekend special. With a printed menu card, every change means a new print run. With a digital menu, it is one edit.</li>
        <li><strong>Photos sell the bake.</strong> Customers choose cakes and pastries with their eyes. A photo of the actual slice on your counter does more than a name on a list — the reasons are covered in our guide on{" "}
          <Link
            to="/guides/what-happens-when-customers-see-photos-in-your-menu"
            className="font-semibold text-primary underline underline-offset-2"
          >
            what happens when customers see photos in your menu
          </Link>
          .
        </li>
        <li><strong>Faster counter decisions.</strong> Customers can browse the full menu while they wait in line, so by the time they reach the counter they know their order. The queue moves, and your staff answer fewer questions.</li>
        <li><strong>Your menu travels.</strong> The same link works outside your cafe — share it on Instagram, WhatsApp, and your Google listing so customers can see today's bakes before they visit.</li>
      </GuideList>

      <GuideH2>Create your cafe menu with Izzy in 2 minutes</GuideH2>
      <img
        src="/examples/chocolate-cake-800.webp"
        width={1920}
        height={1280}
        alt="Create a digital menu for your cafe — chocolate cake photo uploaded from a phone"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideList ordered>
        <li><strong>Create your free account.</strong> Sign up on izzytag.shop and choose <strong>Create a Menu Card</strong>. Pick the cafe category and enter your cafe name — no WhatsApp number is needed for a menu card.</li>
        <li><strong>Upload your item photos.</strong> Select up to 20 photos from your phone gallery — the same photos you already post on Instagram. Izzy AI drafts your menu from them: item names, descriptions, and categories such as Coffee, Bakery, and Desserts. The full walkthrough is in our guide to{" "}
          <Link
            to="/guides/menu-card-in-2-minutes-with-izzy-ai"
            className="font-semibold text-primary underline underline-offset-2"
          >
            creating your menu card in 2 minutes with Izzy AI
          </Link>
          .
        </li>
        <li><strong>Add prices and publish.</strong> Check each item, set your prices (including options such as slice and full cake), and press publish. Your menu is live at your own link.</li>
        <li><strong>Print your QR code.</strong> Download your QR code from the Table QR page in your dashboard and print it. A small stand of about A6 size (roughly 10 × 15 cm) works at the counter and on tables; keep one at the billing counter for takeaway customers who scan while they wait.</li>
      </GuideList>
      <GuideP>
        Want to see a finished menu first? Open the{" "}
        <Link to="/demo/spice-route" className="font-semibold text-primary underline underline-offset-2">
          Spice Route demo menu
        </Link>{" "}
        — a full menu with photos and prices on every item, exactly as your customers would see it after scanning.
      </GuideP>

      <GuideH2>Common questions about cafe digital menus</GuideH2>
      <GuideP>
        <strong>Do customers need an app to see the menu?</strong> No. The QR code opens your menu in the phone
        browser. Any smartphone camera can scan it.
      </GuideP>
      <GuideP>
        <strong>Can I change the menu every day?</strong> Yes. Add today's bake, remove a sold-out item, or change a
        price from your phone — the change is live immediately, and the same printed QR code keeps working.
      </GuideP>
      <GuideP>
        <strong>How do orders work?</strong> Customers save the items they want on the menu page and show the saved
        order — items and quantities — at the counter. Billing happens at your counter as usual. Menu mode on Izzy
        does not take orders on WhatsApp; it is built for in-cafe use.
      </GuideP>
      <GuideP>
        <strong>How much does a digital menu for a cafe cost?</strong> On Izzy's Free plan you upload unlimited items and customers see the first 5.
        Pro is ₹99/month in India ($1/month elsewhere) to show every item, all themes, and custom colours. There
        is no commission and no per-scan charge — see the{" "}
        <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
          pricing page
        </Link>{" "}
        for details.
      </GuideP>

      <GuideH2>Start your cafe menu today</GuideH2>
      <img
        src="/examples/sourdough-loaf-800.webp"
        width={1920}
        height={1280}
        alt="Cafe QR menu card — sourdough loaf on a digital menu opened from a counter QR code"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Create your free account at izzytag.shop, choose Menu Card, upload your item photos, and let Izzy AI draft
        the menu. Add prices, publish, and print your QR code. Your cafe has a digital menu in about two minutes —
        and every daily special after that takes seconds, not a print run. For the table-service version of this
        setup, read our guide on the{" "}
        <Link to="/guides/qr-menu-for-restaurants" className="font-semibold text-primary underline underline-offset-2">
          QR menu for restaurants in India
        </Link>
        .
      </GuideP>

      <GuideRelated
        links={[
          { to: "/guides/qr-menu-for-restaurants", label: "QR Menu for Restaurants in India — How It Works" },
          { to: "/guides/menu-card-in-2-minutes-with-izzy-ai", label: "Your Menu Card in 2 Minutes with Izzy AI" },
        ]}
      />
    </GuideArticle>
  );
}
