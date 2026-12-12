import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, BarChart3, Check, ChevronRight, Copy, Eye, Link2, Palette, Pencil, Plus, QrCode, Share2, Sparkles, Trash2, Users, Wallet } from "lucide-react";
import { DISHES, FIRST_OUTLET, OUTLETS, PRODUCTS, money, type Item } from "./data";
import { BottomNav, Card, DesignShell, Phone, Segmented, StateDemo, chip, inkBtn, softBtn } from "./ui";

type Account = "shop" | "single" | "franchise";
type Section = "home" | "manage" | "appearance" | "qr" | "analytics" | "plan" | "partner";

const sections: { value: Section; label: string }[] = [
  { value:"home", label:"Home" }, { value:"manage", label:"Manage" }, { value:"appearance", label:"Appearance" },
  { value:"qr", label:"QR" }, { value:"analytics", label:"Analytics" }, { value:"plan", label:"Plan" }, { value:"partner", label:"Partner" },
];

export function DashboardsDesign() {
  const [account, setAccount] = useState<Account>("franchise");
  const [section, setSection] = useState<Section>("home");
  const [items, setItems] = useState<Item[]>(DISHES);
  const [products, setProducts] = useState<Item[]>(PRODUCTS);
  const [linked, setLinked] = useState<Record<string, string[]>>(() => Object.fromEntries(OUTLETS.map(o => [o.id, DISHES.filter(d => !o.hidden.includes(d.id)).map(d => d.id)])));
  const [outletId, setOutletId] = useState("bandra");
  const [colour, setColour] = useState("#1E2330");
  const [accent, setAccent] = useState("#D2E823");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [ordersOn, setOrdersOn] = useState(true);

  const isShop = account === "shop";
  const catalogue = isShop ? products : items;
  const setCatalogue = isShop ? setProducts : setItems;
  const noun = isShop ? "products" : "dishes";
  const title = account === "shop" ? "Cake Factory" : account === "single" ? "Spice Route" : "Curry House Co.";
  const meta = account === "shop" ? "Shop · Pune · Orders on WhatsApp" : account === "single" ? "Single restaurant · Bandra, Mumbai" : "5 outlets · Mumbai";
  const outlet = OUTLETS.find(o => o.id === outletId) ?? FIRST_OUTLET;

  const stats = useMemo(() => account === "franchise"
    ? [["Page views", "3,708"], ["Saved orders", "486"], ["Outlets live", "4 of 5"], ["Monthly bill", "₹495"]]
    : account === "single"
      ? [["Menu views", "1,284"], ["Saved orders", "212"], ["QR scans", "936"], ["Top dish", "Paneer Tikka"]]
      : [["Shop views", "842"], ["WhatsApp orders", "96"], ["Cart adds", "231"], ["Top product", "Chocolate cake"]], [account]);

  function flash(message: string) { setNotice(message); window.setTimeout(() => setNotice(""), 2600); }
  function move(index: number, dir: -1 | 1) {
    const next = [...catalogue]; const target = index + dir;
    if (target < 0 || target >= next.length) return;
    const a=next[index] as Item; const b=next[target] as Item; next[index]=b; next[target]=a; setCatalogue(next); flash("Order updated. Customers see the new order immediately.");
  }
  function toggleLink(dishId: string) {
    const current = linked[outletId] ?? [];
    setLinked({ ...linked, [outletId]: current.includes(dishId) ? current.filter(x => x !== dishId) : [...current, dishId] });
    flash(current.includes(dishId) ? `Removed from ${outlet.area}. Master menu unchanged.` : `Linked to ${outlet.area}. No details re-entered.`);
  }

  return (
    <DesignShell eyebrow="Dashboards · Interactive design" title="One dashboard. The right home for every business." sub="Shop, single restaurant and franchise share the same shell, so owners never relearn Izzy as they grow. What changes is the job: products and WhatsApp orders, dishes and saved orders, or outlets and one master menu.">
      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1fr)_430px]">
        <div className="space-y-5">
          <Card>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-sm font-black uppercase tracking-wide text-[#1E2330]/50">Account type</p>
                <div className="mt-3"><Segmented label="Account type" value={account} onChange={v => { setAccount(v); setSection("home"); }} options={[{value:"shop",label:"Shop"},{value:"single",label:"Single"},{value:"franchise",label:"Multiple"}]} /></div>
              </div>
              <div>
                <p className="text-sm font-black uppercase tracking-wide text-[#1E2330]/50">Dashboard section</p>
                <div className="mt-3"><Segmented label="Dashboard section" value={section} onChange={setSection} options={sections} /></div>
              </div>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                ["Shop home", "Products, cart activity, WhatsApp orders, orders ON/OFF."],
                ["Single home", "Dishes, saved orders, table QR, menu preview."],
                ["Franchise home", "Brand profile, create outlet, master menu, outlet profiles."],
              ].map(([t,d]) => <div key={t} className="rounded-3xl bg-[#F3F3F1] p-4"><h3 className="font-black">{t}</h3><p className="mt-1 text-sm leading-relaxed text-[#1E2330]/65">{d}</p></div>)}
            </div>
          </Card>

          <Card>
            <h2 className="text-2xl font-black">Management without repeated work</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                ["Create once", isShop ? "Add a product with photos, price, category and options." : "Add a dish once with full details in the master menu."],
                ["Edit anywhere", "Change a price or photo and every linked page updates."],
                ["Delete safely", "Delete an item, hide it for today, or remove it from one outlet only."],
                ["Preview first", "See the customer page before publishing appearance or menu changes."],
              ].map(([t,d]) => <div key={t} className="flex gap-3 rounded-3xl border border-black/[.06] p-4"><Check className="mt-0.5 h-5 w-5 shrink-0" /><div><h3 className="font-black">{t}</h3><p className="mt-1 text-sm leading-relaxed text-[#1E2330]/65">{d}</p></div></div>)}
            </div>
            <p className="mt-5 rounded-3xl bg-[#EEF3C8] p-4 font-semibold leading-relaxed">Try it in the phone: switch account type, open Manage, move items up or down, delete one, link dishes to an outlet, change brand colours, then preview.</p>
          </Card>

          <div>
            <h2 className="mb-4 text-2xl font-black">Complete states, not happy-path only</h2>
            <StateDemo />
          </div>
        </div>

        <Phone label={`${title} · ${sections.find(s => s.value === section)?.label}`}>
          <div className="flex min-h-[700px] flex-col bg-[#F3F3F1]">
            <div className="bg-white px-5 pb-4 pt-2">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1E2330] text-lg font-black text-[#D2E823]">i</span>
                <span className="rounded-full bg-[#EEF3C8] px-3 py-1.5 text-xs font-black">{account === "franchise" ? "PRO · 5 OUTLETS" : "PRO"}</span>
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F3F3F1] font-black">{title[0]}</span>
              </div>
              <h2 className="mt-4 text-[1.75rem] font-black leading-tight">{title}</h2>
              <p className="mt-1 font-semibold text-[#1E2330]/60">{meta}</p>
              {notice && <p role="status" className="mt-3 rounded-2xl bg-[#1E2330] p-3 text-sm font-bold text-white">{notice}</p>}
            </div>

            <div className="flex-1 px-5 py-5">
              {section === "home" && (
                <div className="space-y-4">
                  {account === "franchise" && <button type="button" onClick={() => flash("Create outlet opens name, area and page-name fields. The new outlet starts with the full master menu.")} className={`${inkBtn} w-full`}><Plus className="h-5 w-5" /> Create a new outlet</button>}
                  <div className="grid grid-cols-2 gap-3">
                    {stats.map(([a,b]) => <div key={a} className="rounded-3xl bg-white p-4"><p className="text-sm font-bold text-[#1E2330]/55">{a}</p><p className="mt-1 truncate text-xl font-black">{b}</p></div>)}
                  </div>

                  {account === "shop" && (
                    <>
                      <div className="flex items-center justify-between rounded-3xl bg-white p-4">
                        <div><h3 className="font-black">WhatsApp orders</h3><p className="text-sm text-[#1E2330]/60">{ordersOn ? "Customers can order now." : "Ordering is paused. Shop stays visible."}</p></div>
                        <button type="button" role="switch" aria-checked={ordersOn} aria-label="WhatsApp orders" onClick={() => setOrdersOn(!ordersOn)} className={`h-9 w-16 shrink-0 rounded-full p-1 transition ${ordersOn ? "bg-[#25D366]" : "bg-black/15"}`}><span className={`block h-7 w-7 rounded-full bg-white transition ${ordersOn ? "translate-x-7" : ""}`} /></button>
                      </div>
                      <button type="button" onClick={() => setSection("manage")} className="w-full rounded-3xl bg-white p-4 text-left"><span className="flex items-center justify-between font-black">Products <ChevronRight className="h-5 w-5" /></span><span className="mt-1 block text-sm text-[#1E2330]/60">{products.length} live · Add with AI or one by one</span></button>
                    </>
                  )}

                  {account === "single" && (
                    <>
                      <button type="button" onClick={() => setSection("manage")} className="w-full rounded-3xl bg-white p-4 text-left"><span className="flex items-center justify-between font-black">Menu items <ChevronRight className="h-5 w-5" /></span><span className="mt-1 block text-sm text-[#1E2330]/60">{items.length} dishes · Saved order at the counter</span></button>
                      <div className="rounded-3xl bg-[#EEF3C8] p-4"><h3 className="font-black">Next step</h3><p className="mt-1 text-sm leading-relaxed">Print the table QR code. Menus with a QR on every table get scanned without staff explaining the link.</p><button type="button" onClick={() => setSection("qr")} className={`${softBtn} mt-3 w-full`}>Open QR code</button></div>
                    </>
                  )}

                  {account === "franchise" && (
                    <>
                      <button type="button" onClick={() => setSection("manage")} className="flex w-full items-center gap-4 rounded-3xl bg-white p-4 text-left">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EEF3C8]"><Sparkles className="h-6 w-6" /></span>
                        <span className="flex-1"><span className="block font-black">Master menu</span><span className="block text-sm text-[#1E2330]/60">{items.length} dishes · Upload dishes here</span></span>
                        <span className="rounded-full bg-[#D2E823] px-3 py-2 text-sm font-black">Upload</span>
                      </button>
                      <h3 className="pt-1 text-xl font-black">Your outlets</h3>
                      {OUTLETS.map(o => (
                        <button key={o.id} type="button" onClick={() => { setOutletId(o.id); setSection("manage"); }} className="flex w-full items-center gap-3 rounded-3xl bg-white p-4 text-left">
                          <img src="/examples/spice-paneer-tikka.webp" alt="" className="h-12 w-12 rounded-full object-cover" />
                          <span className="min-w-0 flex-1"><span className="block truncate font-black">{o.area}</span><span className="block truncate text-sm text-[#1E2330]/55">izzytag.shop/{o.handle} · {(linked[o.id] ?? []).length} dishes</span></span>
                          {o.live ? <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-black text-green-800">Live</span> : <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-900">Draft</span>}
                          <ChevronRight className="h-5 w-5 shrink-0" />
                        </button>
                      ))}
                      <div className="rounded-3xl bg-[#1E2330] p-4 text-white"><p className="text-sm font-bold text-white/65">Combined bill</p><p className="mt-1 text-2xl font-black">5 outlets × ₹99 = ₹495/month</p><p className="mt-1 text-sm text-white/65">One bill for the whole franchise. Cancel anytime.</p></div>
                    </>
                  )}
                </div>
              )}

              {section === "manage" && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <button type="button" onClick={() => flash(`AI draft started. Upload up to 20 photos; review names, categories and prices before publishing.`)} className={`${inkBtn} flex-1 px-3`}><Sparkles className="h-5 w-5" /> Upload with AI</button>
                    <button type="button" onClick={() => flash(`Add ${isShop ? "product" : "dish"} opens photo, price, category, options and description.`)} className={`${softBtn} flex-1 px-3`}><Plus className="h-5 w-5" /> Add {isShop ? "product" : "dish"}</button>
                  </div>

                  {account === "franchise" && (
                    <div className="rounded-3xl bg-white p-4">
                      <label className="text-sm font-black" htmlFor="outlet-picker">Dishes at this outlet</label>
                      <select id="outlet-picker" value={outletId} onChange={e => setOutletId(e.target.value)} className="mt-2 min-h-[52px] w-full rounded-2xl border border-black/10 bg-white px-3 font-bold">
                        {OUTLETS.map(o => <option key={o.id} value={o.id}>{o.area}</option>)}
                      </select>
                      <p className="mt-2 text-sm leading-relaxed text-[#1E2330]/60">Add or remove master-menu dishes for {outlet.area}. Nothing to re-enter here.</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    {catalogue.map((item, i) => {
                      const isLinked = account !== "franchise" || (linked[outletId] ?? []).includes(item.id);
                      return (
                        <article key={item.id} className={`rounded-3xl bg-white p-3 ${isLinked ? "" : "opacity-55"}`}>
                          <div className="flex items-center gap-3">
                            <img src={item.image} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
                            <div className="min-w-0 flex-1">
                              <h3 className="truncate font-black">{item.name}</h3>
                              <p className="text-sm text-[#1E2330]/55">{item.category} · {money(item.price)}{item.optionLabel ? ` · ${item.optionLabel}` : ""}</p>
                              <p className="mt-0.5 text-xs font-black">{account === "franchise" ? (isLinked ? `Live at ${outlet.area}` : `Not at ${outlet.area}`) : "Live"}</p>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {account === "franchise" ? (
                              <button type="button" onClick={() => toggleLink(item.id)} className={`${chip} ${isLinked ? "bg-red-50 text-red-800" : "bg-[#EEF3C8]"}`}>{isLinked ? "Remove" : "Add back"}</button>
                            ) : (
                              <button type="button" onClick={() => { setCatalogue(catalogue.filter(x => x.id !== item.id)); flash(`${item.name} deleted. This can be undone from Trash for 30 days.`); }} className={`${chip} bg-red-50 text-red-800`}><Trash2 className="mr-1 h-4 w-4" /> Delete</button>
                            )}
                            <button type="button" onClick={() => flash(`Edit ${item.name}: photo, name, category, price, options and description.`)} className={`${chip} bg-[#F3F3F1]`}><Pencil className="mr-1 h-4 w-4" /> Edit</button>
                            <button type="button" aria-label={`Move ${item.name} up`} onClick={() => move(i, -1)} className={`${chip} bg-[#F3F3F1] px-3`}><ArrowUp className="h-4 w-4" /></button>
                            <button type="button" aria-label={`Move ${item.name} down`} onClick={() => move(i, 1)} className={`${chip} bg-[#F3F3F1] px-3`}><ArrowDown className="h-4 w-4" /></button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  {catalogue.length === 0 && <div className="rounded-3xl bg-white p-6 text-center"><h3 className="font-black">No {noun} yet</h3><p className="mt-1 text-sm text-[#1E2330]/60">Upload photos with AI or add the first {isShop ? "product" : "dish"} manually.</p></div>}
                </div>
              )}

              {section === "appearance" && (
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-[1.6rem] bg-white">
                    <div className="p-5" style={{ background: colour, color: accent }}>
                      <p className="text-sm font-black uppercase tracking-wide opacity-80">Customer preview</p>
                      <h3 className="mt-1 text-2xl font-black">{title}</h3>
                      <p className="mt-1 text-sm opacity-80">{meta}</p>
                      <span className="mt-4 inline-flex min-h-11 items-center rounded-full px-4 font-black" style={{ background: accent, color: colour }}>{isShop ? "Order on WhatsApp" : "View menu"}</span>
                    </div>
                    <div className="space-y-3 p-4">
                      {catalogue.slice(0,3).map(item => <div key={item.id} className="flex items-center gap-3"><img src={item.image} alt="" className="h-12 w-12 rounded-xl object-cover" /><span className="flex-1 font-black">{item.name}</span><strong>{money(item.price)}</strong></div>)}
                    </div>
                  </div>
                  <div className="rounded-3xl bg-white p-4">
                    <h3 className="flex items-center gap-2 font-black"><Palette className="h-5 w-5" /> Brand colours</h3>
                    <p className="mt-1 text-sm text-[#1E2330]/60">Pro feature. Contrast is checked before saving.</p>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <label className="text-sm font-black">Background<input type="color" value={colour} onChange={e => setColour(e.target.value)} className="mt-2 h-12 w-full cursor-pointer rounded-2xl border border-black/10 bg-white p-1" /></label>
                      <label className="text-sm font-black">Button / accent<input type="color" value={accent} onChange={e => setAccent(e.target.value)} className="mt-2 h-12 w-full cursor-pointer rounded-2xl border border-black/10 bg-white p-1" /></label>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {[["Izzy ink","#1E2330","#D2E823"],["Cobalt","#2665D6","#FFFFFF"],["Marigold","#7A3E00","#FFE8A3"],["Mint","#14532D","#D9F99D"]].map(([name,bg,fg]) => (
                        <button key={name} type="button" onClick={() => { setColour(bg as string); setAccent(fg as string); }} className={`${chip} border border-black/10 bg-white`}><span className="mr-2 h-4 w-4 rounded-full border border-black/10" style={{ background:bg }} />{name}</button>
                      ))}
                    </div>
                  </div>
                  <button type="button" onClick={() => flash("Appearance published. Customer pages updated.")} className={`${inkBtn} w-full`}><Eye className="h-5 w-5" /> Preview and publish</button>
                </div>
              )}

              {section === "qr" && (
                <div className="space-y-4 text-center">
                  <div className="rounded-[1.6rem] bg-white p-6">
                    <QrCode className="mx-auto h-44 w-44" strokeWidth={1.05} />
                    <h3 className="mt-4 text-xl font-black">{account === "franchise" ? `${outlet.area} QR code` : "Your QR code"}</h3>
                    <p className="mt-1 break-all font-semibold text-[#1E2330]/60">izzytag.shop/{account === "franchise" ? outlet.handle : account === "single" ? "spiceroute" : "cakefactory"}</p>
                  </div>
                  {account === "franchise" && <select aria-label="Outlet QR" value={outletId} onChange={e => setOutletId(e.target.value)} className="min-h-[52px] w-full rounded-2xl border border-black/10 bg-white px-3 font-bold">{OUTLETS.map(o => <option key={o.id} value={o.id}>{o.area}</option>)}</select>}
                  <button type="button" onClick={() => { setCopied(true); flash("Link copied."); }} className={`${softBtn} w-full`}><Copy className="h-5 w-5" />{copied ? "Copied" : "Copy link"}</button>
                  <button type="button" onClick={() => flash("Printable table card prepared with QR, business name and short instruction.")} className={`${inkBtn} w-full`}><Share2 className="h-5 w-5" /> Print table card</button>
                  <p className="text-sm leading-relaxed text-[#1E2330]/60">The QR never changes when prices or {noun} change. Print once.</p>
                </div>
              )}

              {section === "analytics" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">{stats.map(([a,b]) => <div key={a} className="rounded-3xl bg-white p-4"><p className="text-sm font-bold text-[#1E2330]/55">{a}</p><p className="mt-1 text-xl font-black">{b}</p></div>)}</div>
                  <div className="rounded-3xl bg-white p-4">
                    <h3 className="flex items-center gap-2 font-black"><BarChart3 className="h-5 w-5" /> Views, last 7 days</h3>
                    <div className="mt-5 flex h-36 items-end gap-2" aria-label="Bar chart of daily views">
                      {[42,58,51,76,69,92,84].map((v,i) => <div key={i} className="flex flex-1 flex-col items-center gap-2"><div className="w-full rounded-t-xl bg-[#1E2330]" style={{ height:`${v}%` }} /><span className="text-[11px] font-bold text-[#1E2330]/50">{["M","T","W","T","F","S","S"][i]}</span></div>)}
                    </div>
                  </div>
                  <div className="rounded-3xl bg-[#EEF3C8] p-4"><h3 className="font-black">What this means</h3><p className="mt-1 text-sm leading-relaxed">Weekend scans are strongest. Keep the QR on every table and check sold-out {noun} before peak hours.</p></div>
                </div>
              )}

              {section === "plan" && (
                <div className="space-y-4">
                  <div className="rounded-[1.6rem] bg-[#1E2330] p-5 text-white">
                    <p className="text-sm font-black uppercase tracking-wide text-[#D2E823]">Current plan</p>
                    <h3 className="mt-2 text-3xl font-black">Pro</h3>
                    <p className="mt-1 text-white/70">{account === "franchise" ? "5 outlets × ₹99 = ₹495/month, one combined bill." : "₹99/month. Unlimited items, brand colours, 30-day analytics."}</p>
                    <p className="mt-4 rounded-2xl bg-white/10 p-3 text-sm font-semibold">Renews 13 January 2027 · Cancel anytime · Pro stays on until period end</p>
                  </div>
                  {[["Free","₹0 forever","Up to 5 items, Light & Dark themes, 7-day analytics."],["Pro","₹99/month","Unlimited items, all themes, brand colours, no Izzy branding."],["Franchise","₹99/outlet/month","Master menu, outlet profiles, per-outlet QR, one combined bill."]].map(([name,price,body]) => (
                    <div key={name} className="rounded-3xl bg-white p-4"><div className="flex items-center justify-between gap-3"><h3 className="font-black">{name}</h3><strong>{price}</strong></div><p className="mt-1 text-sm leading-relaxed text-[#1E2330]/60">{body}</p></div>
                  ))}
                  <button type="button" onClick={() => flash("Cancellation keeps Pro until the paid period ends. Nothing is deleted.")} className={`${softBtn} w-full`}>Cancel subscription</button>
                </div>
              )}

              {section === "partner" && (
                <div className="space-y-4">
                  <div className="rounded-[1.6rem] bg-[#2665D6] p-5 text-white">
                    <p className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-white/75"><Wallet className="h-5 w-5" /> Partner earnings</p>
                    <p className="mt-2 text-4xl font-black">₹2,500<span className="text-lg font-bold text-white/70">/month</span></p>
                    <p className="mt-1 text-white/75">50 paying customers × ₹50. Paid monthly while customers stay on Pro.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {[["Customers", "50"], ["Pending review", "3"], ["Paid this month", "₹2,350"], ["Next payout", "1 Jan"]].map(([a,b]) => <div key={a} className="rounded-3xl bg-white p-4"><p className="text-sm font-bold text-[#1E2330]/55">{a}</p><p className="mt-1 text-xl font-black">{b}</p></div>)}
                  </div>
                  <div className="rounded-3xl bg-white p-4">
                    <h3 className="flex items-center gap-2 font-black"><Link2 className="h-5 w-5" /> Your partner link</h3>
                    <p className="mt-2 break-all rounded-2xl bg-[#F3F3F1] p-3 font-bold">izzytag.shop/join/partner-demo</p>
                    <button type="button" onClick={() => flash("Partner link copied. Earnings start after approval, paid Pro and a live page.")} className={`${inkBtn} mt-3 w-full`}><Copy className="h-5 w-5" /> Copy link</button>
                  </div>
                  <div className="rounded-3xl bg-white p-4"><h3 className="flex items-center gap-2 font-black"><Users className="h-5 w-5" /> How earnings work</h3><p className="mt-2 text-sm leading-relaxed text-[#1E2330]/65">₹50/month per active paying customer for two years, then ₹25/month. If a customer stops paying, commission for that customer stops.</p></div>
                </div>
              )}
            </div>
            <BottomNav active={section === "manage" ? (isShop ? "Products" : "Menu items") : section === "qr" ? "QR" : section === "home" ? "Home" : "More"} labels={["Home", isShop ? "Products" : "Menu items", "QR", "More"]} />
          </div>
        </Phone>
      </div>
    </DesignShell>
  );
}
