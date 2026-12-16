import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideList, GuideP, GuideRelated } from "@/components/GuideArticle";
import { articleJsonLd, breadcrumbJsonLd, seoHead } from "@/lib/seo";

const HERO_IMAGE = "https://izzytag.shop/examples/spice-chicken-65-800.webp";

export const Route = createFileRoute("/guides/what-happens-when-customers-see-photos-in-your-menu")({
  head: () => ({
    ...seoHead({
      title: "What Happens When Customers See Menu Photos — izzy guides",
      description:
        "Customers order what they can see. What changes when your menu has dish photos — bigger orders, faster decisions, and new dishes that actually sell.",
      path: "/guides/what-happens-when-customers-see-photos-in-your-menu",
      ogType: "article",
      articleSection: "Guides",
      ogTitle: "What Happens When Customers See Photos in Your Menu",
      ogDescription:
        "The first three seconds decide the order. How dish photos change what customers notice, remember, and order from your menu.",
      ogImage: HERO_IMAGE,
      ogImageWidth: "1200",
      ogImageHeight: "900",
      ogImageAlt: "Why menu photos increase sales — chicken 65 starter photo customers notice first",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "What Happens When Customers See Photos in Your Menu",
          description:
            "Customers order what they can see. What changes when your menu has dish photos — bigger orders, faster decisions, and new dishes that actually sell.",
          path: "/guides/what-happens-when-customers-see-photos-in-your-menu",
          image: HERO_IMAGE,
        }),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: "What Happens When Customers See Photos in Your Menu", path: "/guides/what-happens-when-customers-see-photos-in-your-menu" },
        ]),
      },
    ],
  }),
  component: MenuPhotosEffect,
});

function MenuPhotosEffect() {
  return (
    <GuideArticle
      title="What Happens When Customers See Photos in Your Menu"
      intro="The first three seconds decide the order. When a customer opens your menu, they do not read it like a book — they scan. Their eyes jump from image to image, and the dishes with photos are the ones that get noticed, remembered, and ordered."
    >
      <img
        src="/examples/spice-chicken-65-800.webp"
        width={1200}
        height={900}
        alt="Why menu photos increase sales — chicken 65 starter photo customers notice first"
        fetchPriority="high"
        decoding="async"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        A menu without photos asks the customer to imagine your food. A menu with photos shows it. Imagination is
        work; seeing is instant.
      </GuideP>

      <GuideH2>What changes when photos appear</GuideH2>
      <GuideList>
        <li><strong>Customers order what they can see.</strong> A dish with a clear photo feels real and safe to try. The same dish as one line of text feels like a risk. Photos turn “maybe” into “that one.”</li>
        <li><strong>New and special dishes get discovered.</strong> Your chef's special cannot compete as plain text next to familiar favourites. With a photo, it stops the scroll — and gets its first orders in week one.</li>
        <li><strong>Portions and value become obvious.</strong> Customers constantly wonder: how big is it, what comes with it, is it worth the price? A photo answers all three at once. Fewer doubts mean faster decisions and fewer questions for your staff.</li>
        <li><strong>The order grows.</strong> While browsing photos, customers spot the starter, the side, and the dessert they were not planning to order. A visual menu sells the second item on the table — the one a text menu never mentions.</li>
        <li><strong>Your restaurant becomes memorable.</strong> People remember pictures, not price lists. A customer who saw your dishes clearly can describe your restaurant to friends — and comes back for the dish they saw but did not try.</li>
      </GuideList>

      <GuideH2>Good photos are already in your pocket</GuideH2>
      <img
        src="/examples/spice-masala-papad-800.webp"
        width={1200}
        height={1800}
        alt="Food photos menu psychology — masala papad close-up phone photo on a digital menu"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        You do not need a studio shoot. Bright, close-up phone photos of your real dishes work — the same photos you
        post on Instagram. On Izzy, you upload up to 20 dish photos and Izzy AI drafts your menu with names,
        descriptions, and categories. Add prices, publish, and print your table QR. The full setup takes about two
        minutes — see{" "}
        <Link
          to="/guides/menu-card-in-2-minutes-with-izzy-ai"
          className="font-semibold text-primary underline underline-offset-2"
        >
          how to create your menu card in 2 minutes with Izzy AI
        </Link>
        , or open the{" "}
        <Link to="/demo/spice-route" className="font-semibold text-primary underline underline-offset-2">
          Spice Route demo menu
        </Link>{" "}
        to see photos at work on every dish. For the business case behind all of this, read{" "}
        <Link
          to="/guides/why-restaurants-should-use-a-visual-menu"
          className="font-semibold text-primary underline underline-offset-2"
        >
          why every restaurant should use a visual menu
        </Link>
        .
      </GuideP>

      <GuideH2>Give your food the menu it deserves</GuideH2>
      <img
        src="/examples/spice-brownie-ice-cream-800.webp"
        width={900}
        height={541}
        alt="Visual menu benefits — brownie with ice cream dessert photo that sells the second item"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Your dishes already look good. Your menu should show it. Create your visual menu free at izzytag.shop — 5
        dishes free, Pro ₹99/month in India ($1/month elsewhere) for unlimited dishes. Details are on the{" "}
        <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
          pricing page
        </Link>
        , and if you also sell products, see{" "}
        <Link
          to="/guides/how-izzy-helps-your-business-grow"
          className="font-semibold text-primary underline underline-offset-2"
        >
          how Izzy helps your business grow
        </Link>
        .
      </GuideP>

      <GuideRelated
        links={[
          { to: "/guides/why-restaurants-should-use-a-visual-menu", label: "Why Restaurants Use a QR Code Menu" },
          { to: "/guides/menu-card-in-2-minutes-with-izzy-ai", label: "Your Menu Card in 2 Minutes with Izzy AI" },
        ]}
      />
    </GuideArticle>
  );
}
