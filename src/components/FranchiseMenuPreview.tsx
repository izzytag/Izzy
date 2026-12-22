import { dishPhotoUrls, type MenuPreviewDish } from "@/lib/franchise";
import { PhonePreview } from "@/components/PhonePreview";
import { Badge } from "@/components/ui/badge";
import { effectiveTheme, type ThemeId } from "@/lib/themes";
import type { MenuLook } from "@/lib/profile-identity";

/**
 * Live preview of a menu, exactly as a customer sees it.
 * Mukesh 2026-12-13: menu screens should look similar to the
 * live website — so this renders the SAME public menu page
 * component the live site uses (PublicProfile in compact mode,
 * inside the dashboard phone frame), fed with these dishes.
 * Header, photo cards and prices therefore match the live
 * customer menu by construction, and update the moment a dish
 * is added, edited or removed.
 */
export function FranchiseMenuPreview({
  franchiseName,
  dishes,
  heading = "How customers will see it",
  brandName,
  hero = false,
  logoUrl,
  tag,
  showTag = true,
  showCategoryTabs = true,
  showCartTotal = false,
  menuLook = "photo",
  theme = "light",
  brandColor = null,
  isPro = false,
  bio = null,
  socials = {},
  username = null,
  whatsapp = null,
  upiId = null,
  ordersEnabled = true,
  locked = false,
  hiddenCount = 0,
}: {
  /** Business logo from Profile; letter placeholder when unset. */
  logoUrl?: string | null;
  /** Business tag from Profile (Restaurant / Cafe …). */
  tag?: string | null;
  /** Show tag switch from Profile; off hides the tag. */
  showTag?: boolean;
  /** Category tabs switch from Profile; off hides the
      All / Starters / Main Course pills, as on the QR menu. */
  showCategoryTabs?: boolean;
  /** Show cart total switch from head-office Profile. */
  showCartTotal?: boolean;
  menuLook?: MenuLook;
  theme?: string | null;
  brandColor?: string | null;
  isPro?: boolean;
  bio?: string | null;
  socials?: Record<string, string>;
  username?: string | null;
  whatsapp?: string | null;
  upiId?: string | null;
  ordersEnabled?: boolean;
  locked?: boolean;
  hiddenCount?: number;
  franchiseName: string;
  dishes: MenuPreviewDish[];
  heading?: string;
  /** Brand name shown at the top of the menu card. Mukesh
      2026-12-13: every menu shows ONLY the brand name at the
      top, never the outlet name. When set, it replaces
      franchiseName as the menu title. */
  brandName?: string;
  /** Menu-card hero (Preview tab): bigger phone frame with
      the saved-order bar, like the live customer menu card. */
  hero?: boolean;
}) {
  const outletOnly = dishes.filter((d) => d.source === "outlet");
  const drafts = dishes.filter((d) => d.source === "draft");
  return (
    <section
      data-testid="franchise-menu-preview"
      aria-label="Menu preview"
      className="rounded-xl border bg-card p-5"
    >
      <h2 className="font-bold">{heading}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        {hero
          ? `This is the menu card customers see${brandName ? ` for ${brandName}` : ""}, with dish photos, prices and Add buttons. Redesign its look below.`
          : "Live preview — the same menu page customers see on the live website. It updates as you add, edit or remove dishes."}
      </p>
      {locked && (
        <p className="mt-3 rounded-xl bg-muted/50 p-4 text-sm font-medium leading-relaxed">
          This outlet link is locked on Free. Customers see “menu coming soon” until this outlet is Pro.
        </p>
      )}
      {!locked && hiddenCount > 0 && (
        <p className="mt-3 rounded-xl bg-muted/50 p-4 text-sm font-medium leading-relaxed">
          Free plan: customers see the first 5 items. {hiddenCount} saved item{hiddenCount === 1 ? " is" : "s are"} hidden until Pro.
        </p>
      )}
      {(outletOnly.length > 0 || drafts.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {outletOnly.map((d) => (
            <span key={d.id} className="inline-flex items-center gap-1.5 text-sm">
              <Badge variant="secondary">Only at this outlet</Badge>
            </span>
          ))}
          {drafts.map((d) => (
            <span key={d.id} className="inline-flex items-center gap-1.5 text-sm">
              <Badge variant="secondary">Draft — not saved yet</Badge>
            </span>
          ))}
        </div>
      )}
      {dishes.length === 0 ? (
        <p className="mt-4 rounded-xl bg-muted/50 p-4 text-sm leading-relaxed text-muted-foreground">
          No dishes on this menu card yet. Add dishes in the Menu tab or in this outlet&apos;s
          Edit screen, and they will appear here exactly as customers see them.
        </p>
      ) : null}
      <div className="mt-4">
        {locked ? (
          <div className={`mx-auto flex w-full ${hero ? "max-w-[360px]" : "max-w-[300px]"} flex-col items-center justify-center gap-4 rounded-[2.5rem] border-8 border-foreground bg-background px-6 py-16 text-center shadow-soft`}>
            <div className="text-2xl font-bold">{brandName || franchiseName} — menu coming soon</div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              This outlet&apos;s menu is not live yet. Please visit our other outlet, or check back soon.
            </p>
          </div>
        ) : (
        <PhonePreview
          large={hero}
          shopNameHeading={false}
          theme={effectiveTheme(theme, isPro) as ThemeId}
          showBranding={!isPro}
          isPro={isPro}
          data={{
            display_name: brandName || franchiseName,
            username,
            bio,
            category: tag ?? null,
            avatar_url: logoUrl ?? null,
            brand_color: brandColor,
            whatsapp_orders_enabled: ordersEnabled,
            socials: {
              ...socials,
              menu_look: menuLook,
              ...(showTag ? {} : { show_tag: "0" }),
              ...(showCategoryTabs ? {} : { show_category_tabs: "0" }),
              show_cart_total: showCartTotal ? "1" : "0",
            },
            whatsapp,
            shop_type: "menu",
            upi_id: upiId,
            links: dishes.map((d) => ({
              id: d.id,
              title: d.name,
              url: "",
              kind: "product",
              price: d.price || null,
              description: d.description || null,
              image_urls: dishPhotoUrls(d),
              category: d.category || null,
              // Variations + their prices, as on the live menu —
              // without these the preview hid Half/Full choices
              // the customer page shows.
              option_label: d.optionLabel ?? null,
              options: d.options ?? [],
              option_prices: d.optionPrices ?? [],
            })),
          }}
        />
        )}
      </div>
    </section>
  );
}
