import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideList, GuideP, GuideRelated } from "@/components/GuideArticle";
import { articleJsonLd, breadcrumbJsonLd, seoHead } from "@/lib/seo";

const HERO_IMAGE = "https://izzytag.shop/examples/chocolate-cake-800.webp";

export const Route = createFileRoute("/guides/how-izzy-helps-your-business-grow")({
  head: () => ({
    ...seoHead({
      title: "How a Digital Menu Helps Your Restaurant Grow — izzy guides",
      description:
        "One link with your products, photos and prices, orders on WhatsApp, and Google visibility. How Izzy helps small businesses in India grow — free to start.",
      path: "/guides/how-izzy-helps-your-business-grow",
      ogType: "article",
      articleSection: "Guides",
      ogTitle: "How a Digital Menu Helps Your Restaurant Grow",
      ogDescription:
        "One link for everything you sell, orders on WhatsApp, setup in minutes with Izzy AI, and visibility on Google. Free to start, no commission.",
      ogImage: HERO_IMAGE,
      ogImageWidth: "1920",
      ogImageHeight: "1280",
      ogImageAlt: "Grow your small business online in India — home baker's chocolate cake on an Izzy shop page",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "How a Digital Menu Helps Your Restaurant Grow",
          description:
            "One link with your products, photos and prices, orders on WhatsApp, and Google visibility. How Izzy helps small businesses in India grow — free to start.",
          path: "/guides/how-izzy-helps-your-business-grow",
          image: HERO_IMAGE,
        }),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: "How a Digital Menu Helps Your Restaurant Grow", path: "/guides/how-izzy-helps-your-business-grow" },
        ]),
      },
    ],
  }),
  component: HowIzzyHelpsGrow,
});

function HowIzzyHelpsGrow() {
  return (
    <GuideArticle
      title="How a Digital Menu Helps Your Restaurant Grow"
      intro="Your business deserves to be seen. Most small businesses in India — home bakers, handmade sellers, cafes, local stores — sell through Instagram posts and WhatsApp chats. It works, but it has a ceiling. Izzy gives your business one link with all your products or dishes, photos, and prices — ready to share anywhere."
    >
      <img
        src="/examples/chocolate-cake-800.webp"
        width={1920}
        height={1280}
        alt="Grow your small business online in India — home baker's chocolate cake on an Izzy shop page"
        fetchPriority="high"
        decoding="async"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Customers scroll past your posts. Prices get asked again and again in DMs. There is no single place where a
        new customer can see everything you sell. That is the ceiling — and it is exactly what one link removes.
      </GuideP>

      <GuideH2>Five ways Izzy grows your business</GuideH2>
      <GuideList ordered>
        <li><strong>One link for everything.</strong> Put your Izzy link in your Instagram bio, WhatsApp status, and Google profile. Every customer lands on one clean page with your full catalogue — no more sending photos and prices one by one.</li>
        <li><strong>Orders come to your WhatsApp.</strong> Customers pick products, choose sizes or portions, add them to a cart, and send the order straight to your WhatsApp. You confirm, they pay you directly. Izzy takes no commission on your orders.</li>
        <li><strong>Set up in minutes, not days.</strong> Upload your product photos and Izzy AI drafts your catalogue — names, descriptions, and categories done for you. Add prices, publish, and start sharing. No website designer, no technical skills. Restaurants can do the same with a menu card — see how to{" "}
          <Link
            to="/guides/menu-card-in-2-minutes-with-izzy-ai"
            className="font-semibold text-primary underline underline-offset-2"
          >
            create your menu card in 2 minutes with Izzy AI
          </Link>
          .
        </li>
        <li><strong>Found on Google.</strong> Your Izzy page is built to be found in search. When someone nearby searches for what you sell, your shop or menu can appear — free visibility that a chat thread can never give you.</li>
        <li><strong>Look professional from day one.</strong> Clean layouts, your colours, your QR code for packaging, counters, and tables. Customers trust a business that looks organised — and trust is what turns a first order into a regular customer. Photos do much of that work: read{" "}
          <Link
            to="/guides/what-happens-when-customers-see-photos-in-your-menu"
            className="font-semibold text-primary underline underline-offset-2"
          >
            what happens when customers see photos in your menu
          </Link>
          .
        </li>
      </GuideList>

      <GuideH2>Built for how India sells</GuideH2>
      <img
        src="/examples/sourdough-loaf-800.webp"
        width={1920}
        height={1280}
        alt="Online shop for small business — sourdough loaf product photo with price on one link"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Izzy is made for businesses that sell on Instagram and WhatsApp: home bakers taking cake orders, handmade
        sellers shipping across India, restaurants that want a digital menu card on every table. Free to start — upload unlimited products or dishes, customers see the first 5. Pro is ₹99/month in India ($1/month elsewhere) to show every item, all themes, and
        custom colours — see the{" "}
        <Link to="/pricing" className="font-semibold text-primary underline underline-offset-2">
          pricing page
        </Link>{" "}
        for details. Running a restaurant? See the{" "}
        <Link to="/demo/spice-route" className="font-semibold text-primary underline underline-offset-2">
          Spice Route demo menu
        </Link>{" "}
        to see what your customers would see.
      </GuideP>

      <GuideH2>Your next customer is already looking</GuideH2>
      <img
        src="/examples/handmade-candle-800.webp"
        width={1600}
        height={1600}
        alt="Sell on WhatsApp in India — handmade candle listed with photo and price on an Izzy shop"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Every day, people near you search for cakes, gifts, food, and local products. Izzy makes sure they find you —
        and that finding you turns into an order. Create your free page today at izzytag.shop.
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
