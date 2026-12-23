import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideList, GuideP, GuideRelated } from "@/components/GuideArticle";
import { articleJsonLd, breadcrumbJsonLd, seoHead } from "@/lib/seo";

const HERO_IMAGE = "https://izzytag.shop/examples/spice-butter-chicken-800.webp";

export const Route = createFileRoute("/guides/menu-card-in-2-minutes-with-izzy-ai")({
  head: () => ({
    ...seoHead({
      title: "Your Menu Card in 2 Minutes with Izzy AI — izzy guides",
      description:
        "Create a digital menu card for your restaurant in about two minutes: upload dish photos, let Izzy AI draft the menu, add prices, and print a QR code.",
      path: "/guides/menu-card-in-2-minutes-with-izzy-ai",
      ogType: "article",
      articleSection: "Guides",
      ogTitle: "Your Menu Card in 2 Minutes with Izzy AI",
      ogDescription:
        "Upload your dish photos and Izzy AI drafts your menu — names, descriptions and categories. Add prices, publish, and print your table QR code.",
      ogImage: HERO_IMAGE,
      ogImageWidth: "1200",
      ogImageHeight: "1200",
      ogImageAlt: "Digital menu card for a restaurant in India — butter chicken dish photo on an Izzy menu",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "Your Menu Card in 2 Minutes with Izzy AI",
          description:
            "Create a digital menu card for your restaurant in about two minutes: upload dish photos, let Izzy AI draft the menu, add prices, and print a QR code.",
          path: "/guides/menu-card-in-2-minutes-with-izzy-ai",
          image: HERO_IMAGE,
        }),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: "Your Menu Card in 2 Minutes with Izzy AI", path: "/guides/menu-card-in-2-minutes-with-izzy-ai" },
        ]),
      },
    ],
  }),
  component: MenuCardIn2Minutes,
});

function MenuCardIn2Minutes() {
  return (
    <GuideArticle
      title="Your Menu Card in 2 Minutes with Izzy AI"
      intro="Your menu changes. Prices change. New dishes arrive. But your printed menu card stays the same, and reprinting costs money every time. A digital menu card solves this — and with Izzy AI, setting one up takes about two minutes: upload your dish photos, add prices, and publish."
    >
      <img
        src="/examples/spice-butter-chicken-800.webp"
        width={1200}
        height={1200}
        alt="Digital menu card for a restaurant in India — butter chicken dish photo on an Izzy menu"
        fetchPriority="high"
        decoding="async"
        className="mt-6 w-full rounded-xl object-cover"
      />

      <GuideH2>The problem with paper menus</GuideH2>
      <GuideP>
        Most restaurants and cafes in India still run on paper menus or a PDF photo shared on WhatsApp — hard to
        read, impossible to update, and invisible on Google. Every price change means a new print run. Every new
        dish waits for the next one. A digital menu card removes that friction: one link, always current, readable
        on every customer's phone.
      </GuideP>

      <GuideH2>What Izzy AI does</GuideH2>
      <GuideP>
        Izzy AI looks at photos of your dishes and builds your menu for you. It groups the photos, writes the dish
        names, adds short descriptions, and places each dish in the right category — Starters, Main Course, Breads
        &amp; Rice, Desserts, Drinks. You only add the prices and press publish.
      </GuideP>

      <GuideH2>Step 1 — Create your free account (30 seconds)</GuideH2>
      <GuideP>
        Sign up on izzytag.shop and choose <strong>Create a Menu Card</strong>. Enter your restaurant name. No
        WhatsApp number is needed for a menu card.
      </GuideP>

      <GuideH2>Step 2 — Upload your dish photos (30 seconds)</GuideH2>
      <img
        src="/examples/spice-paneer-tikka-800.webp"
        width={527}
        height={703}
        alt="Upload dish photos from your phone — paneer tikka starter for a restaurant menu card"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Tap bulk upload and select up to 20 photos from your phone gallery — the same photos you already use on
        Instagram or Zomato. Two or three angles of the same dish are fine; the AI groups them into one dish.
      </GuideP>

      <GuideH2>Step 3 — Tap “Create my catalogue with AI” (under a minute)</GuideH2>
      <GuideP>
        The AI drafts your full menu: dish names, descriptions, and categories. Review each dish on its card.
        Change anything you like — the name, the description, or the category — and add your prices, including
        different prices for Half and Full portions.
      </GuideP>

      <GuideH2>Step 4 — Publish and print your QR (30 seconds)</GuideH2>
      <img
        src="/examples/spice-chicken-biryani-800.webp"
        width={1024}
        height={1024}
        alt="QR code menu for restaurants — chicken biryani on a published Izzy menu card"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Press publish. Your menu is live at your own link. Download your QR code from the dashboard, print it, and
        place it on every table. Customers scan and see your full menu with prices on their phone. Want to see a
        finished menu first? Open the{" "}
        <Link to="/demo/spice-route" className="font-semibold text-primary underline underline-offset-2">
          Spice Route demo menu
        </Link>{" "}
        — a North Indian kitchen menu built the same way.
      </GuideP>

      <GuideH2>Why restaurants choose a digital menu card</GuideH2>
      <GuideList>
        <li><strong>Update in seconds.</strong> Change a price or add a dish from your phone. No reprinting, no waiting.</li>
        <li><strong>Always readable.</strong> Clear photos, names, and prices on every customer's phone — no faded paper, no blurry PDF. Photos change what customers order; see{" "}
          <Link
            to="/guides/what-happens-when-customers-see-photos-in-your-menu"
            className="font-semibold text-primary underline underline-offset-2"
          >
            what happens when customers see photos in your menu
          </Link>
          .
        </li>
        <li><strong>Saved orders, no confusion.</strong> Customers save the dishes they want on the menu page and show the list at the counter. The saved order shows items and quantities only, so there is no confusion over prices and taxes at billing.</li>
        <li><strong>Found on Google.</strong> Your menu page can appear in search when people look for food near you.</li>
      </GuideList>

      <GuideH2>What it costs</GuideH2>
      <GuideP>
        Izzy is free to start — upload unlimited dishes, customers see the first 5. Pro is ₹99/month in India ($1/month elsewhere) to show every dish, all themes, and custom colours. No commission on orders — Izzy does not process order payments.
        See the full details on the{" "}
        <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
          pricing page
        </Link>
        .
      </GuideP>

      <GuideH2>Start now</GuideH2>
      <GuideP>
        Create your menu card today at izzytag.shop. Upload your photos, let Izzy AI draft the menu, add prices,
        and print your QR. Two minutes from photos to a live menu.
      </GuideP>

      <GuideRelated
        links={[
          { to: "/guides/why-restaurants-should-use-a-visual-menu", label: "Why Restaurants Use a QR Code Menu" },
          { to: "/guides/how-izzy-helps-your-business-grow", label: "How a Digital Menu Helps Your Restaurant Grow" },
        ]}
      />
    </GuideArticle>
  );
}
