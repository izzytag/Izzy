import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Camera, Coffee, Eye, Globe, LayoutGrid, Link2, ListPlus, MessageCircle, QrCode, TrendingUp, UtensilsCrossed } from "lucide-react";
import { Section } from "@/components/Section";
import { breadcrumbJsonLd, itemListJsonLd, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/guides/")({
  head: () => ({
    ...seoHead({
      title: "Guides — izzy | Menus and selling online",
      description:
        "Practical guides for small businesses in India: QR menu cards for restaurants, selling on WhatsApp, Instagram bio shop links and free online catalogues.",
      path: "/guides",
      ogTitle: "izzy guides — menus and selling online",
      ogDescription:
        "Create a QR menu card, sell on WhatsApp, set up your Instagram bio shop link, and create a free online catalogue.",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Guides", path: "/guides" },
        ]),
      },
      {
        type: "application/ld+json",
        // The eleven guide cards rendered below, in the same order,
        // so search engines can read the index as a list.
        children: itemListJsonLd(GUIDES.map((guide) => ({ name: guide.title, path: guide.to }))),
      },
    ],
  }),
  component: GuidesIndex,
});

export const GUIDES = [
  {
    to: "/guides/qr-menu-for-restaurants" as const,
    icon: QrCode,
    label: "QR menus",
    title: "QR Menu for Restaurants in India — How It Works",
    summary:
      "How a QR menu works at the table: customers scan, see dishes with photos and prices, and save their order. Set yours up free in about two minutes — print sizes included.",
  },
  {
    to: "/guides/create-restaurant-menu-online" as const,
    icon: ListPlus,
    label: "Create a menu",
    title: "How to Create a Digital Menu for Free",
    summary:
      "Step by step: upload your dish photos, let AI draft the menu, add prices, publish, and print your table QR. Create your restaurant menu online in about two minutes.",
  },
  {
    to: "/guides/digital-menu-for-cafes" as const,
    icon: Coffee,
    label: "Cafe menus",
    title: "Digital Menu for Cafes — QR Menu Card Guide",
    summary:
      "One QR code at the counter or on every table: customers scan, see coffee and bakery items with photos and prices, and save their order. Daily specials change in seconds.",
  },
  {
    to: "/guides/menu-card-in-2-minutes-with-izzy-ai" as const,
    icon: UtensilsCrossed,
    label: "Menu cards",
    title: "Your Menu Card in 2 Minutes with Izzy AI",
    summary:
      "Upload up to 20 dish photos and Izzy AI drafts your restaurant menu — names, descriptions and categories. Add prices, publish, and print a QR code for your tables.",
  },
  {
    to: "/guides/why-restaurants-should-use-a-visual-menu" as const,
    icon: Eye,
    label: "Visual menus",
    title: "Why Restaurants Use a QR Code Menu",
    summary:
      "Customers order dishes they can see. A visual menu grows orders, speeds up service, launches new dishes, and updates in seconds — here is what it does for your business.",
  },
  {
    to: "/guides/what-happens-when-customers-see-photos-in-your-menu" as const,
    icon: Camera,
    label: "Menu photos",
    title: "What Happens When Customers See Photos in Your Menu",
    summary:
      "The first three seconds decide the order. How dish photos change what customers notice, remember, and order — bigger orders and faster decisions.",
  },
  {
    to: "/guides/how-izzy-helps-your-business-grow" as const,
    icon: TrendingUp,
    label: "Growth",
    title: "How a Digital Menu Helps Your Restaurant Grow",
    summary:
      "One link for your menu card or shop — saved orders at the counter for restaurants, WhatsApp orders for shops, setup in minutes with Izzy AI. Five ways Izzy grows a small business — free to start.",
  },
  {
    to: "/guides/how-to-sell-online-in-india" as const,
    icon: Globe,
    label: "Selling online",
    title: "How to Sell Online in India: A Simple Guide for Small Business Owners",
    summary:
      "Three simple steps to start selling online in India: one shop link with your products and prices, orders on WhatsApp, and sharing your link everywhere your customers already are. Restaurants can run the same steps with a menu card. Free to start.",
  },
  {
    to: "/guides/free-online-catalogue-india" as const,
    icon: LayoutGrid,
    label: "Catalogue",
    title: "How to create a free online catalogue for your small business in India",
    summary:
      "What a good catalogue contains, how to photograph products with a phone, and what “free” honestly includes — prices in rupees, UPI payments, and orders on WhatsApp.",
  },
  {
    to: "/guides/sell-on-whatsapp" as const,
    icon: MessageCircle,
    label: "WhatsApp selling",
    title: "How to sell on WhatsApp with a shop link",
    summary:
      "Set up your shop once, share one link, and let customers browse your products and prices before they message you — no more sending the same photos and price lists again and again.",
  },
  {
    to: "/guides/instagram-bio-shop-link-setup" as const,
    icon: Link2,
    label: "Instagram",
    title: "Link in bio: how to set up a shop link for your Instagram bio",
    summary:
      "A step-by-step setup: create your shop page, add products and prices, connect WhatsApp, and put the link in your bio — then check it works before you tell anyone about it.",
  },
];

function GuidesIndex() {
  return (
    <Section className="py-14 sm:py-20">
      {/* The page had no H1 — SectionHeading renders an H2. Same
          look, but a real H1 so the page has one top-level heading. */}
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Guides for menus and selling online
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Practical, no-jargon help for small businesses, creators, local shops and restaurants — written around
          how your customers already buy: through WhatsApp, and at the counter.
        </p>
      </div>
      <div className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-2">
        {GUIDES.map((g) => (
          <Link
            key={g.to}
            to={g.to}
            className="group rounded-xl border bg-card p-6 transition hover:border-primary/40"
          >
            <g.icon className="h-7 w-7 text-primary" />
            <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {g.label}
            </p>
            <h2 className="mt-1.5 text-xl font-bold leading-snug">{g.title}</h2>
            <p className="mt-2 leading-relaxed text-muted-foreground">{g.summary}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 font-semibold text-primary">
              Read the guide{" "}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </Section>
  );
}
