import { useEffect, useRef } from "react";
import { MessageCircle, Minus, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import { bagMessage, bagTotal, formatOrderTotal, waBagLink, type BagLine } from "@/lib/themes";
import { cartCount, type CartEntry } from "@/lib/cart";

/**
 * The cart button that sits in the storefront header: cart icon with
 * a count badge. Always visible on live shops (even when empty) so
 * buyers can find their cart; tapping opens the cart sheet.
 */
export function CartButton({ entries, onOpen, menuMode }: { entries: CartEntry[]; onOpen: () => void; menuMode?: boolean | undefined }) {
  const count = cartCount(entries);
  const noun = menuMode ? "order" : "cart";
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={count > 0 ? `View ${noun}, ${count} item${count === 1 ? "" : "s"}` : `View ${noun}`}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-page-border bg-page-btn text-page-btn-fg shadow-sm transition active:scale-95"
    >
      <ShoppingCart className="h-5 w-5" />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-page-fg px-1 text-[11px] font-bold text-page-bg">
          {count}
        </span>
      )}
    </button>
  );
}

/**
 * Multi-item cart sheet: buyers collect several products with
 * quantities, then send ONE WhatsApp message listing every item, its
 * quantity, unit price and the total. The single-item order form on
 * each product stays exactly as before — the cart is an addition,
 * not a replacement.
 *
 * Rendered inside the `.theme-*` wrapper (a plain fixed overlay, not
 * a portal) so it carries the seller's page-* theme colours in all
 * shop themes. In demo mode the order action shows the message that
 * would be sent and routes to signup, since a demo shop has no
 * WhatsApp number.
 */
export function CartSheet({
  open,
  onClose,
  entries,
  onQuantity,
  onRemove,
  whatsapp,
  shopName,
  pageUrl,
  demoMode,
  menuMode,
  showCartTotal,
  onOrderClick,
}: {
  open: boolean;
  onClose: () => void;
  entries: CartEntry[];
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
  whatsapp: string | null;
  shopName?: string | null | undefined;
  pageUrl: string;
  demoMode?: boolean | undefined;
  /**
   * Menu Card mode (shop_type 'menu'): the cart is a saved
   * order the customer shows — items and quantities only, NO
   * prices and NO total (tax differs per item), and no
   * WhatsApp checkout. Prices stay on the menu items
   * themselves; only this saved order hides them.
   */
  menuMode?: boolean | undefined;
  /**
   * Owner's Show cart total switch (Mukesh, 2026-12-22).
   * Menu mode only: ON shows each dish price and the total
   * in the saved order; OFF/default keeps items and
   * quantities only. Shop mode always shows prices/total.
   */
  showCartTotal?: boolean | undefined;
  onOrderClick?: ((id: string) => void) | undefined;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const lines: BagLine[] = entries.map((e) => ({ title: e.title, quantity: e.quantity, price: e.price }));
  // Menu mode totals the saved order only when the owner
  // turned Show cart total ON; it never offers WhatsApp
  // checkout either way.
  const showPrices = !menuMode || !!showCartTotal;
  const total = showPrices ? bagTotal(lines) : null;
  const canOrder = !menuMode && !demoMode && whatsapp && /\d{6,}/.test(whatsapp.replace(/\D/g, ""));
  const heading = menuMode ? "Your order" : "Your cart";

  return (
    <div role="dialog" aria-modal="true" aria-label={heading} className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 animate-in fade-in-0 duration-200 sm:items-center">
      <button type="button" aria-label={menuMode ? "Close order" : "Close cart"} onClick={onClose} className="absolute inset-0 cursor-default" />
      <div className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-page-bg text-page-fg shadow-pin animate-in slide-in-from-bottom-4 duration-200 sm:rounded-[28px]">
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
          <h2 className="text-[22px] font-bold leading-tight tracking-tight">{heading}</h2>
          <button ref={closeRef} type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-page-border bg-page-btn text-page-btn-fg shadow-sm transition active:scale-95">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5">
          {entries.length === 0 ? (
            <p className="py-10 text-center text-base leading-relaxed text-page-muted">
              {menuMode ? "Your order is empty. Open a dish and tap Add to cart." : "Your cart is empty. Open a product and tap Add to cart."}
            </p>
          ) : (
            <ul className="divide-y divide-page-border">
              {entries.map((e) => {
                const lineTotal = showPrices ? formatOrderTotal(e.price, e.quantity) : null;
                return (
                  <li key={e.key} className="flex items-start gap-3 py-3.5">
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="text-[15px] font-semibold leading-snug [overflow-wrap:normal] [word-break:normal]">{e.title}</p>
                      {showPrices && e.price && <p className="mt-1 whitespace-nowrap text-sm text-page-muted">{e.price} each</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <div className="flex h-6 items-center gap-1">
                        {lineTotal && <p className="whitespace-nowrap text-right text-[15px] font-bold leading-none">{lineTotal}</p>}
                        <button type="button" onClick={() => onRemove(e.key)} className="-mr-1.5 flex h-8 w-8 items-center justify-center rounded-full text-page-muted transition hover:text-page-fg" aria-label={`Remove ${e.title} from cart`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="flex items-center rounded-full border border-page-border bg-page-btn text-page-btn-fg">
                        <button type="button" onClick={() => onQuantity(e.key, e.quantity - 1)} disabled={e.quantity <= 1} className="flex h-10 w-10 items-center justify-center rounded-full transition disabled:opacity-40" aria-label={`Decrease quantity of ${e.title}`}>
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-7 text-center text-base font-semibold" aria-label={`Quantity ${e.quantity}`}>{e.quantity}</span>
                        <button type="button" onClick={() => onQuantity(e.key, e.quantity + 1)} className="flex h-10 w-10 items-center justify-center rounded-full transition" aria-label={`Increase quantity of ${e.title}`}>
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {entries.length > 0 && (
          <div className="border-t border-page-border px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            {total && (
              <div className="flex items-center justify-between pb-3">
                <p className="text-base font-semibold">Total</p>
                <p className="text-xl font-bold">{total}</p>
              </div>
            )}
            {menuMode ? (
              <div className="space-y-2.5">
                <p className="flex min-h-[52px] items-center justify-center rounded-2xl bg-page-btn px-4 py-3 text-center text-sm leading-relaxed text-page-card-muted">
                  Your order is saved on this phone. Show it at the counter to place your order.
                </p>
                {demoMode && (
                  <>
                    <p className="text-sm leading-relaxed text-page-muted">
                      This is a demo menu. On your own menu card, customers save their order here{showCartTotal ? " with dish prices and the total" : " — items and quantities, no prices, no total"}.
                    </p>
                    <a href="/auth" className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-page-fg px-5 text-[17px] font-semibold text-page-bg">
                      Create your own menu card
                    </a>
                  </>
                )}
              </div>
            ) : demoMode ? (
              <div className="space-y-2.5">
                <p className="text-sm leading-relaxed text-page-muted">
                  This is a demo shop. On your own shop, this button opens WhatsApp with the full order message ready:
                </p>
                <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-page-btn px-4 py-3 text-left text-sm leading-relaxed text-page-btn-fg">
                  {bagMessage(lines, { shopName, pageUrl })}
                </pre>
                <a href="/auth" className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-page-fg px-5 text-[17px] font-semibold text-page-bg">
                  Create your own shop
                </a>
              </div>
            ) : canOrder ? (
              <a
                href={waBagLink(whatsapp, lines, { shopName, pageUrl })}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => entries.forEach((e) => onOrderClick?.(e.id))}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-whatsapp px-5 text-[17px] font-semibold text-whatsapp-foreground shadow-sm transition hover:bg-whatsapp/90"
              >
                <MessageCircle className="h-5 w-5" /> Order on WhatsApp
              </a>
            ) : (
              <p className="flex min-h-[52px] items-center justify-center rounded-2xl bg-page-btn px-4 py-3 text-center text-sm leading-relaxed text-page-card-muted">
                This shop hasn&apos;t added WhatsApp ordering yet.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
