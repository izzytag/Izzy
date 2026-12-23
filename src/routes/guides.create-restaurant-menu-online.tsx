import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideList, GuideP, GuideRelated } from "@/components/GuideArticle";
import { articleJsonLd, breadcrumbJsonLd, faqPageJsonLd, seoHead } from "@/lib/seo";

const HERO_IMAGE = "https://izzytag.shop/examples/spice-butter-chicken-800.webp";

/** The "Common questions about creating a digital menu" Q&A rendered
 *  below, word for word, for FAQPage structured data. Keep the two
 *  in step. */
const CREATE_MENU_FAQS = [
  {
    q: "Is it really free?",
    a: "Yes — on the Free plan you upload unlimited dishes and customers see the first 5 with your QR code included. Pro is ₹99/month in India ($1/month elsewhere) to show every dish, all themes, and custom colours. There is no commission and no per-scan charge — see the pricing page for details.",
  },
  {
    q: "What if I have no good dish photos?",
    a: "Start with the photos you have — a clear phone photo of the actual dish beats a stock photo. You can replace any photo later without changing your menu link or QR code.",
  },
  {
    q: "Can I change prices later?",
    a: "Yes. Edit any price, dish, or photo from your phone and the change is live immediately. The printed QR code never changes, so you print it once.",
  },
  {
    q: "Does the digital menu take orders online?",
    a: "In menu mode, customers save their order on the menu page — items and quantities only, with no prices or total — and show it at your counter or to your staff. Menu mode does not take orders on WhatsApp; it is built for in-restaurant use. Want to see a finished menu first? Open the Spice Route demo menu.",
  },
] as const;

export const Route = createFileRoute("/guides/create-restaurant-menu-online")({
  head: () => ({
    ...seoHead({
      title: "How to Create a Digital Menu for Free | izzy",
      description:
        "How to create a digital menu for free, step by step: upload dish photos, let AI draft the menu, add prices, publish, print your table QR. No app, no website.",
      path: "/guides/create-restaurant-menu-online",
      ogType: "article",
      articleSection: "Guides",
      ogTitle: "How to Create a Digital Menu for Free",
      ogDescription:
        "Create a restaurant menu online from your dish photos — AI drafts the names and descriptions, you add prices and publish. Step-by-step guide, free to start.",
      ogImage: HERO_IMAGE,
      ogImageWidth: "1200",
      ogImageHeight: "1200",
      ogImageAlt: "How to create a digital menu for free — butter chicken dish photo on an online restaurant menu",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "How to Create a Digital Menu for Free",
          description:
            "How to create a digital menu for free, step by step: upload dish photos, let AI draft the menu, add prices, publish, print your table QR. No app, no website.",
          path: "/guides/create-restaurant-menu-online",
          image: HERO_IMAGE,
        }),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: "How to Create a Digital Menu for Free", path: "/guides/create-restaurant-menu-online" },
        ]),
      },
      {
        type: "application/ld+json",
        children: faqPageJsonLd(CREATE_MENU_FAQS),
      },
    ],
  }),
  component: CreateRestaurantMenuOnline,
});

function CreateRestaurantMenuOnline() {
  return (
    <GuideArticle
      title="How to Create a Digital Menu for Free"
      intro="Creating a digital menu used to mean hiring a designer, building a website, or paying for a PDF that goes out of date with the next price change. Today you can create a restaurant menu online from the dish photos already on your phone: upload the photos, let AI draft the menu, add your prices, publish, and print one QR code for every table. This guide walks through each step. It takes about two minutes, and it is free to start."
    >
      <img
        src="/examples/spice-butter-chicken-800.webp"
        width={1200}
        height={1200}
        alt="How to create a digital menu for free — butter chicken dish photo on an online restaurant menu"
        fetchPriority="high"
        decoding="async"
        className="mt-6 w-full rounded-xl object-cover"
      />

      <GuideH2>What you need before you start</GuideH2>
      <GuideList>
        <li><strong>Photos of your dishes.</strong> The photos you already take for Instagram or WhatsApp work. One clear photo per dish is enough — up to 20 photos in one upload, with up to 4 photos per dish.</li>
        <li><strong>Your price list.</strong> Current prices for every dish, including portion prices such as Half and Full where you offer them.</li>
        <li><strong>Your restaurant name.</strong> That is all. No website, no designer, and no WhatsApp number are needed for a menu card.</li>
      </GuideList>

      <GuideH2>Step 1 — Create your free account</GuideH2>
      <GuideP>
        Sign up on izzytag.shop with your email or Google account. When asked what you are creating, choose{" "}
        <strong>Create a Menu Card</strong>, pick your business category — Restaurant, Cafe, Cloud Kitchen, Bakery
        &amp; Desserts, or Fast Food — and enter your restaurant name. Your menu page gets its own link, ready to
        share.
      </GuideP>

      <GuideH2>Step 2 — Upload your dish photos</GuideH2>
      <GuideP>
        In your dashboard, choose <strong>Create my catalogue with AI</strong> and select your dish photos from your
        phone gallery — up to 20 photos at a time. You do not need to name or sort anything first. If you prefer to
        add dishes one by one, you can do that too; the AI route is simply faster.
      </GuideP>

      <GuideH2>Step 3 — Let AI draft the menu</GuideH2>
      <img
        src="/examples/spice-paneer-tikka-800.webp"
        width={527}
        height={703}
        alt="Create a restaurant menu online — paneer tikka photo turned into a menu draft by AI"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Izzy AI reads your photos and drafts the menu for you: it groups the photos by dish, writes a name and a
        short description for each dish, and places dishes into categories such as Starters, Main Course, Breads
        &amp; Rice, Desserts, and Drinks. The draft is fully editable — correct any name, rewrite any description,
        or move a dish to another category before you publish. The deeper walkthrough is in our guide to{" "}
        <Link
          to="/guides/menu-card-in-2-minutes-with-izzy-ai"
          className="font-semibold text-primary underline underline-offset-2"
        >
          creating your menu card in 2 minutes with Izzy AI
        </Link>
        .
      </GuideP>

      <GuideH2>Step 4 — Add prices and publish</GuideH2>
      <GuideList>
        <li><strong>Set the price on every dish.</strong> Prices are always entered by you — AI never invents a price.</li>
        <li><strong>Add portion options where needed.</strong> Half and Full, or pieces such as 2 and 4, each with its own price. Customers see the starting price on the menu and the exact price for the portion they choose.</li>
        <li><strong>Press publish.</strong> Your menu is live at your link. Open it on your phone to see exactly what customers will see.</li>
      </GuideList>

      <GuideH2>Step 5 — Print your table QR code</GuideH2>
      <GuideP>
        Download your QR code from the Table QR page in your dashboard and print it — a table tent or stand of about
        A6 size (roughly 10 × 15 cm) works well on tables. Customers scan it with their phone camera and your menu
        opens in the browser: no app, no sign-up. They browse dishes with photos and prices, save the items they
        want, and show the saved order — items and quantities — at the counter or to your staff. Billing stays at
        your counter. How the table flow works in detail is covered in our guide on the{" "}
        <Link to="/guides/qr-menu-for-restaurants" className="font-semibold text-primary underline underline-offset-2">
          QR menu for restaurants in India
        </Link>
        .
      </GuideP>

      <GuideH2>Common questions about creating a digital menu</GuideH2>
      <GuideP>
        <strong>Is it really free?</strong> Yes — on the Free plan you upload unlimited dishes and customers see the first 5 with your QR code included.
        Pro is ₹99/month in India ($1/month elsewhere) to show every dish, all themes, and custom colours. There
        is no commission and no per-scan charge — see the{" "}
        <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
          pricing page
        </Link>{" "}
        for details.
      </GuideP>
      <GuideP>
        <strong>What if I have no good dish photos?</strong> Start with the photos you have — a clear phone photo of
        the actual dish beats a stock photo. You can replace any photo later without changing your menu link or QR
        code.
      </GuideP>
      <GuideP>
        <strong>Can I change prices later?</strong> Yes. Edit any price, dish, or photo from your phone and the
        change is live immediately. The printed QR code never changes, so you print it once.
      </GuideP>
      <GuideP>
        <strong>Does the digital menu take orders online?</strong> In menu mode, customers save their order on the
        menu page — items and quantities only, with no prices or total — and show it at your counter or to your
        staff. Menu mode does not take orders on WhatsApp; it is built for in-restaurant use. Want to see a finished
        menu first? Open the{" "}
        <Link to="/demo/spice-route" className="font-semibold text-primary underline underline-offset-2">
          Spice Route demo menu
        </Link>
        .
      </GuideP>

      <GuideH2>Create your digital menu now</GuideH2>
      <img
        src="/examples/spice-chicken-biryani-800.webp"
        width={1024}
        height={1024}
        alt="Digital menu created online for free — chicken biryani with Half and Full portion prices"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Create your free account at izzytag.shop, choose Menu Card, upload your dish photos, and let Izzy AI draft
        the menu. Add prices, publish, and print your table QR. Your restaurant menu is online in about two minutes
        — and every update after that takes seconds, not a print run.
      </GuideP>

      <GuideRelated
        links={[
          { to: "/guides/qr-menu-for-restaurants", label: "QR Menu for Restaurants in India — How It Works" },
          { to: "/guides/digital-menu-for-cafes", label: "Digital Menu for Cafes — QR Menu Card Guide" },
        ]}
      />
    </GuideArticle>
  );
}
