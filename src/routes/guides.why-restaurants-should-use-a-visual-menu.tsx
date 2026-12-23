import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideList, GuideP, GuideRelated } from "@/components/GuideArticle";
import { articleJsonLd, breadcrumbJsonLd, seoHead } from "@/lib/seo";

const HERO_IMAGE = "https://izzytag.shop/examples/spice-paneer-butter-masala-800.webp";

export const Route = createFileRoute("/guides/why-restaurants-should-use-a-visual-menu")({
  head: () => ({
    ...seoHead({
      title: "Why Restaurants Use a QR Code Menu — izzy guides",
      description:
        "A visual menu with dish photos sells more, answers questions faster, and updates in seconds. Why restaurants should switch — and how to start free.",
      path: "/guides/why-restaurants-should-use-a-visual-menu",
      ogType: "article",
      articleSection: "Guides",
      ogTitle: "Why Restaurants Use a QR Code Menu",
      ogDescription:
        "Customers order dishes they can see. A visual menu grows orders, speeds up service, and updates in seconds — here is how it works.",
      ogImage: HERO_IMAGE,
      ogImageWidth: "1024",
      ogImageHeight: "1024",
      ogImageAlt: "Visual menu for restaurants — paneer butter masala dish photo on a digital menu card",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "Why Restaurants Use a QR Code Menu",
          description:
            "A visual menu with dish photos sells more, answers questions faster, and updates in seconds. Why restaurants should switch — and how to start free.",
          path: "/guides/why-restaurants-should-use-a-visual-menu",
          image: HERO_IMAGE,
        }),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: "Why Restaurants Use a QR Code Menu", path: "/guides/why-restaurants-should-use-a-visual-menu" },
        ]),
      },
    ],
  }),
  component: WhyVisualMenu,
});

function WhyVisualMenu() {
  return (
    <GuideArticle
      title="Why Restaurants Use a QR Code Menu"
      intro="People eat with their eyes first. A customer decides what to order in the first few seconds of seeing your menu. A plain list of names and prices gives them nothing to imagine. A visual menu — every dish with a clear photo, a short description, and the price — lets them see the food before it reaches the table."
    >
      <img
        src="/examples/spice-paneer-butter-masala-800.webp"
        width={1024}
        height={1024}
        alt="Visual menu for restaurants — paneer butter masala dish photo on a digital menu card"
        fetchPriority="high"
        decoding="async"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        That one difference changes behaviour. Customers order dishes they can see. They try new items instead of
        the same safe choice. And they remember your restaurant by the dishes they saw, not just the ones they ate.
      </GuideP>

      <GuideH2>What a visual menu does for your business</GuideH2>
      <GuideList ordered>
        <li><strong>Bigger orders.</strong> When customers see the food, they add more to the order — a starter they had not planned, a dessert they spotted while scrolling. Visual menus sell the second and third item on the table.</li>
        <li><strong>Fewer questions, faster service.</strong> Photos answer the questions staff hear all day: “How big is the portion?” “What does this look like?” “Is it spicy?” Customers decide faster, tables turn faster, and your team spends time serving instead of explaining.</li>
        <li><strong>New dishes actually sell.</strong> A new dish written as one line on a paper menu gets ignored. The same dish with a good photo gets tried in its first week. A visual menu is how you launch specials without printing anything.</li>
        <li><strong>Updates in seconds.</strong> Sold out? Price changed? Seasonal dish added? On a digital visual menu you change it from your phone and every table sees the new menu immediately. No reprinting, no stickers over old prices.</li>
        <li><strong>Your menu works outside your restaurant.</strong> A printed menu never leaves the table. A digital menu has a link — share it on Instagram, WhatsApp, and Google. Customers browse your dishes before they visit, and your page can appear in Google search when people nearby look for food. It is one of the ways{" "}
          <Link
            to="/guides/how-izzy-helps-your-business-grow"
            className="font-semibold text-primary underline underline-offset-2"
          >
            Izzy helps your business grow
          </Link>
          .
        </li>
        <li><strong>A professional first impression.</strong> A clean visual menu tells customers your kitchen is organised and proud of its food. For a small restaurant or cafe competing with big chains, that impression is worth more than any advertisement.</li>
      </GuideList>

      <GuideH2>Visual menu, zero photography budget</GuideH2>
      <img
        src="/examples/spice-dal-makhani-800.webp"
        width={1000}
        height={1000}
        alt="QR menu for restaurants in India — dal makhani photo taken on a phone for a visual menu"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        You do not need a photographer. The photos already on your phone — the ones you post on Instagram — are
        enough. With Izzy, you upload up to 20 dish photos, and Izzy AI drafts your menu for you: dish names,
        descriptions, and categories (Starters, Main Course, Breads &amp; Rice, Desserts, Drinks). You add prices,
        including Half and Full portions, and publish. Your QR code for the tables is ready in the dashboard. The
        full step-by-step is in our guide to{" "}
        <Link
          to="/guides/menu-card-in-2-minutes-with-izzy-ai"
          className="font-semibold text-primary underline underline-offset-2"
        >
          creating your menu card in 2 minutes with Izzy AI
        </Link>
        . Want to see one first? Open the{" "}
        <Link to="/demo/spice-route" className="font-semibold text-primary underline underline-offset-2">
          Spice Route demo menu
        </Link>{" "}
        — a North Indian kitchen menu with photos on every dish.
      </GuideP>

      <GuideH2>Start today</GuideH2>
      <img
        src="/examples/spice-gulab-jamun-800.webp"
        width={500}
        height={500}
        alt="Restaurant menu design — gulab jamun dessert photo on a visual digital menu"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        On Izzy's Free plan you upload unlimited dishes and customers see the first 5. Pro is ₹99/month in India ($1/month elsewhere) to show every dish,
        all themes, and custom colours — see the{" "}
        <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
          pricing page
        </Link>{" "}
        for details. Create your visual menu at izzytag.shop, print your QR, and let your food sell itself.
      </GuideP>

      <GuideRelated
        links={[
          { to: "/guides/menu-card-in-2-minutes-with-izzy-ai", label: "Your Menu Card in 2 Minutes with Izzy AI" },
          { to: "/guides/what-happens-when-customers-see-photos-in-your-menu", label: "What Happens When Customers See Photos in Your Menu" },
        ]}
      />
    </GuideArticle>
  );
}
