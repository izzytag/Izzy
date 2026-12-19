import { createFileRoute, Link } from "@tanstack/react-router";
import { GuideArticle, GuideH2, GuideList, GuideP, GuideRelated, GuideTable } from "@/components/GuideArticle";
import { articleJsonLd, breadcrumbJsonLd, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/guides/how-to-sell-online-in-india")({
  head: () => ({
    ...seoHead({
      title: "How to Sell Online in India — Small Business Guide | izzy",
      description:
        "Learn how to sell online in India: one shop link with products and prices, orders on WhatsApp, and sharing your link where customers already are.",
      path: "/guides/how-to-sell-online-in-india",
      ogType: "article",
      articleSection: "Guides",
      ogTitle: "How to Sell Online in India",
      ogDescription:
        "Learn how to sell online in India: one shop link with products and prices, orders on WhatsApp, and sharing your link where customers already are.",
      ogImage: "https://izzytag.shop/guides/how-to-sell-online-in-india-hero-800.webp",
      ogImageWidth: "1920",
      ogImageHeight: "1280",
      ogImageAlt: "How to sell online in India — small business owner showing her online shop on her phone",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: articleJsonLd({
          title: "How to Sell Online in India: A Simple Guide for Small Business Owners",
          description:
            "Learn how to sell online in India: one shop link with products and prices, orders on WhatsApp, and sharing your link where customers already are.",
          path: "/guides/how-to-sell-online-in-india",
          image: "https://izzytag.shop/guides/how-to-sell-online-in-india-hero-800.webp",
        }),
      },
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
          { name: "How to Sell Online in India: A Simple Guide for Small Business Owners", path: "/guides/how-to-sell-online-in-india" },
        ]),
      },
    ],
  }),
  component: HowToSellOnlineInIndia,
});

function HowToSellOnlineInIndia() {
  return (
    <GuideArticle
      title="How to Sell Online in India: A Simple Guide for Small Business Owners"
      intro="You do not need a big website, a tech team, or a large budget to sell online in India. If you already sell to people around you — from your home, your shop, or your Instagram page — you can start selling online with three simple things: one place where customers can see your products and prices, a way to take orders, and a link you can share everywhere. Running a restaurant or cafe instead? The same three steps work with a menu card: dishes and prices in one place, a saved order at the counter, and a QR code on every table."
    >
      <img
        src="/guides/how-to-sell-online-in-india-hero-800.webp"
        width={1920}
        height={1280}
        alt="How to sell online in India — small business owner showing her online shop on her phone"
        fetchPriority="high"
        decoding="async"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Your customers are already on Instagram and WhatsApp. This guide shows you how to meet them
        there.
      </GuideP>

      <GuideH2>Step 1: Put your products and prices in one place</GuideH2>
      <img
        src="/guides/how-to-sell-online-in-india-step1-catalogue-800.webp"
        width={1280}
        height={1920}
        alt="Create your online shop in India — products with photos and prices on one shop link"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        Right now, most small sellers answer the same questions again and again: “What do you have?
        How much is it? Do you deliver?” Every answer takes time, and some customers give up before
        they ever order.
      </GuideP>
      <GuideP>
        One shop link fixes this. It is a single web page with your products, photos and prices. You
        share the link once, and customers browse first. By the time they message you, they already
        know what they want.
      </GuideP>
      <GuideP>What to put on it:</GuideP>
      <GuideList>
        <li>
          <strong>Clear photos of each product,</strong> taken in daylight
        </li>
        <li>
          <strong>The exact price</strong> — no “DM for price” if you can avoid it
        </li>
        <li>
          <strong>A short line about each product:</strong> size, flavour, material, or what is
          included
        </li>
        <li>
          <strong>Delivery details:</strong> where you deliver and how long it takes
        </li>
      </GuideList>
      <GuideP>
        Start with your best sellers. Five products with good photos sell better than fifty with
        none. You can add more later.
      </GuideP>
      <GuideP>
        If you want a free way to do this,{" "}
        <Link to="/" className="font-semibold text-primary underline underline-offset-2">
          izzy
        </Link>{" "}
        gives you a shop page at izzytag.shop/yourname. On the Free plan you upload unlimited products and customers see the first 5. You
        can also read the full guide on a{" "}
        <Link
          to="/guides/free-online-catalogue-india"
          className="font-semibold text-primary underline underline-offset-2"
        >
          free online catalogue for your small business in India
        </Link>
        .
      </GuideP>

      <GuideH2>Step 2: Take orders on WhatsApp</GuideH2>
      <img
        src="/guides/how-to-sell-online-in-india-step2-whatsapp-800.webp"
        width={1920}
        height={1280}
        alt="Sell on WhatsApp — customer orders a product directly in a WhatsApp chat"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>
        In India, the sale usually closes on WhatsApp. That is normal, and it works in your favour:
        customers already trust WhatsApp, and you get to talk to them directly.
      </GuideP>
      <GuideP>The simplest order flow is:</GuideP>
      <GuideList ordered>
        <li>
          The customer taps <strong>Order</strong> on a product in your shop link
        </li>
        <li>WhatsApp opens with a message already written — the product name and price included</li>
        <li>The customer sends it, and you confirm the total, delivery charge and timing</li>
        <li>
          The customer pays you directly — UPI, cash, or bank transfer, whatever you both agree on
        </li>
      </GuideList>
      <GuideP>
        Two habits make this work well. First, always confirm the order in the chat before you start
        preparing it — total, delivery, and expected time, in one message. Second, reply quickly. A
        customer who waits hours often buys from someone else.
      </GuideP>
      <GuideP>
        For the full step-by-step, read{" "}
        <Link
          to="/guides/sell-on-whatsapp"
          className="font-semibold text-primary underline underline-offset-2"
        >
          how to sell on WhatsApp
        </Link>
        .
      </GuideP>

      <GuideH2>Step 3: Share your shop link everywhere your customers already are</GuideH2>
      <img
        src="/guides/how-to-sell-online-in-india-step3-share-link-800.webp"
        width={1920}
        height={1280}
        alt="Instagram bio shop link — share your online shop link and QR code with customers"
        loading="lazy"
        className="mt-6 w-full rounded-xl object-cover"
      />
      <GuideP>A shop link only helps if people can find it. Put it everywhere:</GuideP>
      <GuideList>
        <li>
          <strong>Instagram bio</strong> — your main link, so every post and reel can point to it.
          See{" "}
          <Link
            to="/guides/instagram-bio-shop-link-setup"
            className="font-semibold text-primary underline underline-offset-2"
          >
            how to set up an Instagram bio shop link
          </Link>
          .
        </li>
        <li>
          <strong>WhatsApp status and chats</strong> — share it when you post new products
        </li>
        <li>
          <strong>A QR code</strong> — print it for your counter, packaging, or posters, so walk-in
          customers can open your shop on their own phones
        </li>
        <li>
          <strong>Your Google Business Profile and email signature</strong>, if you have them
        </li>
      </GuideList>
      <GuideP>
        Every time you post a product, end with one line: “Order from the link in my bio.” Small
        habit, steady orders.
      </GuideP>

      <GuideH2>What does it cost to start selling online in India?</GuideH2>
      <GuideP>
        Less than most people expect. A shop link on izzy is free to start — no card needed — upload unlimited products, customers see the first 5. When your shop grows, Pro is ₹99 a month in India ($1 a
        month elsewhere) to show every product. There is no website to build, no hosting to pay
        for, and no commission on your orders: customers pay you directly.
      </GuideP>
      <GuideP>
        The real cost is your time: an hour to photograph your products and set up the page, and a
        few minutes a day to answer orders.
      </GuideP>

      <GuideH2>Online selling platforms in India — which one fits you?</GuideH2>
      <GuideP>
        If you are comparing selling sites in India, there is no single best selling platform in
        India for everyone. The right choice depends on where your customers already are, and how
        much control you want over prices and the customer relationship.
      </GuideP>
      <GuideTable
        head={["Option", "Cost to start", "Commission on orders", "Control", "Best for"]}
        rows={[
          [
            "Marketplace (Amazon, Flipkart, Meesho)",
            "Free to join; fees on each sale",
            "A percentage of each sale, varies by category",
            "The platform sets the rules; the customer belongs to the platform",
            "Reaching new customers at scale",
          ],
          [
            "Your own shop link (izzy)",
            "Free to start; Pro is ₹99/month in India",
            "None — customers pay you directly",
            "You control prices, products and the customer chat",
            "Sellers whose customers are on Instagram and WhatsApp",
          ],
          [
            "Full website",
            "Domain, hosting and setup costs",
            "Payment gateway fees per transaction",
            "Full control, but you maintain everything",
            "Larger stores with technical help",
          ],
          [
            "WhatsApp catalogue",
            "Free",
            "None — payment is arranged in the chat",
            "Lives inside WhatsApp only; no public link to share elsewhere",
            "Selling to your existing WhatsApp contacts",
          ],
        ]}
      />
      <GuideP>
        Many small sellers start with their own shop link because their customers already follow
        them on Instagram and message them on WhatsApp. A marketplace can come later, when you want
        customers who have never heard of you.
      </GuideP>

      <GuideH2>GST and Udyam: the basics</GuideH2>
      <GuideP>
        This is general information only, not tax advice. Many home-based sellers start without GST
        registration. Registration generally becomes required once your turnover crosses the
        government threshold, and marketplaces often require it before you can sell with them.
        Udyam registration for micro and small enterprises is free on the official government
        portal, and it can help with bank loans and government schemes. Rules change, so check the
        official GST and Udyam portals — or ask a chartered accountant — before you decide.
      </GuideP>

      <GuideH2>Delivery and cash on delivery</GuideH2>
      <GuideP>
        Start with what you can control: local delivery or customer pickup. Add a courier partner
        when orders come from further away. Cash on delivery builds trust with first-time
        customers, but confirm every cash-on-delivery order on WhatsApp before you dispatch it —
        it avoids fake orders and wasted delivery trips. Whatever you offer, state the delivery
        charge and expected time upfront, in the chat, before the customer confirms.
      </GuideP>

      <GuideH2>Getting paid by UPI</GuideH2>
      <GuideList ordered>
        <li>Confirm the order and the total in the WhatsApp chat, in one message</li>
        <li>Share your UPI ID or QR code in the same chat</li>
        <li>The customer pays you directly</li>
        <li>Verify the payment in your own UPI or bank app — not just from a screenshot</li>
        <li>Then prepare and dispatch the order</li>
      </GuideList>
      <GuideP>
        Never share an OTP or your UPI PIN with anyone. No genuine payment ever needs it.
      </GuideP>

      <GuideH2>Three mistakes to avoid</GuideH2>
      <GuideList ordered>
        <li>
          <strong>Hiding your prices.</strong> “DM for price” loses customers who will not ask. Show
          the price next to the product.
        </li>
        <li>
          <strong>Posting products with no way to order.</strong> Every product photo should lead
          somewhere — your shop link — not a dead end.
        </li>
        <li>
          <strong>Waiting until everything is perfect.</strong> Start with five products and one
          link. Improve it as orders come in.
        </li>
      </GuideList>

      <GuideH2>Start today</GuideH2>
      <GuideP>
        Selling online in India does not need a website. It needs one clear shop link, orders on
        WhatsApp, and sharing that link where your customers already spend their time.
      </GuideP>
      <GuideP>
        Create your free shop at{" "}
        <Link to="/" className="font-semibold text-primary underline underline-offset-2">
          izzytag.shop
        </Link>{" "}
        — your products, your prices, your link — and share it today.
      </GuideP>

      <GuideRelated
        links={[
          { to: "/guides/free-online-catalogue-india", label: "How to create a free online catalogue for your small business in India" },
          { to: "/guides/instagram-bio-shop-link-setup", label: "Link in bio: how to set up a shop link for your Instagram bio" },
        ]}
      />
    </GuideArticle>
  );
}
