import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, MessageCircle, Minus, Plus, ShoppingBag, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waCardLink } from "@/lib/themes";
import { cardPriceLabel, optionPriceFor, optionSummaryLabel, ownOptionPrice } from "@/lib/option-prices";
import { OrderForm } from "@/components/OrderForm";

export type CatalogueItem = { id: string; title: string; kind?: string; price?: string | null; description?: string | null; image_urls?: string[]; category?: string | null; option_label?: string | null; options?: string[]; option_prices?: string[] };

export function CatalogueCard({ item, whatsapp, shopName, pageUrl, onLinkClick, onProductView, demoMode, menuMode, ordersPaused, interactive = true, open: openProp, onOpenChange, siblings, onNavigate, onAddToCart, priority = false, hidePin = false, previewAdd = false, layout = "photo", layoutIndex = 0 }: {
  item: CatalogueItem; whatsapp: string | null; shopName?: string | null; pageUrl: string; onLinkClick?: (id: string) => void; onProductView?: ((id: string) => void) | undefined; demoMode?: boolean | undefined;
  /**
   * Menu Card mode (shop_type 'menu'): the dish keeps its price
   * everywhere here, Add to cart still saves the order, but
   * there is NO WhatsApp order button and no order form — the
   * saved order is shown at the counter instead.
   */
  menuMode?: boolean | undefined;
  /** Seller switched WhatsApp orders off: the product stays fully visible, but ordering is paused — no Order button, no order form, no Add to cart; the action bar shows "Orders are paused right now." Never set for demo shops. */
  ordersPaused?: boolean | undefined;
  /** Add this product (chosen option + quantity) to the buyer's cart. Undefined in compact previews, which get no cart. */
  priority?: boolean; onAddToCart?: ((item: CatalogueItem, option: string, quantity: number) => void) | undefined;
  /** Dashboard preview frames are static illustrations: pins do not open the full-screen product view (which would cover the dashboard and hide its bottom navigation). Live shops keep the full-screen view + order form. */
  interactive?: boolean;
  /** Controlled open state (the shop page lifts it so buyers can move between products inside the full-screen view). Uncontrolled when omitted. */
  open?: boolean;
  onOpenChange?: (id: string | null) => void;
  /** All shop products in display order, for prev/next + "More from this shop" inside the full-screen view. */
  siblings?: CatalogueItem[];
  onNavigate?: (item: CatalogueItem) => void;
  /** List-format rows render their own row; this card then only
   *  provides the dish dialog when the row is tapped. */
  hidePin?: boolean;
  /** Static Add pill in dashboard Preview, matching live card. */
  previewAdd?: boolean;
  /** Owner-chosen menu look: photo = natural photo height,
      pinterest = varied crop heights, grid = equal cards. */
  layout?: "photo" | "pinterest" | "grid";
  layoutIndex?: number;
}) {
  const [selected, setSelected] = useState(0);
  const [pinImgFailed, setPinImgFailed] = useState(false);
  const [pinLoaded, setPinLoaded] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState<ReadonlySet<number>>(new Set());
  const photos = item.image_urls ?? [];
  const Icon = ShoppingBag;
  // Menu mode has no WhatsApp path at all: no link, so no Order
  // button and no order form can render.
  const href = !menuMode && whatsapp && /\d{6,}/.test(whatsapp.replace(/\D/g, "")) ? waCardLink(whatsapp, item.kind ?? "product", item.title, `${pageUrl}#item-${item.id}`, { price: item.price, shopName }) : null;
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const setOpen = (v: boolean) => {
    if (openProp === undefined) setInternalOpen(v);
    onOpenChange?.(v ? item.id : null);
  };
  const [selectedOption, setSelectedOption] = useState<string>("");
  const productOptions = (item.options ?? []).filter((o) => o.trim());
  const optionLabel = item.option_label?.trim() || "Option";
  // Variation prices: the pin shows the lowest ("₹199 onwards"),
  // the product view follows the chosen variation's price.
  const pinPrice = cardPriceLabel(item);
  const viewPrice = selectedOption ? optionPriceFor(item, selectedOption) : pinPrice;
  // Cart add: quantity chosen before adding, an option is required
  // when the product has options, and the button confirms briefly.
  const [quantity, setQuantity] = useState(1);
  const [optionError, setOptionError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (addedTimer.current) clearTimeout(addedTimer.current); }, []);
  const handleAddToCart = () => {
    if (!onAddToCart) return;
    if (productOptions.length > 0 && !selectedOption) {
      setOptionError(true);
      return;
    }
    setOptionError(false);
    onAddToCart(item, selectedOption, quantity);
    setJustAdded(true);
    if (addedTimer.current) clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setJustAdded(false), 1600);
  };
  // Ordering happens in two steps: the buyer first completes the
  // short order form (quantity, date, pickup/delivery, note), and
  // only then does WhatsApp open — with the complete order message.
  // The form is cleared whenever the view closes, so reopening a
  // product always starts from the product details.
  const [ordering, setOrdering] = useState(false);
  const galleryRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const pinRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    setOrdering(false);
    setSelectedOption("");
    setQuantity(1);
    setOptionError(false);
    setJustAdded(false);
  };

  // Full-screen product view: lock the page scroll behind it, close
  // on Escape, move focus to the back button on open and back to
  // the pin on close.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    backRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      pinRef.current?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onGalleryScroll = () => {
    const el = galleryRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    setSelected(Math.min(Math.max(idx, 0), photos.length - 1));
  };

  const siblingIndex = siblings ? siblings.findIndex((s) => s.id === item.id) : -1;
  const prevItem = siblingIndex > 0 ? siblings?.[siblingIndex - 1] : undefined;
  const nextItem = siblingIndex >= 0 && siblings && siblingIndex < siblings.length - 1 ? siblings[siblingIndex + 1] : undefined;
  const moreItems = (siblings ?? []).filter((s) => s.id !== item.id);

  // Demo mode (the /demo example shop): there is no seller and no
  // WhatsApp number, so the order action is replaced by a signup
  // call to action — a visitor can never message a wrong number or
  // mistake the demo for a real shop. Live shops are unaffected.
  const demoAction = menuMode ? (
    <div className="space-y-2.5">
      <p className="text-center text-sm leading-relaxed text-page-muted">This is a demo menu. On your own menu card, customers save their order with Add to cart and show it at the counter.</p>
      <Button asChild className="min-h-[52px] w-full rounded-full text-[17px] font-semibold"><a href="/auth">Create your own menu card</a></Button>
    </div>
  ) : (
    <div className="space-y-2.5">
      <p className="text-center text-sm leading-relaxed text-page-muted">This is a demo shop. On your own shop, this button opens WhatsApp with the order message ready.</p>
      <Button asChild className="min-h-[52px] w-full rounded-full text-[17px] font-semibold"><a href="/auth">Create your own shop</a></Button>
    </div>
  );
  // The full-screen view renders inside the `.theme-*` wrapper (not
  // a portal), so it uses the seller's page-* theme colours.
  // WhatsApp green is the designated colour for WhatsApp actions.
  // The order button opens the order form instead of WhatsApp
  // directly; the form's send button is what opens WhatsApp (and
  // records the click). When the seller has paused WhatsApp
  // orders (and has a number), the action is the paused note in
  // the same muted style as the no-WhatsApp note below — the
  // product itself stays fully visible.
  const pausedAction = (
    <p className="flex min-h-[52px] items-center justify-center rounded-2xl bg-page-btn px-4 py-3 text-center text-sm leading-relaxed text-page-card-muted">
      Orders are paused right now.
    </p>
  );
  // Menu mode: no WhatsApp action ever — the cart row above is
  // the whole ordering path. A paused menu still says so.
  const action = demoMode ? demoAction : menuMode ? (ordersPaused ? pausedAction : null) : ordersPaused && href ? pausedAction : href ? <Button className="min-h-[52px] w-full rounded-full bg-whatsapp text-[17px] font-semibold text-whatsapp-foreground shadow-sm hover:bg-whatsapp/90" onClick={() => setOrdering(true)}><MessageCircle />{"Order on WhatsApp"}</Button> : null;
  // Cart add row: quantity stepper + Add to cart pill, above the
  // single-item Order on WhatsApp pill. Only when the shop page
  // provides a cart handler (never in compact previews) and
  // ordering is not paused. In demo shops the cart still works —
  // checkout there shows the demo notice instead of opening
  // WhatsApp.
  const cartAction = onAddToCart && !ordersPaused ? (
    <div className="space-y-2.5">
      {optionError && productOptions.length > 0 && !selectedOption && (
        <p role="alert" className="text-center text-sm font-semibold text-page-fg">Please choose a {optionLabel.toLowerCase()} first</p>
      )}
      <div className="flex items-stretch gap-2.5">
        <div className="flex shrink-0 items-center gap-1 rounded-full border border-page-border bg-page-btn px-1.5 text-page-btn-fg">
          <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} className="flex h-11 w-11 items-center justify-center rounded-full transition disabled:opacity-40" aria-label="Decrease quantity">
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-7 text-center text-base font-semibold" aria-label={`Quantity ${quantity}`}>{quantity}</span>
          <button type="button" onClick={() => setQuantity((q) => Math.min(99, q + 1))} className="flex h-11 w-11 items-center justify-center rounded-full transition" aria-label="Increase quantity">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <Button className="min-h-[52px] flex-1 rounded-full bg-page-fg text-[17px] font-semibold text-page-bg shadow-sm hover:bg-page-fg/90" onClick={handleAddToCart} aria-live="polite">
          {justAdded ? <><Check />Added to cart</> : <><ShoppingCart />Add to cart</>}
        </Button>
      </div>
    </div>
  ) : null;
  // Pinterest-style pin: the photo is the card — rounded corners,
  // no box or border — with the title and price written below it
  // on the shop background. The photo fades in over a placeholder
  // colour while it loads.
  const pinAspect =
    layout === "grid"
      ? "aspect-[4/5]"
      : layout === "pinterest"
        ? ["aspect-[3/4]", "aspect-square", "aspect-[4/5]", "aspect-[2/3]"][layoutIndex % 4]
        : "";
  const pinBody = (<>
      {photos[0] && !pinImgFailed ? <div data-pin-layout={layout} className={`${pinAspect} min-h-[120px] overflow-hidden rounded-2xl bg-page-btn`}><img ref={(el) => { if (el?.complete && el.naturalWidth > 0) setPinLoaded(true); }} src={photos[0]} alt={item.title} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "low"} decoding="async" onLoad={() => setPinLoaded(true)} onError={() => setPinImgFailed(true)} className={`${layout === "photo" ? "h-auto max-h-[600px]" : "h-full"} w-full object-cover transition-opacity duration-300 ${pinLoaded ? "opacity-100" : "opacity-0"}`} /></div> : <div data-pin-layout={layout} className={`flex ${pinAspect || "aspect-[4/5]"} items-center justify-center rounded-2xl bg-page-btn`}><Icon className="h-12 w-12 text-page-muted" /></div>}
      <div className="min-w-0 space-y-0.5 px-1 pt-2.5">
        <h3 className="break-words text-[15px] font-semibold leading-snug text-page-fg">{item.title}</h3>
        {pinPrice && <p className="break-words text-base font-bold tracking-tight text-page-fg">{pinPrice}</p>}
        {optionSummaryLabel(item) && <p className="break-words text-[13px] font-medium leading-snug text-page-muted">{optionSummaryLabel(item)}</p>}
      </div>
    </>);
  if (!interactive) {
    if (hidePin) return null;
    return (
      <article id={`item-${item.id}`} className={layout === "grid" ? "min-w-0" : "mb-2 min-w-0 break-inside-avoid"}>
        {pinBody}
        {previewAdd && !ordersPaused && (
          <span className="mt-2 flex min-h-[44px] w-fit items-center gap-1 rounded-full bg-[#D2E823] px-4 text-sm font-bold text-[#1E2330] shadow-sm">
            <Plus className="h-4 w-4" strokeWidth={3} /> Add
          </span>
        )}
      </article>
    );
  }
  return <article id={`item-${item.id}`} className={hidePin ? "contents" : layout === "grid" ? "min-w-0" : "mb-2 min-w-0 break-inside-avoid"}>
    {!hidePin && (<>
    <Button ref={pinRef} variant="ghost" className="block h-auto w-full touch-manipulation whitespace-normal rounded-none p-0 text-left transition-transform duration-150 hover:bg-transparent hover:text-page-fg active:scale-[0.99]" onClick={() => { setSelected(0); setOpen(true); onProductView?.(item.id); }} aria-label={`View ${item.title}`}>
      {pinBody}
    </Button>
    {onAddToCart && !ordersPaused && (
      <button type="button" aria-label={`Add ${item.title}`} aria-live="polite"
        onClick={() => { if (productOptions.length > 0) { setSelected(0); setOpen(true); onProductView?.(item.id); } else { onAddToCart(item, "", 1); setJustAdded(true); if (addedTimer.current) clearTimeout(addedTimer.current); addedTimer.current = setTimeout(() => setJustAdded(false), 1600); } }}
        className="mt-2 flex min-h-[44px] items-center gap-1 rounded-full bg-[#D2E823] px-4 text-sm font-bold text-[#1E2330] shadow-sm transition active:scale-95">
        {justAdded ? <><Check className="h-4 w-4" strokeWidth={3} /> Added</> : <><Plus className="h-4 w-4" strokeWidth={3} /> Add</>}
      </button>
    )}
    {!onAddToCart && previewAdd && !ordersPaused && (
      <span className="mt-2 flex min-h-[44px] w-fit items-center gap-1 rounded-full bg-[#D2E823] px-4 text-sm font-bold text-[#1E2330] shadow-sm">
        <Plus className="h-4 w-4" strokeWidth={3} /> Add
      </span>
    )}
    </>)}
    {open && (
      <div role="dialog" aria-modal="true" aria-label={item.title} className="fixed inset-x-0 bottom-0 top-6 z-50 flex animate-in fade-in-0 slide-in-from-bottom-4 flex-col overflow-hidden rounded-t-[28px] bg-page-bg text-page-fg shadow-2xl duration-200 sm:inset-6 sm:rounded-[28px]">
        <div className="flex items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button ref={backRef} type="button" aria-label="Close" onClick={() => (ordering ? setOrdering(false) : close())} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-page-border bg-page-btn text-page-btn-fg shadow-sm transition active:scale-95">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <p className="min-w-0 flex-1 break-words line-clamp-2 text-base font-semibold leading-snug">{item.title}</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          {ordering && !demoMode && !ordersPaused && href ? (
            <div className="mx-auto w-full max-w-lg px-4 pb-8 pt-2">
              <div className="rounded-2xl bg-background p-4 text-foreground shadow-sm">
                <OrderForm item={item} whatsapp={whatsapp ?? ""} shopName={shopName} pageUrl={pageUrl} onLinkClick={onLinkClick} onBack={() => setOrdering(false)} selectedOption={selectedOption} onSelectedOption={setSelectedOption} />
              </div>
            </div>
          ) : (
            <>
              {photos.length > 0 ? (
                <div className="relative">
                  <div ref={galleryRef} onScroll={onGalleryScroll} className="flex snap-x snap-mandatory overflow-x-auto">
                    {photos.map((photo, i) => (
                      <div key={photo} className="w-full shrink-0 snap-center">
                        {failedPhotos.has(i) ? (
                          <div className="flex h-[62dvh] w-full items-center justify-center bg-page-btn"><Icon className="h-14 w-14 text-page-muted" /></div>
                        ) : (
                          <img src={photo} alt={i === 0 ? item.title : `${item.title} photo ${i + 1}`} onError={() => setFailedPhotos((s) => new Set(s).add(i))} className="h-[62dvh] w-full bg-page-btn object-contain" />
                        )}
                      </div>
                    ))}
                  </div>
                  {prevItem && onNavigate && (
                    <button type="button" aria-label="Previous product" onClick={() => onNavigate(prevItem)} className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-page-border bg-page-btn/90 text-page-btn-fg shadow-sm transition active:scale-95">
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                  )}
                  {nextItem && onNavigate && (
                    <button type="button" aria-label="Next product" onClick={() => onNavigate(nextItem)} className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-page-border bg-page-btn/90 text-page-btn-fg shadow-sm transition active:scale-95">
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  )}
                  {photos.length > 1 && (
                    <div className="flex justify-center gap-1.5 pt-3" aria-hidden="true">
                      {photos.map((photo, i) => <span key={photo} className={`h-2 w-2 rounded-full ${selected === i ? "bg-page-fg" : "bg-page-muted/50"}`} />)}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-[40dvh] w-full items-center justify-center bg-page-btn"><Icon className="h-14 w-14 text-page-muted" /></div>
              )}
              <div className="mx-auto w-full max-w-lg space-y-3 px-5 pb-6 pt-5">
                {item.category && <p className="text-xs font-semibold uppercase tracking-[0.08em] text-page-muted">{item.category}</p>}
                <h2 className="break-words text-2xl font-bold leading-tight tracking-tight">{item.title}</h2>
                {viewPrice && <p className="break-words text-2xl font-bold tracking-tight">{viewPrice}</p>}
                {item.description && <p className="whitespace-pre-wrap break-words text-pretty text-base leading-relaxed">{item.description}</p>}
                {productOptions.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <span className="block text-sm font-semibold">{optionLabel}</span>
                    <div className={`flex flex-wrap gap-2 ${optionError && !selectedOption ? "rounded-2xl ring-2 ring-page-fg ring-offset-2 ring-offset-page-bg" : ""}`} role="group" aria-label={optionLabel}>
                      {productOptions.map((choice) => {
                        const choicePrice = ownOptionPrice(item, choice);
                        return (
                        <button key={choice} type="button" aria-pressed={selectedOption === choice} onClick={() => { setSelectedOption(choice); setOptionError(false); }}
                          className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition ${selectedOption === choice ? "border-page-fg bg-page-fg text-page-bg" : "border-page-border bg-page-btn text-page-btn-fg"}`}>
                          {choice}{choicePrice ? ` — ${choicePrice}` : ""}
                        </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              {moreItems.length > 0 && onNavigate && (
                <div className="mx-auto w-full max-w-lg px-5 pb-8">
                  <h3 className="pb-3 text-base font-semibold">{menuMode ? "More from this menu" : "More from this shop"}</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {moreItems.map((s) => (
                      <button key={s.id} type="button" onClick={() => onNavigate(s)} aria-label={`View ${s.title}`} className="text-left transition active:scale-[0.99]">
                        {s.image_urls?.[0] ? (
                          <img src={s.image_urls[0]} alt={s.title} loading="lazy" decoding="async" className="aspect-[4/5] w-full rounded-2xl bg-page-btn object-cover" />
                        ) : (
                          <div className="flex aspect-[4/5] w-full items-center justify-center rounded-2xl bg-page-btn"><Icon className="h-10 w-10 text-page-muted" /></div>
                        )}
                        <span className="block px-1 pt-2">
                          <span className="block break-words text-[15px] font-semibold leading-snug">{s.title}</span>
                          {cardPriceLabel(s) && <span className="block break-words text-base font-bold tracking-tight">{cardPriceLabel(s)}</span>}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        {/* The action bar sticks to the bottom of the full-screen
            view, so ordering never requires scrolling past a long
            description or photo list. Its bottom padding respects
            the phone's safe area. While the order form is open the
            form carries its own send/back actions, so this bar is
            hidden. */}
        {!(ordering && !demoMode && !ordersPaused && href) && (
          <div className="sticky bottom-0 z-10 border-t border-page-border bg-page-bg px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            <div className="mx-auto w-full max-w-lg space-y-2.5">
              {cartAction}
              {action ?? (menuMode ? null : (
                <p className="flex min-h-[52px] items-center justify-center rounded-2xl bg-page-btn px-4 py-3 text-center text-sm leading-relaxed text-page-card-muted">
                  This shop hasn&apos;t added WhatsApp ordering yet.
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    )}
  </article>;
}
