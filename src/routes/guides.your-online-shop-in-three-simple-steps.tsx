import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideP } from "@/components/GuideArticle";
import { articleJsonLd, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/guides/your-online-shop-in-three-simple-steps")({
  head: () => ({
    ...seoHead({
      title: "Your online shop in three simple steps — izzy guides",
      description:
        "Set up your online shop in three simple steps: create your shop, add your products, and share your link to take orders on WhatsApp. Free to start.",
      path: "/guides/your-online-shop-in-three-simple-steps",
      ogTitle: "Your online shop in three simple steps",
      ogDescription:
        "Create your shop, add your products, and share your link to take orders on WhatsApp. Free to start.",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "Your online shop in three simple steps",
          description:
            "Set up your online shop in three simple steps: create your shop, add your products, and share your link to take orders on WhatsApp. Free to start.",
          path: "/guides/your-online-shop-in-three-simple-steps",
        }),
      },
    ],
  }),
  component: YourOnlineShopInThreeSimpleSteps,
});

function YourOnlineShopInThreeSimpleSteps() {
  return (
    <GuideArticle
      title="Your online shop in three simple steps"
      intro="You do not need a website to sell online. You do not need a developer, a laptop, or a monthly software bill. With Izzy, your online shop is one link: izzytag.shop/yourname. Your customers open it, see your products and prices, and order on WhatsApp. Here is how to set it up, in three steps."
    >
      <GuideH2>Step 1: Create your shop</GuideH2>
      <GuideP>
        Go to izzytag.shop and tap "Create your free shop". Sign up with your email, choose your
        shop name, and add your WhatsApp number. Your shop link is ready immediately:
        izzytag.shop/yourname. It is free to start, and the free plan includes up to 5 products.
      </GuideP>

      <GuideH2>Step 2: Add your products</GuideH2>
      <img
        src="/guides/how-to-sell-online-in-india-step1-catalogue.webp"
        alt="Add your products — photos and prices on your online shop"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Add each product with a photo, a name, and a price. Have many photos? Use "Upload photos
        in bulk": pick up to 20 photos at a time, and Izzy can draft the catalogue for you —
        product names and descriptions written for you to check and edit. You always set the price
        yourself. Nothing goes live until you publish it.
      </GuideP>

      <GuideH2>Step 3: Share your link and take orders</GuideH2>
      <img
        src="/guides/how-to-sell-online-in-india-step3-share-link.webp"
        alt="Share your shop link — Instagram bio, WhatsApp status and QR code"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Put your shop link in your Instagram bio, your WhatsApp status, and anywhere your
        customers already see you. When a customer taps "Order on WhatsApp", the order details come
        to you as a WhatsApp message. You confirm the order in chat, and the customer pays you
        directly — UPI or any method you prefer. Izzy never touches your money.
      </GuideP>

      <GuideH2>What it costs</GuideH2>
      <GuideP>
        Free: up to 5 products, ₹0. Pro: ₹99 per month in India ($1 per month outside India) for
        unlimited products. No commission on your sales, ever.
      </GuideP>

      <GuideH2>Start today</GuideH2>
      <GuideP>
        Your customers are already on WhatsApp and Instagram. Give them one link that shows
        everything you sell. Create your free shop at{" "}
        <Link to="/auth" className="font-semibold text-primary underline underline-offset-2">
          izzytag.shop
        </Link>
        .
      </GuideP>
    </GuideArticle>
  );
}
