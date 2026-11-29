import { useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageCircle, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waCardLink } from "@/lib/themes";
import { OrderForm } from "@/components/OrderForm";

export type CatalogueItem = { id: string; title: string; kind?: string; price?: string | null; description?: string | null; image_urls?: string[]; category?: string | null; option_label?: string | null; options?: string[] };

export function CatalogueCard({ item, whatsapp, shopName, pageUrl, onLinkClick, onProductView, demoMode, interactive = true }: {
  item: CatalogueItem; whatsapp: string | null; shopName?: string | null; pageUrl: string; onLinkClick?: (id: string) => void; onProductView?: ((id: string) => void) | undefined; demoMode?: boolean | undefined;
  /** Dashboard preview frames are static illustrations: pins do not open the full-screen product view (which would cover the dashboard and hide its bottom navigation). Live shops keep the full-screen view + order form. */
  interactive?: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const [pinImgFailed, setPinImgFailed] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState<ReadonlySet<number>>(new Set());
  const photos = item.image_urls ?? [];
  const Icon = ShoppingBag;
  const href = whatsapp && /\d{6,}/.test(whatsapp.replace(/\D/g, "")) ? waCardLink(whatsapp, item.kind ?? "product", item.title, `${pageUrl}#item-${item.id}`, { price: item.price, shopName }) : null;
  const [open, setOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const productOptions = (item.options ?? []).filter((o) => o.trim());
  const optionLabel = item.option_label?.trim() || "Option";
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

  // Demo mode (the /demo example shop): there is no seller and no
  // WhatsApp number, so the order action is replaced by a signup
  // call to action — a visitor can never message a wrong number or
  // mistake the demo for a real shop. Live shops are unaffected.
  const demoAction = (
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
  // records the click).
  const action = demoMode ? demoAction : href ? <Button className="min-h-[52px] w-full rounded-full bg-whatsapp text-[17px] font-semibold text-whatsapp-foreground shadow-sm hover:bg-whatsapp/90" onClick={() => setOrdering(true)}><MessageCircle />{"Order on WhatsApp"}</Button> : null;
  const pinBody = (<>
      {photos[0] && !pinImgFailed ? <div className="min-h-[120px] bg-page-bg"><img src={photos[0]} alt={item.title} loading="lazy" decoding="async" onError={() => setPinImgFailed(true)} className="h-auto max-h-[600px] w-full bg-page-bg object-cover" /></div> : <div className="flex aspect-[4/5] items-center justify-center bg-page-bg"><Icon className="h-12 w-12 text-page-muted" /></div>}
      <div className="space-y-1 p-4">
        <h3 className="break-words text-base font-semibold leading-snug">{item.title}</h3>
        {item.price && <p className="break-words text-lg font-bold tracking-tight">{item.price}</p>}
        {item.description && <p className="line-clamp-2 break-words pt-0.5 text-sm font-normal leading-relaxed text-page-card-muted">{item.description}</p>}
      </div>
    </>);
  if (!interactive) {
    return <article id={`item-${item.id}`} className="mb-3 break-inside-avoid overflow-hidden rounded-[24px] border border-page-border bg-page-btn text-page-btn-fg shadow-pin">{pinBody}</article>;
  }
  return <article id={`item-${item.id}`} className="mb-3 break-inside-avoid overflow-hidden rounded-[24px] border border-page-border bg-page-btn text-page-btn-fg shadow-pin">
    <Button ref={pinRef} variant="ghost" className="block h-auto w-full touch-manipulation whitespace-normal rounded-none p-0 text-left transition-transform duration-150 hover:bg-page-btn hover:text-page-btn-fg active:scale-[0.99]" onClick={() => { setSelected(0); setOpen(true); onProductView?.(item.id); }} aria-label={`View ${item.title}`}>
      {pinBody}
    </Button>
    {/* No order button on the pin itself: tapping the pin opens the
        full-screen product view, and ordering happens from there. */}
    {open && (
      <div role="dialog" aria-modal="true" aria-label={item.title} className="fixed inset-0 z-50 flex animate-in fade-in flex-col bg-page-bg text-page-fg duration-200">
        <div className="flex items-center gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button ref={backRef} type="button" aria-label="Close" onClick={() => (ordering ? setOrdering(false) : close())} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-page-border bg-page-btn text-page-btn-fg shadow-sm transition active:scale-95">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <p className="min-w-0 flex-1 truncate text-base font-semibold">{item.title}</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          {ordering && !demoMode && href ? (
            <div className="mx-auto w-full max-w-lg px-4 pb-8 pt-2">
              <div className="rounded-2xl bg-background p-4 text-foreground shadow-sm">
                <OrderForm item={item} whatsapp={whatsapp ?? ""} shopName={shopName} pageUrl={pageUrl} onLinkClick={onLinkClick} onBack={() => setOrdering(false)} selectedOption={selectedOption} onSelectedOption={setSelectedOption} />
              </div>
            </div>
          ) : (
            <>
              {photos.length > 0 ? (
                <div>
                  <div ref={galleryRef} onScroll={onGalleryScroll} className="flex snap-x snap-mandatory overflow-x-auto">
                    {photos.map((photo, i) => (
                      <div key={photo} className="w-full shrink-0 snap-center">
                        {failedPhotos.has(i) ? (
                          <div className="flex h-[62dvh] w-full items-center justify-center bg-page-btn"><Icon className="h-14 w-14 text-page-muted" /></div>
                        ) : (
                          <img src={photo} alt={i === 0 ? item.title : `Photo ${i + 1}`} onError={() => setFailedPhotos((s) => new Set(s).add(i))} className="h-[62dvh] w-full bg-page-btn object-contain" />
                        )}
                      </div>
                    ))}
                  </div>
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
                {item.price && <p className="break-words text-2xl font-bold tracking-tight">{item.price}</p>}
                {item.description && <p className="whitespace-pre-wrap break-words text-pretty text-base leading-relaxed">{item.description}</p>}
                {productOptions.length > 0 && !demoMode && (
                  <div className="space-y-2 pt-1">
                    <span className="block text-sm font-semibold">{optionLabel}</span>
                    <div className="flex flex-wrap gap-2" role="group" aria-label={optionLabel}>
                      {productOptions.map((choice) => (
                        <button key={choice} type="button" aria-pressed={selectedOption === choice} onClick={() => setSelectedOption(choice)}
                          className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition ${selectedOption === choice ? "border-page-fg bg-page-fg text-page-bg" : "border-page-border bg-page-btn text-page-btn-fg"}`}>
                          {choice}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        {/* The action bar sticks to the bottom of the full-screen
            view, so ordering never requires scrolling past a long
            description or photo list. Its bottom padding respects
            the phone's safe area. While the order form is open the
            form carries its own send/back actions, so this bar is
            hidden. */}
        {!(ordering && !demoMode && href) && (
          <div className="sticky bottom-0 z-10 border-t border-page-border bg-page-bg px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            <div className="mx-auto w-full max-w-lg">
              {action ?? (
                <p className="flex min-h-[52px] items-center justify-center rounded-2xl bg-page-btn px-4 py-3 text-center text-sm leading-relaxed text-page-card-muted">
                  This shop hasn&apos;t added WhatsApp ordering yet.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    )}
  </article>;
}
