import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { overlayFranchiseDishOptions } from "@/lib/option-prices";
import { gatePublicItems, isOutletLive } from "@/lib/plan-gating";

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

type BrandLookupClient = {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => Promise<{ data: Record<string, unknown> | null }>;
      };
    };
  };
};

/**
 * Franchise outlet menu: top shows ONLY the brand name, never
 * the outlet name (Mukesh, 2026-12-13). Existing outlets were
 * created with the outlet name as display_name, so resolve the
 * brand on read. Returns null for single/shop pages and on any
 * failure — brand lookup is cosmetic and must never take the
 * menu down.
 */
export async function resolveFranchiseBrandName(
  outletUserId: string,
  admin: BrandLookupClient,
): Promise<string | null> {
  try {
    const { data: outletRow } = await admin
      .from("franchise_outlets")
      .select("franchise_id")
      .eq("outlet_user_id", outletUserId)
      .maybeSingle();
    const franchiseId = outletRow?.["franchise_id"];
    if (typeof franchiseId !== "string" || !franchiseId) return null;
    const { data: brandRow } = await admin
      .from("franchises")
      .select("name")
      .eq("id", franchiseId)
      .maybeSingle();
    const brandName = brandRow?.["name"];
    return typeof brandName === "string" && brandName.trim() ? brandName.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Public storefront data: the profile plus its ENABLED products,
 * in position order. Izzy is shop/catalog only — link-kind
 * rows (legacy data, kept in the DB) are never returned here, so they
 * never appear on the public page.
 */
export const getPublicPage = createServerFn({ method: "GET" })
  .inputValidator((d: { username: string }) => ({ username: String(d?.username ?? "").toLowerCase() }))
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
    // Franchise outlet menu: top shows ONLY the brand name,
    // never the outlet name (Mukesh, 2026-12-13). Existing
    // outlets were created with the outlet name as
    // display_name, so resolve the brand here on read. Best
    // effort: any failure keeps the saved display_name and
    // never takes the menu down.
    // Subscription gating: which outlet is this, in creation
    // order? First outlet = free live link; later outlets stay
    // locked until that outlet is Pro (see plan-gating.ts).
    let outletIndex: number | null = null;
    // Fail closed (backend audit 2026-12-18): if we cannot prove
    // this page is not a locked later outlet, serve the locked
    // page, never the menu. Brand cosmetics stay best-effort.
    let outletLookupFailed = false;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: outletRow, error: outletError } = await supabaseAdmin
        .from("franchise_outlets")
        .select("franchise_id")
        .eq("outlet_user_id", profile.id)
        .maybeSingle();
      if (outletError && !["42P01","PGRST205"].includes(outletError.code ?? "")) outletLookupFailed = true;
      const franchiseId = (outletRow as { franchise_id?: string } | null)?.franchise_id;
      if (franchiseId) {
        const { data: outletRows, error: outletRowsError } = await supabaseAdmin
          .from("franchise_outlets")
          .select("outlet_user_id, created_at")
          .eq("franchise_id", franchiseId)
          .order("created_at");
        if (outletRowsError && !["42P01","PGRST205"].includes(outletRowsError.code ?? "")) outletLookupFailed = true;
        const idx = (outletRows ?? []).findIndex(
          (o) => (o as { outlet_user_id?: string }).outlet_user_id === profile.id,
        );
        if (idx >= 0) outletIndex = idx;
        else outletLookupFailed = true;
        const { data: brandRow } = await supabaseAdmin
          .from("franchises")
          .select("name, owner_user_id")
          .eq("id", franchiseId)
          .maybeSingle();
        const brand = brandRow as { name?: string; owner_user_id?: string } | null;
        const brandName = brand?.name?.trim();
        if (brandName) profile = { ...profile, display_name: brandName };
        // Brand identity from the head-office Profile (logo,
        // tag, Show tag switch — Mukesh, 2026-12-13) shows on
        // every outlet menu, over the outlet's own saved values.
        if (brand?.owner_user_id) {
          const { data: ownerRow } = await supabaseAdmin
            .from("profiles")
            .select("avatar_url, category, socials")
            .eq("id", brand.owner_user_id)
            .maybeSingle();
          const owner = ownerRow as {
            avatar_url?: string | null;
            category?: string | null;
            socials?: Record<string, string> | null;
          } | null;
          if (owner) {
            profile = {
              ...profile,
              avatar_url: owner.avatar_url ?? profile.avatar_url,
              category: owner.category ?? null,
              socials: {
                ...((profile.socials as Record<string, string> | null) ?? {}),
                ...(owner.socials?.show_tag !== undefined
                  ? { show_tag: owner.socials.show_tag }
                  : {}),
                // Category tabs switch from head-office Profile
                // applies to every outlet QR menu too.
                ...(owner.socials?.show_category_tabs !== undefined
                  ? { show_category_tabs: owner.socials.show_category_tabs }
                  : {}),
                ...(owner.socials?.menu_look !== undefined
                  ? { menu_look: owner.socials.menu_look }
                  : {}),
                // Show cart total switch from head-office
                // Profile applies to every outlet QR menu too.
                ...(owner.socials?.show_cart_total !== undefined
                  ? { show_cart_total: owner.socials.show_cart_total }
                  : {}),
              },
            } as ProfileRow;
          }
        }
      }
    } catch {
      // Brand lookup is cosmetic, but outlet gating is not:
      // unknown outlet status must not leak a locked menu.
      outletLookupFailed = true;
    }
    // Suspended shops (Step 06) render as unavailable: no products, no
    // WhatsApp, no tracking — just the state. Only the flag leaves the
    // server; none of the shop's data is returned.
    if (profile.suspended) {
      return { suspended: true as const, locked: false as const, username: profile.username, displayName: profile.display_name };
    }
    const { data: isProData, error: isProError } = await sb.rpc("is_pro", { _uid: profile.id });
    if (isProError) outletLookupFailed = true;
    const isPro = !isProError && !!isProData;
    // Locked outlet: registered in the database, not live until
    // this outlet's Pro subscription is active. No menu, no
    // WhatsApp, no items leave the server.
    if (outletLookupFailed || !isOutletLive(outletIndex, isPro)) {
      return {
        suspended: false as const,
        locked: true as const,
        username: profile.username,
        displayName: profile.display_name,
      };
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
      .select("id, title, url, kind, price, description, image_urls, category, option_label, options, option_prices, franchise_dish_id")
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
        links = noPrices.data.map((l) => ({ ...l, option_prices: [] as string[], franchise_dish_id: null as string | null }));
      } else if (noPrices.error) {
        const bareLinks = await sb
          .from("links")
          .select("id, title, url, kind, price, description, image_urls, category")
          .eq("user_id", profile.id).eq("enabled", true).eq("kind", "product").order("position").order("created_at");
        links = (bareLinks.data ?? []).map((l) => ({ ...l, option_label: null, options: [] as string[], option_prices: [] as string[], franchise_dish_id: null as string | null }));
      }
    }
    // Franchise rows published before the owner updated a dish
    // keep stale fields until the next publish, so customers
    // saw no sizes (Mukesh, 2026-12-13). The master dish is the
    // source of truth: overlay its fields on read. Best effort
    // — any failure keeps the published rows and never takes
    // the menu down.
    try {
      const dishIds = [...new Set((links ?? []).map((l) => l.franchise_dish_id).filter(Boolean))] as string[];
      if (dishIds.length > 0) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: masterDishes } = await supabaseAdmin
          .from("franchise_dishes")
          .select("id, name, description, category, image_urls, option_label, options, option_prices")
          .in("id", dishIds);
        if (masterDishes?.length) {
          links = overlayFranchiseDishOptions(links ?? [], masterDishes as never);
        }
      }
    } catch {
      // Dish repair is best effort; the menu must still load.
    }
    // Free plan: customers see the first 5 items only; the rest
    // stay saved and hidden. Enforced here on the server, so
    // hidden items never reach the browser.
    // Internal dish ids never leave the server.
    const publicLinks = (links ?? []).map(({ franchise_dish_id: _fd, ...rest }) => rest);
    const gated = gatePublicItems(publicLinks, isPro);
    return {
      suspended: false as const,
      locked: false as const,
      profile,
      links: gated.visible,
      hiddenCount: gated.hiddenCount,
      isPro,
    };
  });
