/**
 * Shared SEO helpers: canonical URLs, Open Graph / Twitter tags,
 * FAQ structured data, and the sitemap builder. Pure functions only —
 * no network, no env — so every helper is unit-testable.
 *
 * Only facts go into structured data: page titles, descriptions and
 * Q&A that are actually rendered on the page. No ratings, reviews,
 * statistics or testimonials are claimed anywhere.
 */
import { RESERVED } from "./themes";

export const SITE_URL = "https://izzytag.shop";

/** Default share image: the branded Izzy link-preview banner
 *  (1200×630, public/og-image.jpg). Shop pages override this with
 *  the seller's own avatar when one exists. */
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`;

/** Pixel size of DEFAULT_OG_IMAGE, for og:image:width/height. */
export const DEFAULT_OG_IMAGE_WIDTH = "1200";
export const DEFAULT_OG_IMAGE_HEIGHT = "630";

/** Alt text for DEFAULT_OG_IMAGE, for og:image:alt/twitter:image:alt.
 *  Describes the banner itself; only claimed for that image. */
export const DEFAULT_OG_IMAGE_ALT =
  "Izzy — Your menu card in 2 minutes. izzytag.shop, with a phone showing a restaurant menu.";

/**
 * Escape serialized JSON for safe embedding in a <script> block.
 * JSON.stringify does not escape < > &, so a value containing
 * </script> could otherwise break out of the block. \uXXXX escapes
 * are valid JSON and keep the HTML parser from ever seeing a tag.
 * Mirrors the escaping in src/routes/$username.tsx (the H1 fix).
 */
export function escapeJsonLd(serialized: string): string {
  return serialized
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export type FaqEntry = { q: string; a: string };

/**
 * FAQPage JSON-LD for a page's own rendered Q&A. Only ever pass
 * questions and answers that are actually rendered on the page —
 * search engines require the visible content to match.
 */
export function faqPageJsonLd(faqs: readonly FaqEntry[]): string {
  return escapeJsonLd(
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      // FAQs are written in Indian English, matching the en-IN
      // document language and og:locale every public page declares.
      inLanguage: "en-IN",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    }),
  );
}

/**
 * Guide URLs deleted in the Nov 2026 slim-down, and where each one
 * moved to. The old slugs 404 live with no redirect; server.ts
 * 301s them so old links, shares and any indexed copies land on
 * the live guide instead of a dead page.
 */
export const LEGACY_GUIDE_REDIRECTS: Readonly<Record<string, string>> = {
  "/guides/sell-on-whatsapp-without-website": "/guides/sell-on-whatsapp",
  "/guides/instagram-bio-link": "/guides/instagram-bio-shop-link-setup",
};

/**
 * Article JSON-LD for a guide: headline + description must match the
 * article's own rendered H1 and intro — search engines require the
 * visible content to match. Author/publisher are the platform
 * itself; no author person, date or rating is claimed.
 */
export function articleJsonLd(opts: { title: string; description: string; path: string; image?: string }): string {
  const article: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.title,
    description: opts.description,
    // Guides are written in Indian English, matching the en-IN
    // document language and og:locale every public page declares.
    inLanguage: "en-IN",
    mainEntityOfPage: `${SITE_URL}${opts.path}`,
    author: { "@type": "Organization", name: "izzy", url: `${SITE_URL}/` },
    publisher: {
      "@type": "Organization",
      name: "izzy",
      url: `${SITE_URL}/`,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/favicon.png` },
    },
  };
  if (opts.image?.startsWith("https://")) article.image = opts.image;
  return escapeJsonLd(JSON.stringify(article));
}

export type BreadcrumbItem = { name: string; path: string };

/**
 * BreadcrumbList JSON-LD for a page's visible position in the site
 * (for example Home → Guides → one guide). Paths are site-relative;
 * the helper absolutises them against SITE_URL.
 */
export function breadcrumbJsonLd(items: readonly BreadcrumbItem[]): string {
  return escapeJsonLd(
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      // Breadcrumb names are written in Indian English, matching the
      // en-IN document language and og:locale every public page
      // declares, as the Article and FAQ data already do.
      inLanguage: "en-IN",
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        item: `${SITE_URL}${item.path}`,
      })),
    }),
  );
}

/**
 * ItemList JSON-LD for an index page that renders a list of links
 * (for example the guides index). Names and order must match the
 * cards actually rendered; paths are site-relative and are
 * absolutised against SITE_URL.
 */
export function itemListJsonLd(items: readonly BreadcrumbItem[]): string {
  return escapeJsonLd(
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "ItemList",
      // List names are written in Indian English, matching the
      // en-IN document language and og:locale every public page
      // declares, as the Article, FAQ and breadcrumb data do.
      inLanguage: "en-IN",
      numberOfItems: items.length,
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        url: `${SITE_URL}${item.path}`,
      })),
    }),
  );
}

/**
 * Parse a seller-typed price tag such as "₹499" or "$12.50" into a
 * numeric amount + ISO currency. Only the currency the symbol
 * actually states is claimed; anything else returns null and the
 * product simply gets no Offer in its structured data.
 */
export function parsePriceTag(price: string | null | undefined): { amount: number; currency: string } | null {
  if (!price) return null;
  const trimmed = price.trim();
  const match = /^([₹$])\s*([\d,]+(?:\.\d{1,2})?)$/.exec(trimmed);
  if (!match) return null;
  const amount = Number(match[2].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, currency: match[1] === "₹" ? "INR" : "USD" };
}

export type ProductJsonLdInput = {
  name: string;
  description?: string | null;
  image?: string | null;
  /** Seller-typed price tag, e.g. "₹499". */
  price?: string | null;
};

/**
 * Product JSON-LD for one catalogue item, built only from the
 * seller's own saved fields. An Offer is included only when the
 * price tag parses to a real amount + currency (see parsePriceTag).
 */
function catalogueItemJsonLd(product: ProductJsonLdInput, shopUrl: string, type: "Product" | "MenuItem") {
  const item: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": type,
    name: product.name,
    url: shopUrl,
  };
  if (product.description) item.description = product.description;
  if (product.image?.startsWith("https://")) item.image = product.image;
  const parsed = parsePriceTag(product.price);
  if (parsed) {
    item.offers = {
      "@type": "Offer",
      price: parsed.amount,
      priceCurrency: parsed.currency,
      availability: "https://schema.org/InStock",
      url: shopUrl,
    };
  }
  return item;
}

export function productJsonLd(product: ProductJsonLdInput, shopUrl: string) {
  return catalogueItemJsonLd(product, shopUrl, "Product");
}

/**
 * MenuItem JSON-LD for one dish on a Menu Card page. Same
 * seller-field rules as Product: an Offer is included only when
 * the price tag parses to a real amount + currency.
 */
export function menuItemJsonLd(product: ProductJsonLdInput, shopUrl: string) {
  return catalogueItemJsonLd(product, shopUrl, "MenuItem");
}

/** Public static routes that belong in the sitemap. Update this list
 *  when adding or removing a public route. Deliberately excludes
 *  /auth (noindex) and /dashboard, /admin, /onboarding (private). */
export const STATIC_SITEMAP_PATHS: readonly string[] = [
  "/",
  "/pricing",
  "/guides",
  "/guides/how-to-sell-online-in-india",
  "/guides/sell-on-whatsapp",
  "/guides/instagram-bio-shop-link-setup",
  "/guides/free-online-catalogue-india",
  "/guides/qr-menu-for-restaurants",
  "/guides/create-restaurant-menu-online",
  "/guides/digital-menu-for-cafes",
  "/guides/menu-card-in-2-minutes-with-izzy-ai",
  "/guides/why-restaurants-should-use-a-visual-menu",
  "/guides/how-izzy-helps-your-business-grow",
  "/guides/what-happens-when-customers-see-photos-in-your-menu",
  "/must-visit-restaurants-2027",
  "/must-visit-restaurants-2027/bhopal",
  "/must-visit-restaurants-2027/mumbai",
  "/must-visit-restaurants-2027/indore",
  "/must-visit-restaurants-2027/delhi",
  "/must-visit-restaurants-2027/bengaluru",
  "/must-visit-restaurants-2027/pune",
  "/must-visit-restaurants-2027/hyderabad",
  "/must-visit-restaurants-2027/chennai",
  "/must-visit-restaurants-2027/kolkata",
  "/must-visit-restaurants-2027/jaipur",
  "/partners",
  "/contact",
  "/terms",
  "/privacy",
];

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Build a sitemap document from site paths (e.g. "/pricing" and
 *  "/username"). Duplicates are dropped; URLs are XML-escaped. */
export function buildSitemapXml(paths: readonly string[]): string {
  const urls = [...new Set(paths)]
    .map((p) => `  <url>\n    <loc>${escapeXml(`${SITE_URL}${p}`)}</loc>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/**
 * First path segments that are real routes, not shops. A username
 * equal to one of these could never render as a shop (static routes
 * win over /$username), so it must never appear in the sitemap.
 * That is exactly the reserved-username list (themes.ts), plus
 * "shop", kept out of the sitemap as a generic word.
 */
const SITEMAP_EXCLUDED_USERNAMES = new Set([...RESERVED, "shop"]);

/** True when a profile username may appear in the sitemap: valid
 *  username format and not a name that collides with a real route. */
export function isSitemapEligibleUsername(username: string | null | undefined): username is string {
  if (!username) return false;
  if (!/^[a-z0-9_]{3,30}$/.test(username)) return false;
  return !SITEMAP_EXCLUDED_USERNAMES.has(username);
}

export type SeoHeadOptions = {
  title: string;
  description: string;
  /** Path below the site root, e.g. "/pricing". Used for the
   *  canonical URL and og:url. */
  path: string;
  /** Defaults to `title`. */
  ogTitle?: string;
  /** Defaults to `description`. */
  ogDescription?: string;
  /** Defaults to "website". */
  ogType?: string;
  /** Section for article pages, emitted as article:section
   *  alongside og:type "article" (for example "Guides"). Only
   *  pass the section the page actually sits in. */
  articleSection?: string;
  /** Defaults to the repo-owned share image. */
  ogImage?: string;
  /** Pixel size + alt text of a custom ogImage, for
   *  og:image:width/height/alt. Only pass the image's real size
   *  and a description of that image; the default banner's are
   *  filled in automatically. */
  ogImageWidth?: string;
  ogImageHeight?: string;
  ogImageAlt?: string;
  /** Optional robots directive, e.g. "noindex" for auth/demo pages
   *  that still need canonical + social tags for shared links. */
  robots?: string;
};

/**
 * Standard head tags for a public page: unique title and description,
 * canonical URL, and Open Graph + Twitter Card tags. Pass the page's
 * existing title/description strings — this helper only adds the
 * tags that were missing, it never rewrites page copy.
 */
/**
 * MIME type of a share image from its file extension, for
 * og:image:type — scrapers can decide support without fetching the
 * file first. Returns undefined when the URL carries no known image
 * extension (for example a signed avatar URL), so no type is ever
 * claimed blindly.
 */
function ogImageType(imageUrl: string): string | undefined {
  const path = imageUrl.split(/[?#]/)[0].toLowerCase();
  if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".gif")) return "image/gif";
  if (path.endsWith(".avif")) return "image/avif";
  return undefined;
}

export function seoHead({
  title,
  description,
  path,
  ogTitle,
  ogDescription,
  ogType = "website",
  articleSection,
  ogImage = DEFAULT_OG_IMAGE,
  ogImageWidth,
  ogImageHeight,
  ogImageAlt,
  robots,
}: SeoHeadOptions) {
  const url = `${SITE_URL}${path}`;
  return {
    meta: [
      { title },
      ...(robots ? [{ name: "robots", content: robots }] : []),
      { name: "description", content: description },
      { property: "og:title", content: ogTitle ?? title },
      { property: "og:description", content: ogDescription ?? description },
      { property: "og:type", content: ogType },
      ...(articleSection ? [{ property: "article:section", content: articleSection }] : []),
      { property: "og:site_name", content: "izzy" },
      { property: "og:locale", content: "en_IN" },
      { property: "og:url", content: url },
      { property: "og:image", content: ogImage },
      // og:image:secure_url is the HTTPS form of og:image; only
      // claimed when the image URL itself is already HTTPS, so a
      // non-HTTPS image never gets a secure URL invented for it.
      ...(ogImage.startsWith("https://") ? [{ property: "og:image:secure_url", content: ogImage }] : []),
      ...(ogImageType(ogImage) ? [{ property: "og:image:type", content: ogImageType(ogImage) as string }] : []),
      // Dimensions and alt text: the default banner's are known;
      // a custom ogImage only gets them when the page passes its
      // real size and alt text, so nothing is claimed blindly.
      ...(ogImage === DEFAULT_OG_IMAGE
        ? [
            { property: "og:image:width", content: DEFAULT_OG_IMAGE_WIDTH },
            { property: "og:image:height", content: DEFAULT_OG_IMAGE_HEIGHT },
            { property: "og:image:alt", content: DEFAULT_OG_IMAGE_ALT },
          ]
        : [
            ...(ogImageWidth ? [{ property: "og:image:width", content: ogImageWidth }] : []),
            ...(ogImageHeight ? [{ property: "og:image:height", content: ogImageHeight }] : []),
            ...(ogImageAlt ? [{ property: "og:image:alt", content: ogImageAlt }] : []),
          ]),
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:url", content: url },
      { name: "twitter:title", content: ogTitle ?? title },
      { name: "twitter:description", content: ogDescription ?? description },
      { name: "twitter:image", content: ogImage },
      ...(ogImage === DEFAULT_OG_IMAGE
        ? [{ name: "twitter:image:alt", content: DEFAULT_OG_IMAGE_ALT }]
        : ogImageAlt
          ? [{ name: "twitter:image:alt", content: ogImageAlt }]
          : []),
    ],
    links: [
      { rel: "canonical", href: url },
      // Self-referencing hreflang: the site is written in Indian
      // English (en-IN document language, og:locale en_IN), and the
      // same URL is the fallback for every other locale. Omitted on
      // noindex pages, where hreflang would be ignored anyway.
      ...(robots?.includes("noindex")
        ? []
        : [
            { rel: "alternate", hrefLang: "en-IN", href: url },
            { rel: "alternate", hrefLang: "x-default", href: url },
          ]),
    ],
  };
}
