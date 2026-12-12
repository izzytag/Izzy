import { useMemo, useState } from "react";
import { Check, ChevronRight, MapPin, Minus, Plus, Search, ShoppingBag, Trash2, X } from "lucide-react";
import { DISHES, FIRST_OUTLET, OUTLETS, PRODUCTS, money, type Item } from "./data";
import { Card, DesignShell, Phone, Segmented, chip, inkBtn, softBtn } from "./ui";

type View = "shop" | "single" | "franchise";
type CartLine = { item: Item; option: string; qty: number; unit: number };

export function CustomerDesign() {
  const [view, setView] = useState<View>("single");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [detail, setDetail] = useState<Item | null>(null);
  const [option, setOption] = useState("");
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [outletId, setOutletId] = useState("bandra");
  const [sent, setSent] = useState(false);

  const outlet = OUTLETS.find(o => o.id === outletId) ?? FIRST_OUTLET;
  const source = view === "shop" ? PRODUCTS : DISHES.filter(d => view !== "franchise" || !outlet.hidden.includes(d.id));
  const categories = ["All", ...Array.from(new Set(source.map(i => i.category)))];
  const visible = source.filter(i =>
    (category === "All" || i.category === category) &&
    (!vegOnly || i.veg) &&
    i.name.toLowerCase().includes(query.toLowerCase()),
  );
  const count = cart.reduce((n, l) => n + l.qty, 0);
  const total = cart.reduce((n, l) => n + l.qty * l.unit, 0);
  const business = view === "shop" ? "Cake Factory" : view === "single" ? "Spice Route" : `Curry House Co. — ${outlet.area}`;
  const intro = view === "shop" ? "Homemade cakes and tiffins in Pune. Order by 10am for lunch." : view === "single" ? "North Indian kitchen in Bandra. Save your order and show it at the counter." : `${outlet.area}, Mumbai. Save your order and show it at this outlet's counter.`;

  function switchView(v: View) { setView(v); setCategory("All"); setQuery(""); setCart([]); setDetail(null); setShowCart(false); setSent(false); }
  function open(item: Item) {
    setDetail(item);
    setOption(item.options?.[Math.min(1, item.options.length - 1)]?.label ?? "");
    setQty(1);
  }
  function add() {
    if (!detail) return;
    const chosen = detail.options?.find(o => o.label === option);
    const unit = chosen?.price ?? detail.price;
    setCart(prev => {
      const found = prev.find(l => l.item.id === detail.id && l.option === option);
      if (found) return prev.map(l => l === found ? { ...l, qty: l.qty + qty } : l);
      return [...prev, { item: detail, option, qty, unit }];
    });
    setDetail(null);
  }

  return (
    <DesignShell eyebrow="Customer pages · Interactive design" title="The customer never has to guess the next step." sub="Shop has one ordering route: cart, then WhatsApp. Menu has one route: save the order, show it at the counter. Franchise starts with the outlet, then the same calm menu. Options always have a sensible default.">
      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_430px]">
        <div className="space-y-5">
          <Card>
            <Segmented label="Customer page type" value={view} onChange={switchView} options={[{value:"shop",label:"Shop"},{value:"single",label:"Single menu"},{value:"franchise",label:"Franchise"}]} />
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                ["Shop", "Prices and total stay visible. One cart sends one WhatsApp order."],
                ["Single menu", "Prices stay on dishes. Saved order lists items and quantities only, because tax differs per dish."],
                ["Franchise", "Outlet first, then that outlet's dishes and QR. No wrong-counter orders."],
              ].map(([t,d]) => <div key={t} className="rounded-3xl bg-[#F3F3F1] p-4"><h3 className="font-black">{t}</h3><p className="mt-1 text-sm leading-relaxed text-[#1E2330]/65">{d}</p></div>)}
            </div>
          </Card>
          <Card>
            <h2 className="text-2xl font-black">Friction removed</h2>
            <ul className="mt-5 space-y-3">
              {[
                "Spice level defaults to Medium — adding never fails after the tap.",
                "Portion prices are visible on the dish and in the option selector.",
                "Shop does not show two competing order buttons.",
                "Saved order explains itself before the customer reaches the counter.",
                "Search, category tabs and Veg only stay within thumb reach.",
                "Empty cart, empty search and published/success states are designed, not improvised.",
              ].map(x => <li key={x} className="flex gap-3 font-semibold leading-relaxed"><Check className="mt-1 h-5 w-5 shrink-0" />{x}</li>)}
            </ul>
          </Card>
          <Card className="bg-[#2665D6] text-white">
            <p className="text-sm font-black uppercase tracking-[.16em] text-white/70">Customer promise</p>
            <h2 className="mt-2 text-3xl font-black">Scan. Choose. Done.</h2>
            <p className="mt-3 leading-relaxed text-white/80">No app download, no account, no commission, and no payment taken by Izzy. The business keeps the customer and the money.</p>
          </Card>
        </div>

        <Phone label={`${business} · Customer page`}>
          <div className="relative flex min-h-[700px] flex-col bg-[#F3F3F1]">
            <header className="sticky top-0 z-10 border-b border-black/[.06] bg-white/95 px-5 pb-4 pt-2 backdrop-blur">
              <div className="flex items-center gap-3">
                <img src={view === "shop" ? "/examples/priya-logo.webp" : "/examples/spice-route-logo.webp"} alt="" className="h-12 w-12 rounded-full object-cover" />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-xl font-black">{business}</h2>
                  <p className="truncate text-sm font-semibold text-[#1E2330]/55">{view === "shop" ? "izzytag.shop/cakefactory" : view === "single" ? "izzytag.shop/spiceroute" : `izzytag.shop/${outlet.handle}`}</p>
                </div>
                <button type="button" onClick={() => setShowCart(true)} className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1E2330] text-[#D2E823]" aria-label={view === "shop" ? "Open cart" : "View saved order"}>
                  <ShoppingBag className="h-6 w-6" />
                  {count > 0 && <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#D2E823] px-1 text-xs font-black text-[#1E2330]">{count}</span>}
                </button>
              </div>
              <p className="mt-3 leading-relaxed text-[#1E2330]/65">{intro}</p>
              {view === "franchise" && (
                <label className="mt-4 block">
                  <span className="flex items-center gap-2 text-sm font-black"><MapPin className="h-4 w-4" /> Choose your outlet</span>
                  <select value={outletId} onChange={e => { setOutletId(e.target.value); setCart([]); setCategory("All"); }} className="mt-2 min-h-[52px] w-full rounded-2xl border border-black/10 bg-white px-3 font-bold">
                    {OUTLETS.filter(o => o.live).map(o => <option key={o.id} value={o.id}>{o.area} · {o.dishes} dishes</option>)}
                  </select>
                </label>
              )}
              <label className="relative mt-4 block">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#1E2330]/40" />
                <input value={query} onChange={e => setQuery(e.target.value)} placeholder={view === "shop" ? "Search products…" : "Search dishes…"} className="min-h-[52px] w-full rounded-full border border-black/10 bg-[#F3F3F1] pl-12 pr-4 font-semibold outline-none focus:border-[#1E2330]" />
              </label>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {categories.map(c => <button key={c} type="button" onClick={() => setCategory(c)} className={`${chip} shrink-0 ${category === c ? "bg-[#1E2330] text-[#D2E823]" : "bg-[#F3F3F1]"}`}>{c}</button>)}
                {view !== "shop" && <button type="button" aria-pressed={vegOnly} onClick={() => setVegOnly(!vegOnly)} className={`${chip} shrink-0 ${vegOnly ? "bg-green-700 text-white" : "bg-green-50 text-green-900"}`}>Veg only</button>}
              </div>
            </header>

            <main className="flex-1 px-4 py-4">
              <h3 className="px-1 text-2xl font-black">{view === "shop" ? "Products" : "Menu"}</h3>
              {visible.length === 0 ? (
                <div className="mt-5 rounded-[1.6rem] bg-white p-6 text-center">
                  <Search className="mx-auto h-10 w-10 text-[#1E2330]/35" />
                  <h4 className="mt-3 font-black">Nothing matches</h4>
                  <p className="mt-1 text-sm text-[#1E2330]/60">Try another search or category.</p>
                  <button type="button" onClick={() => { setQuery(""); setCategory("All"); setVegOnly(false); }} className={`${softBtn} mt-4 w-full`}>Clear filters</button>
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {visible.map((item, i) => (
                    <button key={item.id} type="button" onClick={() => open(item)} className={`overflow-hidden rounded-[1.4rem] bg-white text-left shadow-[0_12px_30px_-24px_rgba(30,35,48,.6)] ${i % 3 === 0 ? "row-span-1" : ""}`}>
                      <span className="relative block">
                        <img src={item.image} alt={item.name} loading="lazy" className={`w-full object-cover ${i % 3 === 0 ? "aspect-[4/5]" : "aspect-square"}`} />
                        {item.badge && <span className="absolute left-2 top-2 rounded-full bg-[#D2E823] px-2.5 py-1 text-[11px] font-black">{item.badge}</span>}
                        {view !== "shop" && <span className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border-2 bg-white ${item.veg ? "border-green-700" : "border-red-700"}`} aria-label={item.veg ? "Vegetarian" : "Non-vegetarian"}><span className={`h-2.5 w-2.5 rounded-full ${item.veg ? "bg-green-700" : "bg-red-700"}`} /></span>}
                      </span>
                      <span className="block p-3.5">
                        <span className="block font-black leading-snug">{item.name}</span>
                        <span className="mt-1 block text-sm text-[#1E2330]/55">{item.category}</span>
                        <span className="mt-2 flex items-center justify-between"><strong>{item.options?.some(o => o.price) ? `${money(Math.min(...item.options.map(o => o.price ?? item.price)))} onwards` : money(item.price)}</strong><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1E2330] text-[#D2E823]"><Plus className="h-5 w-5" /></span></span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <p className="py-6 text-center text-sm font-semibold text-[#1E2330]/45">Made with Izzy · Demo page</p>
            </main>

            {count > 0 && !showCart && !detail && (
              <div className="sticky bottom-0 border-t border-black/10 bg-white p-4">
                <button type="button" onClick={() => setShowCart(true)} className={`${inkBtn} w-full`}>
                  {count} item{count === 1 ? "" : "s"} · {view === "shop" ? `View cart · ${money(total)}` : "View saved order"} <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}

            {detail && (
              <div className="absolute inset-0 z-20 flex items-end bg-black/45" role="dialog" aria-modal="true" aria-label={detail.name}>
                <div className="max-h-[92%] w-full overflow-y-auto rounded-t-[2rem] bg-white">
                  <div className="relative">
                    <img src={detail.image} alt={detail.name} className="aspect-[4/3] w-full object-cover" />
                    <button type="button" onClick={() => setDetail(null)} aria-label="Close" className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow"><X className="h-5 w-5" /></button>
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-4"><h3 className="text-2xl font-black">{detail.name}</h3><strong className="text-xl">{money(detail.options?.find(o => o.label === option)?.price ?? detail.price)}</strong></div>
                    <p className="mt-2 leading-relaxed text-[#1E2330]/65">{detail.description}</p>
                    {detail.options && (
                      <fieldset className="mt-5">
                        <legend className="font-black">{detail.optionLabel}</legend>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {detail.options.map(o => (
                            <button key={o.label} type="button" aria-pressed={option === o.label} onClick={() => setOption(o.label)} className={`${chip} border ${option === o.label ? "border-[#1E2330] bg-[#1E2330] text-[#D2E823]" : "border-black/10 bg-white"}`}>
                              {o.label}{o.price ? ` · ${money(o.price)}` : ""}
                            </button>
                          ))}
                        </div>
                        <p className="mt-2 text-sm text-[#1E2330]/55">A sensible option is selected for you. Change it only if you want.</p>
                      </fieldset>
                    )}
                    <div className="mt-6 flex items-center justify-between">
                      <span className="font-black">Quantity</span>
                      <span className="flex items-center gap-2">
                        <button type="button" aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))} className="flex h-11 w-11 items-center justify-center rounded-full border border-black/10"><Minus className="h-5 w-5" /></button>
                        <strong className="w-8 text-center text-lg">{qty}</strong>
                        <button type="button" aria-label="Increase quantity" onClick={() => setQty(qty + 1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-black/10"><Plus className="h-5 w-5" /></button>
                      </span>
                    </div>
                    <button type="button" onClick={add} className={`${inkBtn} mt-6 w-full`}>
                      {view === "shop" ? `Add to cart · ${money((detail.options?.find(o => o.label === option)?.price ?? detail.price) * qty)}` : "Add to saved order"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showCart && (
              <div className="absolute inset-0 z-20 flex items-end bg-black/45" role="dialog" aria-modal="true" aria-label={view === "shop" ? "Your cart" : "Your saved order"}>
                <div className="max-h-[92%] w-full overflow-y-auto rounded-t-[2rem] bg-white p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div><h3 className="text-2xl font-black">{view === "shop" ? "Your cart" : "Your saved order"}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#1E2330]/60">{view === "shop" ? "One clear message goes to the seller on WhatsApp." : "Show this at the counter. Prices are on the menu; the counter will bill you."}</p></div>
                    <button type="button" onClick={() => setShowCart(false)} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F3F3F1]"><X className="h-5 w-5" /></button>
                  </div>
                  {cart.length === 0 ? (
                    <div className="py-10 text-center"><ShoppingBag className="mx-auto h-12 w-12 text-[#1E2330]/30" /><h4 className="mt-3 font-black">Nothing here yet</h4><p className="mt-1 text-sm text-[#1E2330]/60">Add {view === "shop" ? "a product" : "a dish"} to get started.</p></div>
                  ) : (
                    <>
                      <div className="mt-5 space-y-3">
                        {cart.map((line, i) => (
                          <div key={`${line.item.id}-${line.option}`} className="flex items-center gap-3 rounded-3xl bg-[#F3F3F1] p-3">
                            <img src={line.item.image} alt="" className="h-14 w-14 rounded-2xl object-cover" />
                            <div className="min-w-0 flex-1"><p className="truncate font-black">{line.item.name} × {line.qty}</p>{line.option && <p className="text-sm text-[#1E2330]/55">{line.item.optionLabel}: {line.option}</p>}</div>
                            {view === "shop" && <strong>{money(line.unit * line.qty)}</strong>}
                            <button type="button" aria-label={`Remove ${line.item.name}`} onClick={() => setCart(cart.filter((_, x) => x !== i))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-red-50"><Trash2 className="h-5 w-5" /></button>
                          </div>
                        ))}
                      </div>
                      {view === "shop" ? (
                        <>
                          <div className="mt-5 flex items-center justify-between border-t border-black/10 pt-4 text-lg"><span className="font-bold">Total</span><strong>{money(total)}</strong></div>
                          <div className="mt-4 rounded-3xl bg-[#F3F3F1] p-4 text-sm leading-relaxed">
                            <p className="font-black">WhatsApp message preview</p>
                            <p className="mt-2">Hi {business}! I would like to order:<br />{cart.map(l => `• ${l.item.name}${l.option ? ` (${l.option})` : ""} × ${l.qty} — ${money(l.unit * l.qty)}`).join("\n")}<br /><strong>Total: {money(total)}</strong><br />Please confirm delivery and payment.</p>
                          </div>
                          <button type="button" onClick={() => setSent(true)} className="mt-4 flex min-h-[56px] w-full items-center justify-center rounded-full bg-[#25D366] px-6 text-base font-black text-white active:scale-[.98]">{sent ? "Demo order ready to send" : "Order on WhatsApp"}</button>
                          <p className="mt-2 text-center text-xs font-semibold text-[#1E2330]/50">Demo only — no message is sent.</p>
                        </>
                      ) : (
                        <>
                          <p className="mt-5 rounded-3xl bg-[#EEF3C8] p-4 font-semibold leading-relaxed">Saved on this phone. No account needed. Items and quantities only — tax differs per dish, so the counter prepares the bill.</p>
                          <button type="button" onClick={() => setShowCart(false)} className={`${inkBtn} mt-4 w-full`}>Add more dishes</button>
                          <button type="button" onClick={() => setCart([])} className={`${softBtn} mt-2 w-full`}>Clear saved order</button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </Phone>
      </div>
    </DesignShell>
  );
}
