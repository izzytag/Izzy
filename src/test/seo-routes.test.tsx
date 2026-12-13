import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/seo";
import { Route as IndexRoute } from "@/routes/index";
import { Route as PricingRoute } from "@/routes/pricing";
import { Route as GuidesIndexRoute, GUIDES } from "@/routes/guides.index";
import { Route as SellOnlineIndiaRoute } from "@/routes/guides.how-to-sell-online-in-india";
import { Route as SellOnWhatsAppRoute } from "@/routes/guides.sell-on-whatsapp";
import { Route as BioSetupRoute } from "@/routes/guides.instagram-bio-shop-link-setup";
import { Route as CatalogueIndiaRoute } from "@/routes/guides.free-online-catalogue-india";
import { Route as MenuCardAiRoute } from "@/routes/guides.menu-card-in-2-minutes-with-izzy-ai";
import { Route as VisualMenuRoute } from "@/routes/guides.why-restaurants-should-use-a-visual-menu";
import { Route as GrowRoute } from "@/routes/guides.how-izzy-helps-your-business-grow";
import { Route as MenuPhotosRoute } from "@/routes/guides.what-happens-when-customers-see-photos-in-your-menu";
import { Route as QrMenuRoute } from "@/routes/guides.qr-menu-for-restaurants";
import { Route as CreateMenuRoute } from "@/routes/guides.create-restaurant-menu-online";
import { Route as CafeMenuRoute } from "@/routes/guides.digital-menu-for-cafes";
import { Route as PartnersRoute } from "@/routes/partners";
import { Route as ContactRoute } from "@/routes/contact";
import { Route as TermsRoute } from "@/routes/terms";
import { Route as PrivacyRoute } from "@/routes/privacy";
import { Route as UsernameRoute } from "@/routes/$username";

// Route head functions are invoked directly: loaders never run, so
// no server or network is needed, and the exact tags the route
// declares are what gets asserted.
type HeadResult = {
  meta?: Record<string, unknown>[];
  links?: Record<string, unknown>[];
  scripts?: { type?: string; children?: string }[];
};

function getHead(route: unknown, ctx?: unknown): HeadResult {
  const options = (route as { options: { head: (ctx: unknown) => HeadResult } }).options;
  return options.head(ctx);
}

function metaContent(head: HeadResult, attr: "name" | "property", key: string): unknown {
  return head.meta?.find((m) => m[attr] === key)?.["content"];
}

function titleOf(head: HeadResult): unknown {
  return head.meta?.find((m) => typeof m["title"] === "string")?.["title"];
}

function canonicalOf(head: HeadResult): unknown {
  return head.links?.find((l) => l["rel"] === "canonical")?.["href"];
}

const STATIC_ROUTES: { path: string; route: unknown }[] = [
  { path: "/", route: IndexRoute },
  { path: "/pricing", route: PricingRoute },
  { path: "/guides", route: GuidesIndexRoute },
  { path: "/guides/how-to-sell-online-in-india", route: SellOnlineIndiaRoute },
  { path: "/guides/sell-on-whatsapp", route: SellOnWhatsAppRoute },
  { path: "/guides/instagram-bio-shop-link-setup", route: BioSetupRoute },
  { path: "/guides/free-online-catalogue-india", route: CatalogueIndiaRoute },
  { path: "/guides/menu-card-in-2-minutes-with-izzy-ai", route: MenuCardAiRoute },
  { path: "/guides/why-restaurants-should-use-a-visual-menu", route: VisualMenuRoute },
  { path: "/guides/how-izzy-helps-your-business-grow", route: GrowRoute },
  { path: "/guides/what-happens-when-customers-see-photos-in-your-menu", route: MenuPhotosRoute },
  { path: "/guides/qr-menu-for-restaurants", route: QrMenuRoute },
  { path: "/guides/create-restaurant-menu-online", route: CreateMenuRoute },
  { path: "/guides/digital-menu-for-cafes", route: CafeMenuRoute },
  { path: "/partners", route: PartnersRoute },
  { path: "/contact", route: ContactRoute },
  { path: "/terms", route: TermsRoute },
  { path: "/privacy", route: PrivacyRoute },
];

describe("public route head tags", () => {
  it("every public route carries title, description, canonical and OG/Twitter tags", () => {
    for (const { path, route } of STATIC_ROUTES) {
      const head = getHead(route);
      expect(typeof titleOf(head), `${path} title`).toBe("string");
      expect((titleOf(head) as string).length, `${path} title`).toBeGreaterThan(0);
      expect(typeof metaContent(head, "name", "description"), `${path} description`).toBe("string");
      expect((metaContent(head, "name", "description") as string).length, `${path} description`).toBeGreaterThan(0);
      expect(canonicalOf(head), `${path} canonical`).toBe(`${SITE_URL}${path}`);
      expect(metaContent(head, "property", "og:title"), `${path} og:title`).toBeTruthy();
      expect(metaContent(head, "property", "og:description"), `${path} og:description`).toBeTruthy();
      expect(metaContent(head, "property", "og:type"), `${path} og:type`).toBeTruthy();
      expect(metaContent(head, "property", "og:url"), `${path} og:url`).toBe(`${SITE_URL}${path}`);
      expect(metaContent(head, "property", "og:image"), `${path} og:image`).toBeTruthy();
      expect(metaContent(head, "name", "twitter:card"), `${path} twitter:card`).toBeTruthy();
      expect(metaContent(head, "name", "twitter:title"), `${path} twitter:title`).toBeTruthy();
      expect(metaContent(head, "name", "twitter:description"), `${path} twitter:description`).toBeTruthy();
      expect(metaContent(head, "name", "twitter:image"), `${path} twitter:image`).toBeTruthy();
    }
  });

  it("every public route has a unique title", () => {
    const titles = STATIC_ROUTES.map(({ route }) => titleOf(getHead(route)));
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("keeps public titles and descriptions within search-result limits", () => {
    for (const { path, route } of STATIC_ROUTES) {
      const head = getHead(route);
      expect((titleOf(head) as string).length, `${path} title length`).toBeLessThanOrEqual(60);
      expect((metaContent(head, "name", "description") as string).length, `${path} description length`).toBeLessThanOrEqual(160);
    }
  });

  it("homepage head carries FAQPage JSON-LD matching the rendered FAQ", () => {
    const head = getHead(IndexRoute);
    const faqScript = head.scripts?.find((s) => {
      if (s.type !== "application/ld+json" || !s.children) return false;
      try {
        return (JSON.parse(s.children) as { "@type"?: string })["@type"] === "FAQPage";
      } catch {
        return false;
      }
    });
    expect(faqScript).toBeDefined();
    const parsed = JSON.parse(faqScript!.children!) as {
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(parsed.mainEntity).toHaveLength(9);
    expect(parsed.mainEntity.map((q) => q.name)).toContain("What is Izzy?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Does Izzy process payments?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Is Izzy really free?");
    expect(parsed.mainEntity.map((q) => q.name)).not.toContain("Can customers order through WhatsApp?");
    expect(parsed.mainEntity.map((q) => q.name)).not.toContain("Can I share my shop on Instagram?");
    expect(parsed.mainEntity.map((q) => q.name)).not.toContain("Do I need technical knowledge?");
    for (const q of parsed.mainEntity) {
      expect(q.acceptedAnswer.text.length).toBeGreaterThan(0);
    }
  });

  it("homepage WebSite JSON-LD declares the en-IN language the site is written in", () => {
    const head = getHead(IndexRoute);
    const graphScript = head.scripts?.find((s) => {
      if (s.type !== "application/ld+json" || !s.children) return false;
      try {
        return Array.isArray((JSON.parse(s.children) as { "@graph"?: unknown })["@graph"]);
      } catch {
        return false;
      }
    });
    expect(graphScript).toBeDefined();
    const parsed = JSON.parse(graphScript!.children!) as {
      "@graph": { "@type": string; inLanguage?: string }[];
    };
    const website = parsed["@graph"].find((n) => n["@type"] === "WebSite");
    expect(website).toBeDefined();
    expect(website!.inLanguage).toBe("en-IN");
  });

  it("pricing head carries FAQPage JSON-LD matching the rendered billing questions", () => {
    const head = getHead(PricingRoute);
    const faqScript = head.scripts?.find((s) => s.type === "application/ld+json" && !!s.children);
    expect(faqScript).toBeDefined();
    const parsed = JSON.parse(faqScript!.children!) as {
      "@type": string;
      mainEntity: { name: string }[];
    };
    expect(parsed["@type"]).toBe("FAQPage");
    expect(parsed.mainEntity).toHaveLength(7);
    expect(parsed.mainEntity.map((q) => q.name)).toContain("How does billing work?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("How do I cancel?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Does Pro cost the same for a Menu Card?");
  });

  it("QR menu guide head carries FAQPage JSON-LD matching its rendered common questions", () => {
    const head = getHead(QrMenuRoute);
    const faqScript = head.scripts?.find((s) => {
      if (s.type !== "application/ld+json" || !s.children) return false;
      try {
        return (JSON.parse(s.children) as { "@type"?: string })["@type"] === "FAQPage";
      } catch {
        return false;
      }
    });
    expect(faqScript).toBeDefined();
    const parsed = JSON.parse(faqScript!.children!) as {
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(parsed.mainEntity).toHaveLength(5);
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Do customers need an app to see a QR menu?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Does the QR code change when I update my menu?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("How do orders work with a QR menu?");
    for (const q of parsed.mainEntity) {
      expect(q.acceptedAnswer.text.length).toBeGreaterThan(0);
    }
  });

  it("create-menu guide head carries FAQPage JSON-LD matching its rendered common questions", () => {
    const head = getHead(CreateMenuRoute);
    const faqScript = head.scripts?.find((s) => {
      if (s.type !== "application/ld+json" || !s.children) return false;
      try {
        return (JSON.parse(s.children) as { "@type"?: string })["@type"] === "FAQPage";
      } catch {
        return false;
      }
    });
    expect(faqScript).toBeDefined();
    const parsed = JSON.parse(faqScript!.children!) as {
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(parsed.mainEntity).toHaveLength(4);
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Is it really free?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Can I change prices later?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Does the digital menu take orders online?");
    for (const q of parsed.mainEntity) {
      expect(q.acceptedAnswer.text.length).toBeGreaterThan(0);
    }
  });

  it("cafe-menu guide head carries FAQPage JSON-LD matching its rendered common questions", () => {
    const head = getHead(CafeMenuRoute);
    const faqScript = head.scripts?.find((s) => {
      if (s.type !== "application/ld+json" || !s.children) return false;
      try {
        return (JSON.parse(s.children) as { "@type"?: string })["@type"] === "FAQPage";
      } catch {
        return false;
      }
    });
    expect(faqScript).toBeDefined();
    const parsed = JSON.parse(faqScript!.children!) as {
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(parsed.mainEntity).toHaveLength(4);
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Do customers need an app to see the menu?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("Can I change the menu every day?");
    expect(parsed.mainEntity.map((q) => q.name)).toContain("How much does a digital menu for a cafe cost?");
    for (const q of parsed.mainEntity) {
      expect(q.acceptedAnswer.text.length).toBeGreaterThan(0);
    }
  });
});

describe("shop page head tags", () => {
  const liveShop = {
    suspended: false as const,
    profile: {
      id: "user-1",
      username: "priya",
      display_name: "Priya's Kitchen",
      bio: "Homemade cakes in Pune",
      category: null,
      avatar_url: "https://example.com/avatar.png",
      theme: "light",
      socials: {},
      whatsapp: null,
      upi_id: null,
      suspended: false,
    },
    links: [],
    isPro: false,
  };

  it("carries canonical, og:url and the seller avatar as share image", () => {
    const head = getHead(UsernameRoute, { loaderData: liveShop });

    expect(canonicalOf(head)).toBe(`${SITE_URL}/priya`);
    expect(metaContent(head, "property", "og:site_name")).toBe("izzy");
    expect(metaContent(head, "property", "og:locale")).toBe("en_IN");
    expect(metaContent(head, "property", "og:url")).toBe(`${SITE_URL}/priya`);
    expect(metaContent(head, "property", "og:image")).toBe("https://example.com/avatar.png");
    expect(metaContent(head, "name", "twitter:image")).toBe("https://example.com/avatar.png");
    expect(titleOf(head)).toBe("Priya's Kitchen (@priya) | izzy");
  });

  it("falls back to the default share image when the shop has no avatar", () => {
    const noAvatar = { ...liveShop, profile: { ...liveShop.profile, avatar_url: null } };
    const head = getHead(UsernameRoute, { loaderData: noAvatar });

    expect(metaContent(head, "property", "og:image")).toBe(DEFAULT_OG_IMAGE);
    expect(metaContent(head, "name", "twitter:image")).toBe(DEFAULT_OG_IMAGE);
  });

  it("keeps suspended and missing shops noindex", () => {
    expect(metaContent(getHead(UsernameRoute, { loaderData: undefined }), "name", "robots")).toBe("noindex");
    const suspended = { suspended: true as const, username: "priya", displayName: "Priya's Kitchen" };
    expect(metaContent(getHead(UsernameRoute, { loaderData: suspended }), "name", "robots")).toBe("noindex");
  });
});

describe("new guide routes", () => {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  it("matches the eleven guide pages, not the shop route", () => {
    const cases: [string, string][] = [
      ["/guides/how-to-sell-online-in-india", "/guides/how-to-sell-online-in-india"],
      ["/guides/sell-on-whatsapp", "/guides/sell-on-whatsapp"],
      ["/guides/instagram-bio-shop-link-setup", "/guides/instagram-bio-shop-link-setup"],
      ["/guides/free-online-catalogue-india", "/guides/free-online-catalogue-india"],
      ["/guides/menu-card-in-2-minutes-with-izzy-ai", "/guides/menu-card-in-2-minutes-with-izzy-ai"],
      ["/guides/why-restaurants-should-use-a-visual-menu", "/guides/why-restaurants-should-use-a-visual-menu"],
      ["/guides/how-izzy-helps-your-business-grow", "/guides/how-izzy-helps-your-business-grow"],
      ["/guides/what-happens-when-customers-see-photos-in-your-menu", "/guides/what-happens-when-customers-see-photos-in-your-menu"],
      ["/guides/qr-menu-for-restaurants", "/guides/qr-menu-for-restaurants"],
      ["/guides/create-restaurant-menu-online", "/guides/create-restaurant-menu-online"],
      ["/guides/digital-menu-for-cafes", "/guides/digital-menu-for-cafes"],
    ];
    for (const [url, routeId] of cases) {
      expect(router.matchRoutes(url).at(-1)?.routeId).toBe(routeId);
    }
  });

  it("lists all eleven guides in the guides index", () => {
    expect(GUIDES.map((g) => g.to)).toEqual([
      "/guides/qr-menu-for-restaurants",
      "/guides/create-restaurant-menu-online",
      "/guides/digital-menu-for-cafes",
      "/guides/menu-card-in-2-minutes-with-izzy-ai",
      "/guides/why-restaurants-should-use-a-visual-menu",
      "/guides/what-happens-when-customers-see-photos-in-your-menu",
      "/guides/how-izzy-helps-your-business-grow",
      "/guides/how-to-sell-online-in-india",
      "/guides/free-online-catalogue-india",
      "/guides/sell-on-whatsapp",
      "/guides/instagram-bio-shop-link-setup",
    ]);
    for (const guide of GUIDES) {
      expect(guide.title.length).toBeGreaterThan(0);
      expect(guide.summary.length).toBeGreaterThan(0);
    }
  });

  it("guides index carries ItemList JSON-LD matching the rendered guide cards", () => {
    const head = getHead(GuidesIndexRoute);
    const listScript = head.scripts?.find((s) => {
      if (s.type !== "application/ld+json" || !s.children) return false;
      try {
        return (JSON.parse(s.children) as { "@type"?: string })["@type"] === "ItemList";
      } catch {
        return false;
      }
    });
    expect(listScript).toBeDefined();
    const parsed = JSON.parse(listScript!.children!) as {
      numberOfItems: number;
      itemListElement: { position: number; name: string; url: string }[];
    };
    expect(parsed.numberOfItems).toBe(11);
    expect(parsed.itemListElement.map((item) => item.url)).toEqual(GUIDES.map((g) => `${SITE_URL}${g.to}`));
    expect(parsed.itemListElement.map((item) => item.name)).toEqual(GUIDES.map((g) => g.title));
    expect(parsed.itemListElement.map((item) => item.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
});

describe("SEO work 2026-11-24", () => {
  it("homepage title and description target the searches sellers type", () => {
    const head = getHead(IndexRoute);

    expect(titleOf(head)).toBe("Online Menu & Online Shop in India | izzy");
    expect(metaContent(head, "name", "description") as string).toContain("online menu");
    expect(metaContent(head, "name", "description") as string).toContain("online shop");
    expect(metaContent(head, "name", "description") as string).toContain("WhatsApp");
  });

  it("homepage share preview uses the approved shop-and-menu words while the SEO title stays", () => {
    const head = getHead(IndexRoute);

    expect(titleOf(head)).toBe("Online Menu & Online Shop in India | izzy");
    expect(metaContent(head, "name", "description")).toBe(
      "Create your restaurant's online menu in 2 minutes — dishes with photos and prices, QR code for every table. Or open an online shop and take WhatsApp orders.",
    );
    expect(metaContent(head, "property", "og:title")).toBe("Create your menu in 2 minutes | izzy");
    expect(metaContent(head, "name", "twitter:title")).toBe("Create your menu in 2 minutes | izzy");
    expect(metaContent(head, "property", "og:description")).toBe(
      "Your restaurant menu card or shop page, ready in 2 minutes. Customers see photos and prices and save their order. Free to start.",
    );
    expect(metaContent(head, "name", "twitter:description")).toBe(
      "Your restaurant menu card or shop page, ready in 2 minutes. Customers see photos and prices and save their order. Free to start.",
    );
    expect(metaContent(head, "property", "og:image")).toBe("https://izzytag.shop/og-image.jpg");
  });

  it("every guide carries Article JSON-LD matching its own H1 and URL", () => {
    const guides: { route: unknown; headline: string; path: string }[] = [
      {
        route: SellOnlineIndiaRoute,
        headline: "How to Sell Online in India: A Simple Guide for Small Business Owners",
        path: "/guides/how-to-sell-online-in-india",
      },
      { route: SellOnWhatsAppRoute, headline: "How to sell on WhatsApp with a shop link", path: "/guides/sell-on-whatsapp" },
      { route: BioSetupRoute, headline: "Link in bio: how to set up a shop link for your Instagram bio", path: "/guides/instagram-bio-shop-link-setup" },
      { route: CatalogueIndiaRoute, headline: "How to create a free online catalogue for your small business in India", path: "/guides/free-online-catalogue-india" },
      { route: MenuCardAiRoute, headline: "Your Menu Card in 2 Minutes with Izzy AI", path: "/guides/menu-card-in-2-minutes-with-izzy-ai" },
      { route: VisualMenuRoute, headline: "Why Restaurants Use a QR Code Menu", path: "/guides/why-restaurants-should-use-a-visual-menu" },
      { route: GrowRoute, headline: "How a Digital Menu Helps Your Restaurant Grow", path: "/guides/how-izzy-helps-your-business-grow" },
      { route: MenuPhotosRoute, headline: "What Happens When Customers See Photos in Your Menu", path: "/guides/what-happens-when-customers-see-photos-in-your-menu" },
      { route: QrMenuRoute, headline: "QR Menu for Restaurants in India — How It Works", path: "/guides/qr-menu-for-restaurants" },
      { route: CreateMenuRoute, headline: "How to Create a Digital Menu for Free", path: "/guides/create-restaurant-menu-online" },
      { route: CafeMenuRoute, headline: "Digital Menu for Cafes — QR Menu Card Guide", path: "/guides/digital-menu-for-cafes" },
    ];
    for (const g of guides) {
      const head = getHead(g.route);
      const article = head.scripts
        ?.map((s) => {
          try {
            return JSON.parse(s.children ?? "") as { "@type"?: string };
          } catch {
            return null;
          }
        })
        .find((p) => p?.["@type"] === "Article") as
        | { headline: string; mainEntityOfPage: string; description: string }
        | undefined;
      expect(article, g.path).toBeDefined();
      // Guides are articles, not generic web pages — og:type must
      // match the Article structured data above.
      expect(metaContent(head, "property", "og:type"), `${g.path} og:type`).toBe("article");
      expect(metaContent(head, "property", "article:section"), `${g.path} article:section`).toBe("Guides");
      expect(article!.headline).toBe(g.headline);
      expect(article!.mainEntityOfPage).toBe(`${SITE_URL}${g.path}`);
      expect(article!.description.length).toBeGreaterThan(0);
    }
  });

  it("every guide carries BreadcrumbList JSON-LD for Home → Guides → guide", () => {
    const guides: { route: unknown; name: string; path: string }[] = [
      { route: SellOnlineIndiaRoute, name: "How to Sell Online in India: A Simple Guide for Small Business Owners", path: "/guides/how-to-sell-online-in-india" },
      { route: SellOnWhatsAppRoute, name: "How to sell on WhatsApp with a shop link", path: "/guides/sell-on-whatsapp" },
      { route: BioSetupRoute, name: "Link in bio: how to set up a shop link for your Instagram bio", path: "/guides/instagram-bio-shop-link-setup" },
      { route: CatalogueIndiaRoute, name: "How to create a free online catalogue for your small business in India", path: "/guides/free-online-catalogue-india" },
      { route: MenuCardAiRoute, name: "Your Menu Card in 2 Minutes with Izzy AI", path: "/guides/menu-card-in-2-minutes-with-izzy-ai" },
      { route: VisualMenuRoute, name: "Why Restaurants Use a QR Code Menu", path: "/guides/why-restaurants-should-use-a-visual-menu" },
      { route: GrowRoute, name: "How a Digital Menu Helps Your Restaurant Grow", path: "/guides/how-izzy-helps-your-business-grow" },
      { route: MenuPhotosRoute, name: "What Happens When Customers See Photos in Your Menu", path: "/guides/what-happens-when-customers-see-photos-in-your-menu" },
      { route: QrMenuRoute, name: "QR Menu for Restaurants in India — How It Works", path: "/guides/qr-menu-for-restaurants" },
      { route: CreateMenuRoute, name: "How to Create a Digital Menu for Free", path: "/guides/create-restaurant-menu-online" },
      { route: CafeMenuRoute, name: "Digital Menu for Cafes — QR Menu Card Guide", path: "/guides/digital-menu-for-cafes" },
    ];
    for (const g of guides) {
      const head = getHead(g.route);
      const breadcrumb = head.scripts
        ?.map((s) => {
          try {
            return JSON.parse(s.children ?? "") as { "@type"?: string };
          } catch {
            return null;
          }
        })
        .find((p) => p?.["@type"] === "BreadcrumbList") as
        | { itemListElement: { position: number; name: string; item: string }[] }
        | undefined;
      expect(breadcrumb, g.path).toBeDefined();
      expect(breadcrumb!.itemListElement.map((i) => i.name)).toEqual(["Home", "Guides", g.name]);
      expect(breadcrumb!.itemListElement.at(-1)?.item).toBe(`${SITE_URL}${g.path}`);
    }
  });

  it("partners head carries a Home → Partners BreadcrumbList", () => {
    const head = getHead(PartnersRoute);
    const breadcrumb = head.scripts
      ?.map((s) => {
        try {
          return JSON.parse(s.children ?? "") as { "@type"?: string };
        } catch {
          return null;
        }
      })
      .find((p) => p?.["@type"] === "BreadcrumbList") as
      | { itemListElement: { position: number; name: string; item: string }[] }
      | undefined;
    expect(breadcrumb).toBeDefined();
    expect(breadcrumb!.itemListElement.map((i) => i.name)).toEqual(["Home", "Partners"]);
    expect(breadcrumb!.itemListElement.at(-1)?.item).toBe(`${SITE_URL}/partners`);
  });

  it("pricing head carries a Home → Pricing BreadcrumbList", () => {
    const head = getHead(PricingRoute);
    const breadcrumb = head.scripts
      ?.map((s) => {
        try {
          return JSON.parse(s.children ?? "") as { "@type"?: string };
        } catch {
          return null;
        }
      })
      .find((p) => p?.["@type"] === "BreadcrumbList") as
      | { itemListElement: { position: number; name: string; item: string }[] }
      | undefined;
    expect(breadcrumb).toBeDefined();
    expect(breadcrumb!.itemListElement.map((i) => i.name)).toEqual(["Home", "Pricing"]);
    expect(breadcrumb!.itemListElement.at(-1)?.item).toBe(`${SITE_URL}/pricing`);
  });

  it("contact head carries a Home → Contact BreadcrumbList", () => {
    const head = getHead(ContactRoute);
    const breadcrumb = head.scripts
      ?.map((s) => {
        try {
          return JSON.parse(s.children ?? "") as { "@type"?: string };
        } catch {
          return null;
        }
      })
      .find((p) => p?.["@type"] === "BreadcrumbList") as
      | { itemListElement: { position: number; name: string; item: string }[] }
      | undefined;
    expect(breadcrumb).toBeDefined();
    expect(breadcrumb!.itemListElement.map((i) => i.name)).toEqual(["Home", "Contact"]);
    expect(breadcrumb!.itemListElement.at(-1)?.item).toBe(`${SITE_URL}/contact`);
  });

  it("privacy and terms heads carry Home breadcrumb lists, like the other public pages", () => {
    for (const [route, name, path] of [
      [PrivacyRoute, "Privacy Policy", "/privacy"],
      [TermsRoute, "Terms of Service", "/terms"],
    ] as const) {
      const head = getHead(route);
      const breadcrumb = head.scripts
        ?.map((s) => {
          try {
            return JSON.parse(s.children ?? "") as { "@type"?: string };
          } catch {
            return null;
          }
        })
        .find((p) => p?.["@type"] === "BreadcrumbList") as
        | { itemListElement: { position: number; name: string; item: string }[] }
        | undefined;
      expect(breadcrumb, path).toBeDefined();
      expect(breadcrumb!.itemListElement.map((i) => i.name)).toEqual(["Home", name]);
      expect(breadcrumb!.itemListElement.at(-1)?.item).toBe(`${SITE_URL}${path}`);
    }
  });

  it("document language is en-IN, matching the og:locale every page declares", () => {
    const root = readFileSync(resolve(process.cwd(), "src/routes/__root.tsx"), "utf8");
    expect(root).toContain('<html lang="en-IN">');
    const errorPage = readFileSync(resolve(process.cwd(), "src/lib/error-page.ts"), "utf8");
    expect(errorPage).toContain('<html lang="en-IN">');
  });

  it("guide hero images load at high priority; below-fold images stay lazy", () => {
    const heroGuides = [
      "guides.create-restaurant-menu-online.tsx",
      "guides.digital-menu-for-cafes.tsx",
      "guides.how-izzy-helps-your-business-grow.tsx",
      "guides.how-to-sell-online-in-india.tsx",
      "guides.menu-card-in-2-minutes-with-izzy-ai.tsx",
      "guides.qr-menu-for-restaurants.tsx",
      "guides.what-happens-when-customers-see-photos-in-your-menu.tsx",
      "guides.why-restaurants-should-use-a-visual-menu.tsx",
    ];
    for (const file of heroGuides) {
      const source = readFileSync(resolve(process.cwd(), "src/routes", file), "utf8");
      // Exactly one high-priority image per guide: the hero above the
      // fold. The rest keep loading="lazy" so they do not compete.
      expect(source.match(/fetchPriority="high"/g), file).toHaveLength(1);
      expect(source.indexOf('fetchPriority="high"'), file).toBeLessThan(source.indexOf('loading="lazy"'));
    }
  });

  it("every guide image declares width and height so the page does not shift while photos load", () => {
    const guideFiles = [
      "guides.create-restaurant-menu-online.tsx",
      "guides.digital-menu-for-cafes.tsx",
      "guides.how-izzy-helps-your-business-grow.tsx",
      "guides.how-to-sell-online-in-india.tsx",
      "guides.menu-card-in-2-minutes-with-izzy-ai.tsx",
      "guides.qr-menu-for-restaurants.tsx",
      "guides.what-happens-when-customers-see-photos-in-your-menu.tsx",
      "guides.why-restaurants-should-use-a-visual-menu.tsx",
    ];
    for (const file of guideFiles) {
      const source = readFileSync(resolve(process.cwd(), "src/routes", file), "utf8");
      const images = source.match(/<img\n[\s\S]*?\n\s*\/>/g) ?? [];
      expect(images.length, file).toBeGreaterThan(0);
      for (const img of images) {
        // Real pixel dimensions of the referenced file: the browser
        // reserves the aspect-ratio box before the photo arrives,
        // so text below does not jump (layout shift).
        expect(img, file).toMatch(/width=\{\d+\}/);
        expect(img, file).toMatch(/height=\{\d+\}/);
      }
    }
  });

  it("guides with a hero share image declare its real size and alt text in the head tags", () => {
    const heroGuides = [
      "guides.create-restaurant-menu-online.tsx",
      "guides.digital-menu-for-cafes.tsx",
      "guides.how-izzy-helps-your-business-grow.tsx",
      "guides.how-to-sell-online-in-india.tsx",
      "guides.menu-card-in-2-minutes-with-izzy-ai.tsx",
      "guides.qr-menu-for-restaurants.tsx",
      "guides.what-happens-when-customers-see-photos-in-your-menu.tsx",
      "guides.why-restaurants-should-use-a-visual-menu.tsx",
    ];
    for (const file of heroGuides) {
      const source = readFileSync(resolve(process.cwd(), "src/routes", file), "utf8");
      // The share image is the hero photo itself, so the head tags
      // must carry the same size and alt text as the rendered hero.
      const hero = source.match(/<img\n\s+src="[^"]+"\n\s+width=\{(\d+)\}\n\s+height=\{(\d+)\}\n\s+alt="([^"]+)"/);
      expect(hero, file).not.toBeNull();
      expect(source, file).toContain(`ogImageWidth: "${hero![1]}"`);
      expect(source, file).toContain(`ogImageHeight: "${hero![2]}"`);
      expect(source, file).toContain(`ogImageAlt: "${hero![3]}"`);
    }
  });

  it("shop head emits one Product node per catalogue item, with an Offer only for parsed prices", () => {
    const shopWithProducts = {
      suspended: false as const,
      profile: {
        id: "user-1",
        username: "priya",
        display_name: "Priya's Kitchen",
        bio: "Homemade cakes in Pune",
        category: null,
        avatar_url: "https://example.com/avatar.png",
        theme: "light",
        socials: {},
        whatsapp: null,
        upi_id: null,
        suspended: false,
      },
      links: [
        { id: "p1", title: "Chocolate cake", url: "#", kind: "product", price: "₹499", description: "Rich Belgian chocolate.", image_urls: ["https://example.com/cake.webp"], category: null },
        { id: "p2", title: "Sourdough loaf", url: "#", kind: "product", price: "Price on request", description: "Slow-fermented.", image_urls: [], category: null },
      ],
      isPro: false,
    };
    const head = getHead(UsernameRoute, { loaderData: shopWithProducts });
    const script = head.scripts?.find((s) => s.type === "application/ld+json");
    expect(script).toBeDefined();
    const parsed = JSON.parse(script!.children!) as {
      "@graph": { "@type": string; name?: string; offers?: { price: number; priceCurrency: string } }[];
    };
    expect(parsed["@graph"][0]).toMatchObject({ "@type": "Store", name: "Priya's Kitchen" });
    const products = parsed["@graph"].filter((n) => n["@type"] === "Product");
    expect(products).toHaveLength(2);
    expect(products[0]).toMatchObject({ name: "Chocolate cake" });
    expect(products[0]!.offers).toMatchObject({ price: 499, priceCurrency: "INR" });
    expect(products[1]).toMatchObject({ name: "Sourdough loaf" });
    expect(products[1]!.offers).toBeUndefined();
  });

  it("menu head uses Restaurant + MenuItem schema and the lowest variation price", () => {
    const menuWithDishes = {
      suspended: false as const,
      profile: {
        id: "user-2",
        username: "spice-route",
        display_name: "Spice Route",
        bio: null,
        category: "Restaurant",
        avatar_url: null,
        theme: "chai",
        socials: {},
        whatsapp: null,
        upi_id: null,
        suspended: false,
        shop_type: "menu",
      },
      links: [
        {
          id: "d1",
          title: "Chicken Biryani",
          url: "#",
          kind: "product",
          price: "₹299",
          description: "Layered biryani.",
          image_urls: ["https://example.com/biryani.webp"],
          category: "Breads & Rice",
          option_label: "Portion",
          options: ["Half", "Full"],
          option_prices: ["₹199", "₹299"],
        },
      ],
      isPro: false,
    };
    const head = getHead(UsernameRoute, { loaderData: menuWithDishes });
    expect(metaContent(head, "name", "description")).toContain("saved orders at the counter");
    const script = head.scripts?.find((s) => s.type === "application/ld+json");
    expect(script).toBeDefined();
    const parsed = JSON.parse(script!.children!) as {
      "@graph": { "@type": string; name?: string; offers?: { price: number; priceCurrency: string } }[];
    };
    expect(parsed["@graph"][0]).toMatchObject({ "@type": "Restaurant", name: "Spice Route" });
    const menuItems = parsed["@graph"].filter((n) => n["@type"] === "MenuItem");
    expect(menuItems).toHaveLength(1);
    expect(menuItems[0]).toMatchObject({ name: "Chicken Biryani" });
    expect(menuItems[0]!.offers).toMatchObject({ price: 199, priceCurrency: "INR" });
  });

  it("privacy and terms render the site footer, so the legal pages link onward", () => {
    // Both pages were dead ends (header only): no internal links to
    // pricing, guides, partners or contact for visitors or crawlers.
    for (const file of ["privacy.tsx", "terms.tsx"]) {
      const source = readFileSync(resolve(process.cwd(), "src/routes", file), "utf8");
      expect(source, file).toContain("<SiteFooter />");
    }
  });
});
