import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { trackProductView, trackShopView, trackWhatsappClick } from "@/lib/track";
import { getPublicPage } from "@/lib/public-page.functions";
import { PublicProfile } from "@/components/PublicProfile";
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
  SITE_URL,
  escapeJsonLd,
  menuItemJsonLd,
  productJsonLd,
} from "@/lib/seo";
import { lowestOptionPrice } from "@/lib/option-prices";
import { shopTypeOf } from "@/lib/shop-type";
import { effectiveTheme } from "@/lib/themes";
import { effectiveIsPro } from "@/lib/billing";

export const Route = createFileRoute("/$username")({
  loader: async ({ params }) => {
    const data = await getPublicPage({ data: { username: params.username } });
    if (!data) throw notFound();
    return data;
  },
  // Shown while the shop loads (client-side navigation): a neutral,
  // on-brand skeleton in the app tokens — the seller's theme isn't
  // known until the loader returns, so no theme colours are used.
  pendingComponent: ShopLoading,
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Page not found — izzy" }, { name: "robots", content: "noindex" }] };
    if (loaderData.suspended) return { meta: [{ title: "Page unavailable — izzy" }, { name: "robots", content: "noindex" }] };
    if (loaderData.locked) return { meta: [{ title: "Menu coming soon — izzy" }, { name: "robots", content: "noindex" }] };
    const p = loaderData.profile;
    const name = p.display_name || p.username;
    const menuMode = shopTypeOf(p) === "menu";
    const title = `${name} (@${p.username}) | izzy`;
    const desc = p.bio || (menuMode ? `View ${name}'s menu — dishes, prices and saved orders at the counter.` : `Shop ${name}'s products — order on WhatsApp.`);
    const shopUrl = `${SITE_URL}/${p.username}`;
    const meta = [
      { title },
      { name: "description", content: desc },
      { property: "og:title", content: title },
      { property: "og:description", content: desc },
      { property: "og:type", content: "profile" },
      // Same site name and locale every seoHead page declares, so a
      // shared shop/menu link is attributed to izzy in Indian English.
      { property: "og:site_name", content: "izzy" },
      { property: "og:locale", content: "en_IN" },
      { property: "og:url", content: shopUrl },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: desc },
    ];
    // Share image: the seller's avatar when one is set, otherwise the
    // repo-owned default — every shop share should carry an image.
    const shareImage = p.avatar_url?.startsWith("https://") ? p.avatar_url : DEFAULT_OG_IMAGE;
    meta.push({ property: "og:image", content: shareImage }, { name: "twitter:image", content: shareImage });
    // Dimensions only for the default banner (seller avatars vary).
    if (shareImage === DEFAULT_OG_IMAGE) {
      meta.push(
        { property: "og:image:width", content: DEFAULT_OG_IMAGE_WIDTH },
        { property: "og:image:height", content: DEFAULT_OG_IMAGE_HEIGHT },
      );
    }
    // Structured data for the shop itself — built only from the
    // business's own saved fields (name, link, description, photo).
    const store: {
      "@type": string;
      name: string;
      url: string;
      description?: string;
      image?: string;
    } = {
      "@type": menuMode ? "Restaurant" : "Store",
      // A loaded shop always has a username (the loader fetches by
      // it); the final fallback only satisfies the nullable types.
      name: name ?? p.username ?? "",
      url: `https://izzytag.shop/${p.username}`,
    };
    if (p.bio) store.description = p.bio;
    const avatar = p.avatar_url;
    if (avatar?.startsWith("https://")) store.image = avatar;
    // One Product/MenuItem node per catalogue item, from the
    // seller's own saved fields (name, description, photo, price
    // tag). Variation prices use the lowest effective price, matching
    // the storefront card. An Offer is included only when the price
    // tag parses to a real amount + currency — see parsePriceTag.
    const itemJsonLd = menuMode ? menuItemJsonLd : productJsonLd;
    const productItems = (loaderData.links ?? []).map((link) =>
      itemJsonLd(
        {
          name: link.title,
          description: link.description,
          image: link.image_urls?.[0] ?? null,
          price: lowestOptionPrice(link).price ?? link.price,
        },
        shopUrl,
      ),
    );
    // Escape the serialized JSON: the fields come from the seller,
    // and JSON.stringify does not escape < > &, so a bio containing
    // </script> could otherwise break out of this script block and run
    // code in every visitor's browser. \uXXXX escapes are valid JSON
    // and keep the HTML parser from ever seeing a closing tag.
    const jsonLd = escapeJsonLd(
      JSON.stringify({ "@context": "https://schema.org", "@graph": [store, ...productItems] }),
    );
    return { meta, links: [{ rel: "canonical", href: shopUrl }], scripts: [{ type: "application/ld+json", children: jsonLd }] };
  },
  notFoundComponent: () => (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-bold">This page isn't here yet</h1>
      <p className="text-muted-foreground">Grab this username for your own izzy page.</p>
      <Link to="/auth" className="flex min-h-[52px] items-center rounded-full bg-primary px-8 text-lg font-semibold text-primary-foreground">Create your page</Link>
    </div>
  ),
  component: PublicPage,
});

function ShopLoading() {
  return (
    <div className="min-h-screen bg-background px-4 pt-10 pb-28 text-foreground sm:px-5" aria-busy="true" aria-label="Loading shop">
      <div className="mx-auto w-full max-w-5xl animate-pulse">
        <div className="flex items-start gap-4 sm:gap-5">
          <div className="h-16 w-16 shrink-0 rounded-full bg-muted sm:h-20 sm:w-20" />
          <div className="min-w-0 flex-1 space-y-2.5 pt-1">
            <div className="h-7 w-48 max-w-full rounded-lg bg-muted" />
            <div className="h-4 w-32 rounded-lg bg-muted" />
            <div className="h-4 w-72 max-w-full rounded-lg bg-muted" />
          </div>
        </div>
        <div className="mt-8 columns-2 gap-4 sm:columns-3 lg:columns-4">
          {[176, 220, 150, 200, 168, 232].map((h) => (
            <div key={h} className="mb-4 break-inside-avoid rounded-[24px] bg-muted" style={{ height: h }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PublicPage() {
  const data = Route.useLoaderData();
  // Suspended shop: a plain unavailable state — no products, no
  // WhatsApp button, and the tracking effect below never mounts.
  if (data.suspended) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-3xl font-bold">This page is temporarily unavailable</h1>
        <p className="max-w-md text-muted-foreground">
          {data.displayName ? `${data.displayName} can't take orders right now. ` : ""}Please check back later.
        </p>
        <Link to="/" className="flex min-h-[52px] items-center rounded-full bg-primary px-8 text-lg font-semibold text-primary-foreground">Go to izzy</Link>
      </div>
    );
  }
  if (data.locked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-3xl font-bold">{data.displayName || "This outlet"} — menu coming soon</h1>
        <p className="max-w-md text-muted-foreground">
          This outlet&apos;s menu is not live yet. Please visit our other outlet, or check back soon.
        </p>
        <Link to="/" className="flex min-h-[52px] items-center rounded-full bg-primary px-8 text-lg font-semibold text-primary-foreground">Go to izzy</Link>
      </div>
    );
  }
  return <LiveShop data={data} />;
}

type LiveData = Extract<Awaited<ReturnType<typeof getPublicPage>>, { suspended: false; locked: false }>;

function LiveShop({ data }: { data: LiveData }) {
  const { profile, links, isPro } = data;
  const pro = effectiveIsPro(isPro);
  // Analytics (Step 04, lib/track.ts): one shop view per visitor
  // session, a product view when a customer opens a product's
  // details, a WhatsApp click when they tap Order/Book. The shop
  // owner is never counted, and tracking never blocks the page.
  useEffect(() => {
    trackShopView(profile.id);
  }, [profile.id]);
  const onClick = (id: string) => trackWhatsappClick(profile.id, id);
  const onProductView = (id: string) => trackProductView(profile.id, id);
  // The main page IS the storefront: the loader returns the enabled
  // products, and PublicProfile renders them as the
  // catalogue under the store header.
  return (
    <PublicProfile
      data={{ ...profile, socials: (profile.socials as Record<string, string>) ?? {}, links }}
      theme={effectiveTheme(profile.theme, pro)}
      showBranding={!pro}
      isPro={pro}
      reportable
      onLinkClick={onClick}
      onProductView={onProductView}
    />
  );
}
