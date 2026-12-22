import { useEffect, useRef, useState } from "react";
import { Instagram, Youtube, Twitter, Linkedin, MessageCircle, IndianRupee, Link as LinkIcon, ShoppingBag } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { isCompleteSocial, SOCIALS, socialUrl, upiLink, type ThemeId } from "@/lib/themes";
import { menuLookOf, showCartTotalOf, showCategoryTabsOf, visibleTag } from "@/lib/profile-identity";
import { brandColorStyle, effectiveBrandColor } from "@/lib/brand-color";
import { isCatalogueProduct } from "@/lib/catalogue";
import { ordersEnabled } from "@/lib/whatsapp-orders";
import { isMenu } from "@/lib/shop-type";
import { deriveCategories, filterByCategory } from "@/lib/category-tabs";
import { addToCart, cartStorageKey, parseCart, removeFromCart, serializeCart, setCartQuantity, type CartEntry } from "@/lib/cart";
import { cardPriceLabel, optionPriceFor } from "@/lib/option-prices";
import { CatalogueCard, type CatalogueItem } from "@/components/CatalogueCard";
import { ReportShopButton } from "@/components/ReportShopButton";
import { CartButton, CartSheet } from "@/components/WhatsAppCart";

const ICONS: Record<string, typeof Instagram> = { instagram: Instagram, youtube: Youtube, x: Twitter, linkedin: Linkedin, whatsapp: MessageCircle };

export type PublicData = {
  display_name: string | null;
  username: string | null;
  bio: string | null;
  category?: string | null;
  avatar_url: string | null;
  socials: Record<string, string>;
  whatsapp: string | null;
  /** Seller's WhatsApp orders switch (migration 0013). Missing/null = ON. */
  whatsapp_orders_enabled?: boolean | null;
  /** Pro custom theme colours, JSON {"bg","btn","text"} (migration 0014). Missing/null = preset theme. */
  brand_color?: string | null;
  /** 'shop' | 'menu' (migration 0015). Missing/null/unknown = shop. Menu = saved order without prices, no WhatsApp ordering. */
  shop_type?: string | null;
  upi_id: string | null;
  links: { id: string; title: string; url: string; kind?: string; price?: string | null; description?: string | null; image_urls?: string[]; category?: string | null; option_label?: string | null; options?: string[]; option_prices?: string[] }[];
};

/**
 * The public storefront — the only public page Izzy has. Store header
 * (logo, store name, bio), socials, an optional UPI pay block, then the
 * catalogue: every product row together in one Pinterest masonry,
 * ordered by position. Link-kind rows are never shown (the
 * server already excludes them; the filter here keeps dashboard
 * previews honest too, since they pass raw rows).
 */
export function PublicProfile({ data, theme, showBranding, onLinkClick, onProductView, compact, reportable, demoMode, isPro, shopNameHeading = true, categoryTabsInPreview = false, cartInPreview = false }: {
  data: PublicData; theme: ThemeId; showBranding: boolean; onLinkClick?: (id: string) => void; onProductView?: ((id: string) => void) | undefined; compact?: boolean; reportable?: boolean; demoMode?: boolean | undefined;
  /** Pro shops may override the preset theme with a custom brand colour; free shops ignore brand_color (mirrors effectiveTheme). */
  isPro?: boolean | undefined;
  /** False for decorative embeds (homepage phone mockup) so the host page keeps exactly one H1. */
  shopNameHeading?: boolean | undefined;
  /** Compact dashboard Preview tab: show the same category tabs
      customers see on the QR menu (Mukesh, 2026-12-13). Decorative
      compact embeds leave this off. */
  categoryTabsInPreview?: boolean | undefined;
  /** Compact dashboard Preview: working in-memory cart so the
      owner sees exactly what customers see, including the
      Show cart total switch. Never saved to the phone. */
  cartInPreview?: boolean | undefined;
}) {
  const [showUpi, setShowUpi] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  // Which product's full-screen view is open (lifted here so buyers
  // can move between products inside the view without returning
  // to the grid).
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const name = data.display_name || data.username || "";
  // Business tag (Restaurant / Cafe …) only when the owner
  // left Show tag on in Profile (Mukesh, 2026-12-13).
  const tag = visibleTag(data.category, data.socials);
  // Seller's WhatsApp orders switch (migration 0013): when OFF the
  // shop stays fully visible but every WhatsApp path goes away —
  // order buttons, cart, and the WhatsApp social icon too, so a
  // paused shop never shows a WhatsApp option. Demo shops are
  // never paused.
  const acceptingOrders = demoMode || ordersEnabled(data);
  // Menu Card mode: prices stay on the items, Add to cart still
  // saves the order, but WhatsApp is removed entirely — no
  // order buttons, no checkout, no WhatsApp social icon. The
  // orders ON/OFF switch still pauses the saved order too.
  const menuMode = isMenu(data);
  const socials = Object.entries(data.socials || {}).filter(([k, v]) => SOCIALS.some((x) => x.key === k) && isCompleteSocial(k, v) && ((acceptingOrders && !menuMode) || k !== "whatsapp"));
  const items = data.links.filter(isCatalogueProduct);
  // Category tabs: small pills under the header ("All |
  // Starters | Main Course") filtering the grid, derived from
  // the items' own categories. Shown on the live QR page and in
  // the dashboard Preview tab (categoryTabsInPreview) so preview
  // matches customer view, only when there are 2+ categories,
  // and only while the owner's Profile switch is ON (default).
  const categories = deriveCategories(items);
  const showCategoryTabs =
    showCategoryTabsOf(data.socials) &&
    categories.length >= 2 &&
    (!compact || categoryTabsInPreview);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const visibleItems = showCategoryTabs ? filterByCategory(items, activeCategory) : items;
  // Menu look (Mukesh, 2026-12-15): List look renders every dish as
  // a clean row; Photo look keeps cards for dishes with a photo and
  // rows for dishes without one, so a photo-less menu never looks
  // empty. Shop pages keep today's cards untouched.
  const listLook = menuMode && menuLookOf(data.socials) === "list";
  const photoItems = listLook ? [] : visibleItems.filter((l) => !menuMode || (l.image_urls?.length ?? 0) > 0);
  const listItems = listLook ? visibleItems : menuMode ? visibleItems.filter((l) => (l.image_urls?.length ?? 0) === 0) : [];
  const categoryTabs = showCategoryTabs ? (
    <div className="mt-3 flex w-full gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Categories">
      {[null, ...categories].map((category) => {
        const selected = activeCategory === category;
        return (
          <button
            key={category ?? "__all"}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => { setActiveCategory(category); setOpenItemId(null); }}
            className={`flex min-h-[44px] max-w-[220px] shrink-0 items-center rounded-full px-4 py-2 text-left text-sm font-semibold leading-tight shadow-sm transition active:scale-95 ${selected ? "bg-page-fg text-page-bg" : "border border-page-border bg-page-btn text-page-btn-fg"}`}
          >
            <span className="line-clamp-2 break-words">{category ?? "All"}</span>
          </button>
        );
      })}
    </div>
  ) : null;
  // Buyer cart: live storefronts and demo shops only — compact
  // dashboard previews are static illustrations and get no cart.
  // Saved on the buyer's phone per shop; restored lines drop
  // products that no longer exist and take current prices.
  // When the seller has paused WhatsApp orders the whole cart
  // goes away (no cart button, no Add to cart) and the product
  // view shows the paused note instead.
  const cartEnabled = (!compact || cartInPreview) && !!data.username && acceptingOrders;
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const cartLoaded = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => {
    cartLoaded.current = false;
    if (!cartEnabled || compact || !data.username) return;
    try {
      setCart(parseCart(window.localStorage.getItem(cartStorageKey(data.username)), itemsRef.current));
    } catch {
      setCart([]);
    }
    cartLoaded.current = true;
  }, [cartEnabled, data.username]);
  useEffect(() => {
    if (!cartEnabled || compact || !data.username || !cartLoaded.current) return;
    try {
      window.localStorage.setItem(cartStorageKey(data.username), serializeCart(cart));
    } catch {
      // Storage full or blocked: the cart still works for this visit.
    }
  }, [cart, cartEnabled, data.username]);
  const handleAddToCart = (item: CatalogueItem, option: string, quantity: number) => {
    // The cart line carries the chosen variation's price (base
    // price when the variation has none of its own).
    setCart((prev) => addToCart(prev, { ...item, price: optionPriceFor(item, option) }, item.option_label?.trim() || "Option", option, quantity));
  };
  const btn = "flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full border border-page-border bg-page-btn px-5 py-3.5 text-center text-base font-semibold text-page-btn-fg shadow-sm transition hover:-translate-y-0.5 hover:shadow-pin active:scale-[0.98]";

  return (
    <div
      className={`theme-${theme} bg-page-bg text-page-fg ${compact ? "min-h-full" : "min-h-screen"}`}
      style={brandColorStyle(effectiveBrandColor(data.brand_color, !!isPro))}
    >
      <div className={`mx-auto flex w-full max-w-5xl flex-col px-4 ${compact ? "py-8" : "pt-4 pb-12 sm:px-5"}`}>
        {/* Store header. Live shops use the compact homepage-style
            bar: small round logo + shop name in one pill row (like
            the site header), with the cart button at the right end.
            Category and bio sit compactly below it. Compact mode
            (dashboard preview frames) keeps the centered layout —
            viewport breakpoints can't be trusted there, since the
            frame is narrow even on a desktop-width viewport. No
            @username anywhere — the username stays in the URL. */}
        {compact ? (
          <div className="flex w-full flex-col items-center gap-3 text-center">
            {data.avatar_url && !avatarFailed ? (
              <img src={data.avatar_url} alt={`${name} logo`} width={64} height={64} decoding="async" onError={() => setAvatarFailed(true)} className="h-16 w-16 shrink-0 rounded-full object-cover shadow-pin ring-4 ring-white/70" />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-page-btn text-2xl font-bold text-page-btn-fg shadow-pin ring-4 ring-white/70">{name.charAt(0).toUpperCase() || "?"}</div>
            )}
            {cartEnabled && (
              <div className="flex w-full justify-end">
                <CartButton entries={cart} onOpen={() => setCartOpen(true)} menuMode={menuMode} />
              </div>
            )}
            <div className="w-full min-w-0">
              {shopNameHeading ? (
                <h1 className="text-balance text-[28px] font-bold leading-[1.15] tracking-tight">{name}</h1>
              ) : (
                <div className="text-balance text-[28px] font-bold leading-[1.15] tracking-tight">{name}</div>
              )}
              {tag && (
                <p className="mt-2">
                  <span className="inline-flex items-center rounded-full border border-page-border bg-page-btn px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-page-btn-fg">{tag}</span>
                </p>
              )}
              {data.bio && <p className="mt-2 text-pretty text-[15px] leading-relaxed text-page-muted">{data.bio}</p>}
            </div>
          </div>
        ) : (
          <>
            <header className="sticky top-3 z-40">
              <div className="flex h-16 w-full items-center gap-3 rounded-full border border-page-border bg-page-btn px-3 py-2 text-page-btn-fg shadow-sm sm:px-4">
                {data.avatar_url && !avatarFailed ? (
                  <img src={data.avatar_url} alt={`${name} logo`} width={40} height={40} decoding="async" onError={() => setAvatarFailed(true)} className="h-10 w-10 shrink-0 rounded-full object-cover" />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-page-fg text-base font-bold text-page-bg">{name.charAt(0).toUpperCase() || "?"}</div>
                )}
                <h1 className="min-w-0 flex-1 break-words text-lg font-bold leading-tight tracking-tight line-clamp-2">{name}</h1>
                {cartEnabled && <CartButton entries={cart} onOpen={() => setCartOpen(true)} menuMode={menuMode} />}
              </div>
              {categoryTabs}
            </header>
            {(tag || data.bio) && (
              <div className="mt-4 px-1">
                {tag && (
                  <span className="inline-flex items-center rounded-full border border-page-border bg-page-btn px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-page-btn-fg">{tag}</span>
                )}
                {data.bio && <p className="mt-2 text-pretty text-[15px] leading-relaxed text-page-muted">{data.bio}</p>}
              </div>
            )}
          </>
        )}

        {compact ? categoryTabs : null}

        {socials.length > 0 && (
          <div className={`mt-6 flex gap-3 ${compact ? "self-center" : "self-center sm:self-start"}`}>
            {socials.map(([k, v]) => {
              const Icon = ICONS[k] ?? LinkIcon;
              return (
                <a key={k} href={socialUrl(k, v)} target="_blank" rel="noopener noreferrer" aria-label={k} className="flex h-11 w-11 items-center justify-center rounded-full border border-page-border bg-page-btn text-page-btn-fg shadow-sm transition hover:scale-110 active:scale-95">
                  <Icon className="h-6 w-6" />
                </a>
              );
            })}
          </div>
        )}

        {data.upi_id && (
          <div className="mt-6 w-full sm:max-w-[420px]">
            <button type="button" onClick={() => setShowUpi((s) => !s)} className={btn}>
              <IndianRupee className="h-5 w-5" /> Pay via UPI
            </button>
            {showUpi && (
              <div className="mt-3.5 flex flex-col items-center gap-3 rounded-2xl border border-page-border bg-page-btn p-5 text-page-btn-fg">
                <div className="rounded-xl bg-card p-3"><QRCodeSVG value={upiLink(data.upi_id, name)} size={168} /></div>
                <p className="text-sm font-medium">{data.upi_id}</p>
                <p className="text-xs text-page-card-muted">Buyers enter the amount themselves in their UPI app.</p>
                <a href={upiLink(data.upi_id, name)} className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-page-fg px-4 py-3 text-center text-sm font-semibold text-page-bg">Tap to pay with UPI app</a>
              </div>
            )}
          </div>
        )}

        {items.length === 0 ? (
          <div className="mx-auto mt-8 flex w-full max-w-[420px] flex-col items-center gap-3 rounded-[28px] border border-page-border bg-page-btn p-8 text-center text-page-btn-fg shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-page-bg"><ShoppingBag className="h-6 w-6 text-page-muted" /></div>
            <p className="text-pretty text-base leading-relaxed">
              {menuMode
                ? "No menu items yet. Check back soon."
                : data.whatsapp && acceptingOrders
                  ? "No products yet. Check back soon — or message the seller on WhatsApp."
                  : "No products yet. Check back soon."}
            </p>
          </div>
        ) : (
          // Pinterest-style pins: masonry, image-first. Tapping a pin
          // opens its details (all photos, full description, WhatsApp
          // order) — there is no order button on the pin itself.
          // In the compact dashboard preview the frame is only 300px
          // wide, so it always stays 2 columns like a real phone;
          // the live page widens to 3/4 columns on bigger screens.
          <>
            {shopNameHeading && <h2 className="sr-only">{menuMode ? "Menu" : "Products"}</h2>}
            {photoItems.length > 0 && (
              <div className={`mt-8 w-full columns-2 gap-2 ${compact ? "" : "sm:columns-3 lg:columns-4"}`}>
                {photoItems.map((l, itemIndex) => (
                  <CatalogueCard priority={compact || itemIndex < 2} key={l.id} item={l} whatsapp={data.whatsapp} shopName={name} pageUrl={origin ? `${origin}/${data.username ?? ""}` : `/${data.username ?? ""}`} onLinkClick={onLinkClick} onProductView={onProductView} demoMode={demoMode} menuMode={menuMode} ordersPaused={!acceptingOrders} interactive={!compact || cartInPreview} open={openItemId === l.id} onOpenChange={setOpenItemId} siblings={visibleItems} onNavigate={(next) => { setOpenItemId(next.id); onProductView?.(next.id); }} onAddToCart={cartEnabled ? handleAddToCart : undefined} />
                ))}
              </div>
            )}
            {listItems.length > 0 && (
              <ul aria-label="Menu list" className="mt-6 w-full divide-y divide-page-border overflow-hidden rounded-3xl border border-page-border bg-page-btn text-page-btn-fg shadow-sm">
                {listItems.map((l) => {
                  const price = cardPriceLabel(l);
                  const firstOption = (l.options ?? []).find((o) => o.trim()) ?? "";
                  return (
                    <li key={l.id} className="flex min-h-[72px] items-start gap-3 px-4 py-3.5">
                      <button type="button" aria-label={`View ${l.title}`} disabled={compact && !cartInPreview} onClick={() => { setOpenItemId(l.id); onProductView?.(l.id); }} className="min-w-0 flex-1 text-left">
                        <p className="break-words text-base font-bold leading-snug">{l.title}</p>
                        {l.description && <p className="mt-0.5 line-clamp-2 break-words text-sm leading-relaxed text-page-card-muted">{l.description}</p>}
                        {l.category && <p className="mt-1 truncate text-xs font-semibold uppercase tracking-[0.08em] text-page-card-muted">{l.category}</p>}
                      </button>
                      <CatalogueCard hidePin key={`list-${l.id}`} item={l} whatsapp={data.whatsapp} shopName={name} pageUrl={origin ? `${origin}/${data.username ?? ""}` : `/${data.username ?? ""}`} onLinkClick={onLinkClick} onProductView={onProductView} demoMode={demoMode} menuMode={menuMode} ordersPaused={!acceptingOrders} interactive={!compact || cartInPreview} open={openItemId === l.id} onOpenChange={setOpenItemId} siblings={visibleItems} onNavigate={(next) => { setOpenItemId(next.id); onProductView?.(next.id); }} onAddToCart={cartEnabled ? handleAddToCart : undefined} />
                      {/* Price stacked above Add in one narrow right
                          column, so the dish text keeps most of the
                          row width even inside the ~300px dashboard
                          preview frame (price + Add side by side
                          squeezed names into letter-by-letter wraps). */}
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        {price && <p className="whitespace-nowrap text-base font-extrabold leading-none">{price}</p>}
                        {cartEnabled ? (
                          <button type="button" aria-label={`Add ${l.title}`} onClick={() => handleAddToCart(l, firstOption, 1)} className="min-h-[44px] shrink-0 whitespace-nowrap rounded-full bg-page-fg px-4 text-sm font-bold text-page-bg transition active:scale-95">+ Add</button>
                        ) : (
                          <span className="flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full bg-page-fg px-4 text-sm font-bold text-page-bg">+ Add</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        {(showBranding || (reportable && data.username)) && (
          <div className="mx-auto mt-14 flex w-full flex-col items-center gap-2 border-t border-page-border pt-6">
            {showBranding && (
              <a href="/" className="flex min-h-[44px] items-center text-base font-semibold text-page-muted transition hover:text-page-fg">Made with Izzy</a>
            )}
            {/* Live pages only (the dashboard preview passes no
                `reportable`): a discreet way for visitors to flag a
                shop for the admin team to review. */}
            {reportable && data.username && <ReportShopButton username={data.username} />}
          </div>
        )}
      </div>
      {/* Cart sheet, live pages only (compact previews get no cart).
          The old floating WhatsApp button is gone: ordering happens
          from the product view and the cart in the header. */}
      {cartEnabled && (
        <CartSheet
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          entries={cart}
          onQuantity={(key, quantity) => setCart((prev) => setCartQuantity(prev, key, quantity))}
          onRemove={(key) => setCart((prev) => removeFromCart(prev, key))}
          whatsapp={data.whatsapp}
          shopName={name}
          pageUrl={origin ? `${origin}/${data.username ?? ""}` : `/${data.username ?? ""}`}
          demoMode={demoMode}
          menuMode={menuMode}
          showCartTotal={showCartTotalOf(data.socials)}
          onOrderClick={onLinkClick}
        />
      )}
    </div>
  );
}
