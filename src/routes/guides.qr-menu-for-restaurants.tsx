import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideList, GuideP, GuideRelated } from "@/components/GuideArticle";
import { articleJsonLd, breadcrumbJsonLd, faqPageJsonLd, seoHead } from "@/lib/seo";

const HERO_IMAGE = "https://izzytag.shop/examples/spice-veg-biryani-800.webp";

/** The "Common questions about QR menus" Q&A rendered below, word
 *  for word, for FAQPage structured data. Keep the two in step. */
const QR_MENU_FAQS = [
  {
    q: "Do customers need an app to see a QR menu?",
    a: "No. The QR code opens your menu in the phone browser. Any smartphone camera can scan it.",
  },
  {
    q: "What if a customer has no smartphone or prefers paper?",
    a: "Keep one printed menu at the counter as a backup. The QR menu serves most tables; the paper copy covers the rest.",
  },
  {
    q: "Does the QR code change when I update my menu?",
    a: "No. The QR always points to your menu page, so the same printed code keeps working after every price change or new dish. You print it once.",
  },
  {
    q: "How do orders work with a QR menu?",
    a: "Customers save the dishes they want on the menu page and show the saved order — items and quantities — at the counter or to your staff. Billing happens at your counter as usual. Menu mode on Izzy does not take orders on WhatsApp; it is built for in-restaurant use.",
  },
  {
    q: "How much does a QR menu cost?",
    a: "On Izzy's Free plan you upload unlimited dishes and customers see the first 5. Pro is ₹99/month in India ($1/month elsewhere) to show every dish, all themes, and custom colours. There is no commission and no per-scan charge — see the pricing page for details.",
  },
] as const;

export const Route = createFileRoute("/guides/qr-menu-for-restaurants")({
  head: () => ({
    ...seoHead({
      title: "QR Menu for Restaurants in India — How It Works | izzy",
      description:
        "How a QR menu for restaurants works in India: customers scan, see dishes with photos and prices, and save their order. Set yours up free in 2 minutes.",
      path: "/guides/qr-menu-for-restaurants",
      ogType: "article",
      articleSection: "Guides",
      ogTitle: "QR Menu for Restaurants in India — How It Works",
      ogDescription:
        "Customers scan the QR on the table and see your full menu with photos and prices — no app, no printed menu. Here is how a QR menu works and how to set one up.",
      ogImage: HERO_IMAGE,
      ogImageWidth: "960",
      ogImageHeight: "1200",
      ogImageAlt: "QR menu for restaurants in India — veg biryani dish photo on a digital menu customers open by scanning a table QR code",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "QR Menu for Restaurants in India — How It Works",
          description:
            "How a QR menu for restaurants works in India: customers scan, see dishes with photos and prices, and save their order. Set yours up free in 2 minutes.",
          path: "/guides/qr-menu-for-restaurants",
          image: HERO_IMAGE,
        }),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: "QR Menu for Restaurants in India — How It Works", path: "/guides/qr-menu-for-restaurants" },
        ]),
      },
      {
        type: "application/ld+json",
        children: faqPageJsonLd(QR_MENU_FAQS),
      },
    ],
  }),
  component: QrMenuForRestaurants,
});

function QrMenuForRestaurants() {
  return (
    <GuideArticle
      title="QR Menu for Restaurants in India — How It Works"
      intro="A QR menu for restaurants replaces the printed menu card with one QR code on every table. The customer scans it with their phone camera and your full menu opens — every dish with a photo and a price. No app to download, no menu card to reprint when a price changes. This guide explains how a QR menu works, what customers see, and how to set one up for your restaurant in about two minutes."
    >
      <img
        src="/examples/spice-veg-biryani-800.webp"
        width={960}
        height={1200}
        alt="QR menu for restaurants in India — veg biryani dish photo on a digital menu customers open by scanning a table QR code"
        fetchPriority="high"
        decoding="async"
        className="mt-6 w-full rounded-xl object-cover"
      />

      <GuideH2>How a QR menu works</GuideH2>
      <GuideP>
        A QR menu is a normal web page with your dishes on it. The QR code is simply a shortcut to that page. The
        flow at the table is short:
      </GuideP>
      <GuideList ordered>
        <li><strong>The customer scans the QR code</strong> on the table with their phone camera. Your menu opens in the browser — there is no app to install and no sign-up.</li>
        <li><strong>They browse your dishes</strong> by category — Starters, Main Course, Breads &amp; Rice, Desserts, Drinks — with a photo and a price on every dish, including Half and Full portion prices where you offer them.</li>
        <li><strong>They save their order.</strong> Customers add the dishes they want to a saved order on the page and show it at the counter or to your staff. The saved order shows items and quantities only — no prices, no total — so billing stays at your counter, where taxes and discounts are handled correctly.</li>
      </GuideList>
      <GuideP>
        The menu page itself is contactless: customers read it on their own phone instead of passing a printed card
        from table to table. And because the QR always points to the same page, the printed code never goes out of
        date — you update the menu, and every table sees the new version immediately.
      </GuideP>

      <GuideH2>Why restaurants in India are switching to QR menus</GuideH2>
      <GuideList>
        <li><strong>No reprinting.</strong> A price change, a sold-out dish, or a new special is one edit on your phone. With a printed menu card, every change means a new print run.</li>
        <li><strong>Photos sell the dish.</strong> A printed list gives customers names and prices. A QR menu gives them the food itself. Restaurants find that customers try new dishes when they can see them — the reasons are covered in our guide on{" "}
          <Link
            to="/guides/why-restaurants-should-use-a-visual-menu"
            className="font-semibold text-primary underline underline-offset-2"
          >
            why restaurants use a QR code menu
          </Link>
          .
        </li>
        <li><strong>Faster decisions, fewer questions.</strong> Portion size, ingredients, and what a dish looks like are answered by the photo and description on the page, so staff spend less time explaining and more time serving.</li>
        <li><strong>Your menu travels.</strong> The same link works outside your restaurant — share it on Instagram, WhatsApp, and your Google listing so customers can browse before they visit.</li>
      </GuideList>

      <GuideH2>Set up your QR menu with Izzy in 2 minutes</GuideH2>
      <img
        src="/examples/spice-chicken-65-800.webp"
        width={1200}
        height={900}
        alt="Set up a QR code menu for your restaurant — chicken 65 starter photo uploaded from a phone"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideList ordered>
        <li><strong>Create your free account.</strong> Sign up on izzytag.shop and choose <strong>Create a Menu Card</strong>. Enter your restaurant name — no WhatsApp number is needed for a menu card.</li>
        <li><strong>Upload your dish photos.</strong> Select up to 20 photos from your phone gallery — the same photos you already post on Instagram. Izzy AI drafts your menu from them: dish names, descriptions, and categories. The full walkthrough is in our guide to{" "}
          <Link
            to="/guides/menu-card-in-2-minutes-with-izzy-ai"
            className="font-semibold text-primary underline underline-offset-2"
          >
            creating your menu card in 2 minutes with Izzy AI
          </Link>
          .
        </li>
        <li><strong>Add prices and publish.</strong> Check each dish, set your prices (including Half and Full portions), and press publish. Your menu is live at your own link.</li>
        <li><strong>Print your table QR.</strong> Download your QR code from the Table QR page in your dashboard and print it. A table tent or stand of about A6 size (roughly 10 × 15 cm) works well on tables; a slightly larger A5 stand suits the counter. Keep one spare printout at the billing counter for customers who prefer to scan there.</li>
      </GuideList>
      <GuideP>
        Want to see a finished QR menu first? Open the{" "}
        <Link to="/demo/spice-route" className="font-semibold text-primary underline underline-offset-2">
          Spice Route demo menu
        </Link>{" "}
        — a North Indian kitchen menu with photos and prices on every dish, exactly as your customers would see it
        after scanning.
      </GuideP>

      <GuideH2>Common questions about QR menus</GuideH2>
      <GuideP>
        <strong>Do customers need an app to see a QR menu?</strong> No. The QR code opens your menu in the phone
        browser. Any smartphone camera can scan it.
      </GuideP>
      <GuideP>
        <strong>What if a customer has no smartphone or prefers paper?</strong> Keep one printed menu at the counter
        as a backup. The QR menu serves most tables; the paper copy covers the rest.
      </GuideP>
      <GuideP>
        <strong>Does the QR code change when I update my menu?</strong> No. The QR always points to your menu page,
        so the same printed code keeps working after every price change or new dish. You print it once.
      </GuideP>
      <GuideP>
        <strong>How do orders work with a QR menu?</strong> Customers save the dishes they want on the menu page and
        show the saved order — items and quantities — at the counter or to your staff. Billing happens at your
        counter as usual. Menu mode on Izzy does not take orders on WhatsApp; it is built for in-restaurant use.
      </GuideP>
      <GuideP>
        <strong>How much does a QR menu cost?</strong> On Izzy's Free plan you upload unlimited dishes and customers see the first 5. Pro is
        ₹99/month in India ($1/month elsewhere) to show every dish, all themes, and custom colours. There is no
        commission and no per-scan charge — see the{" "}
        <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
          pricing page
        </Link>{" "}
        for details.
      </GuideP>

      <GuideH2>Start your QR menu today</GuideH2>
      <img
        src="/examples/spice-garlic-naan-800.webp"
        width={500}
        height={500}
        alt="Restaurant QR menu in India — garlic naan on a digital menu card opened from a table QR code"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Create your free account at izzytag.shop, choose Menu Card, upload your dish photos, and let Izzy AI draft
        the menu. Add prices, publish, and print your table QR. Your restaurant has a QR menu in about two minutes —
        and every price change after that takes seconds, not a print run.
      </GuideP>

      <GuideRelated
        links={[
          { to: "/guides/menu-card-in-2-minutes-with-izzy-ai", label: "Your Menu Card in 2 Minutes with Izzy AI" },
          { to: "/guides/why-restaurants-should-use-a-visual-menu", label: "Why Restaurants Use a QR Code Menu" },
        ]}
      />
    </GuideArticle>
  );
}
