import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

function publicClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

/**
 * Public storefront data: the profile plus its ENABLED products,
 * in position order. Izzy is shop/catalog only — link-kind
 * rows (legacy data, kept in the DB) are never returned here, so they
 * never appear on the public page.
 */
export const getPublicPage = createServerFn({ method: "GET" })
  .inputValidator((d: { username: string }) => ({ username: String(d.username).toLowerCase().slice(0, 30) }))
  .handler(async ({ data }) => {
    const sb = publicClient();
    // The full select includes the Step 02/06 columns (category,
    // suspended), the WhatsApp orders switch
    // (whatsapp_orders_enabled, migration 0013), the custom
    // brand colour (brand_color, migration 0014) and the
    // shop/menu type (shop_type, migration 0015). If any of
    // them is missing — e.g. a fresh environment where
    // migrations 0006/0008/0013/0014/0015 have not run —
    // PostgREST errors the whole query, which would 404 every
    // shop. Mirror the stats.ts pattern with a cascade: full
    // select, then without shop_type (treated as 'shop' —
    // today's behaviour), then without brand_color (no custom
    // colour — preset theme), then the pre-0013 select (orders
    // treated as ON), then the pre-0006/0008 column set
    // (category=null, suspended=false, orders ON). A missing
    // optional column must never take every storefront down,
    // and a missing 0015/0014/0013 must not lose the category
    // chip or the suspended flag.
    const full = await sb
      .from("profiles")
      .select("id, username, display_name, bio, category, avatar_url, theme, brand_color, shop_type, socials, whatsapp, whatsapp_orders_enabled, upi_id, suspended")
      .eq("username", data.username)
      .maybeSingle();
    type ProfileRow = NonNullable<typeof full.data>;
    let profile: ProfileRow | null = full.data;
    if (full.error) {
      const noShopType = await sb
        .from("profiles")
        .select("id, username, display_name, bio, category, avatar_url, theme, brand_color, socials, whatsapp, whatsapp_orders_enabled, upi_id, suspended")
        .eq("username", data.username)
        .maybeSingle();
      if (noShopType.data) {
        profile = { ...noShopType.data, shop_type: "shop" } as ProfileRow;
      } else if (noShopType.error) {
        const noBrandColor = await sb
          .from("profiles")
          .select("id, username, display_name, bio, category, avatar_url, theme, socials, whatsapp, whatsapp_orders_enabled, upi_id, suspended")
          .eq("username", data.username)
          .maybeSingle();
        if (noBrandColor.data) {
          profile = { ...noBrandColor.data, brand_color: null, shop_type: "shop" } as ProfileRow;
        } else if (noBrandColor.error) {
          const preOrders = await sb
            .from("profiles")
            .select("id, username, display_name, bio, category, avatar_url, theme, socials, whatsapp, upi_id, suspended")
            .eq("username", data.username)
            .maybeSingle();
          if (preOrders.data) {
            profile = { ...preOrders.data, whatsapp_orders_enabled: true, brand_color: null, shop_type: "shop" } as ProfileRow;
          } else if (preOrders.error) {
            const bare = await sb
              .from("profiles")
              .select("id, username, display_name, bio, avatar_url, theme, socials, whatsapp, upi_id")
              .eq("username", data.username)
              .maybeSingle();
            if (bare.data) profile = { ...bare.data, category: null, suspended: false, whatsapp_orders_enabled: true, brand_color: null, shop_type: "shop" } as ProfileRow;
          }
        }
      }
    }
    if (!profile) return null;
    // Suspended shops (Step 06) render as unavailable: no products, no
    // WhatsApp, no tracking — just the state. Only the flag leaves the
    // server; none of the shop's data is returned.
    if (profile.suspended) {
      return { suspended: true as const, username: profile.username, displayName: profile.display_name };
    }
    // Product options (migration 0011) may not exist yet. Try the
    // full select first; on error retry without the option columns
    // and treat every product as having no option. A missing
    // optional column must never take a storefront down.
    // Position decides the order; created_at breaks ties (older
    // rows can share a position) so the shop page matches the
    // dashboard order exactly.
    const fullLinks = await sb
      .from("links")
      .select("id, title, url, kind, price, description, image_urls, category, option_label, options, option_prices")
      .eq("user_id", profile.id).eq("enabled", true).eq("kind", "product").order("position").order("created_at");
    let links = fullLinks.data;
    if (fullLinks.error) {
      // Variation prices (migration 0016) may not exist yet either:
      // retry with options only, then bare. Each step treats the
      // missing data as "base price for every variation".
      const noPrices = await sb
        .from("links")
        .select("id, title, url, kind, price, description, image_urls, category, option_label, options")
        .eq("user_id", profile.id).eq("enabled", true).eq("kind", "product").order("position").order("created_at");
      if (noPrices.data) {
        links = noPrices.data.map((l) => ({ ...l, option_prices: [] as string[] }));
      } else if (noPrices.error) {
        const bareLinks = await sb
          .from("links")
          .select("id, title, url, kind, price, description, image_urls, category")
          .eq("user_id", profile.id).eq("enabled", true).eq("kind", "product").order("position").order("created_at");
        links = (bareLinks.data ?? []).map((l) => ({ ...l, option_label: null, options: [] as string[], option_prices: [] as string[] }));
      }
    }
    const { data: isPro } = await sb.rpc("is_pro", { _uid: profile.id });
    return { suspended: false as const, profile, links: links ?? [], isPro: !!isPro };
  });
