import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Building2, Camera, Check, Copy, Eye, ImagePlus, Link2, MapPin, Plus, QrCode, Sparkles, Store, Trash2, UtensilsCrossed } from "lucide-react";
import { DISHES, PRODUCTS, money } from "./data";
import { BottomNav, Card, DesignShell, Phone, chip, inkBtn, softBtn } from "./ui";

type Kind = "menu" | "shop";
type Scale = "single" | "multiple";

const input = "min-h-[52px] w-full rounded-2xl border border-black/10 bg-white px-4 text-base font-semibold outline-none placeholder:font-normal placeholder:text-[#1E2330]/35 focus:border-[#1E2330]";
const label = "text-sm font-black";

export function OnboardingDesign() {
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<Kind | null>(null);
  const [scale, setScale] = useState<Scale | null>(null);
  const [name, setName] = useState("Curry House Co.");
  const [city, setCity] = useState("Mumbai");
  const [outlets, setOutlets] = useState(["Bandra West", "Andheri West"]);
  const [newOutlet, setNewOutlet] = useState("");
  const [method, setMethod] = useState<"ai" | "manual">("ai");
  const [aiState, setAiState] = useState<"idle" | "working" | "done">("idle");
  const [selected, setSelected] = useState<string[]>(DISHES.slice(0, 8).map(d => d.id));
  const [whatsapp, setWhatsapp] = useState("+91 98765 43210");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const total = kind === "menu" && scale === "multiple" ? 8 : 6;
  const items = kind === "shop" ? PRODUCTS : DISHES;
  const chosen = items.filter(i => selected.includes(i.id));
  const handle = useMemo(() => name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24) || "yourbusiness", [name]);

  function chooseKind(k: Kind) { setKind(k); setScale(k === "shop" ? "single" : null); setSelected((k === "shop" ? PRODUCTS : DISHES).slice(0, k === "shop" ? 4 : 8).map(i => i.id)); setError(""); }
  function next() {
    if (step === 1 && !kind) return setError("Choose Menu or Shop to continue.");
    if (step === 2 && kind === "menu" && !scale) return setError("Choose Single Restaurant or Multiple Restaurants.");
    if (step === 3 && !name.trim()) return setError(kind === "shop" ? "Enter your shop name." : scale === "multiple" ? "Enter your main brand name." : "Enter your restaurant name.");
    if (step === 4 && scale === "multiple" && outlets.length === 0) return setError("Add at least one outlet.");
    if (step === 5 && chosen.length === 0) return setError(kind === "shop" ? "Add at least one product." : "Add at least one dish.");
    setError(""); setStep(s => Math.min(s + 1, 7));
  }
  function back() { setError(""); setStep(s => Math.max(0, s - 1)); }
  function runAi() {
    setAiState("working");
    window.setTimeout(() => setAiState("done"), 900);
  }

  const titles = [
    "Create your free account",
    "What are you creating?",
    kind === "shop" ? "Your shop, in one link" : "One restaurant or many?",
    kind === "shop" ? "Name your shop" : scale === "multiple" ? "Name your brand" : "Name your restaurant",
    scale === "multiple" ? "Add your outlets" : kind === "shop" ? "Where should orders go?" : "Your menu link",
    kind === "shop" ? "Add your products" : scale === "multiple" ? "Build the master menu once" : "Add your dishes",
    "Preview before publishing",
    "You are live",
  ];

  return (
    <DesignShell eyebrow="Onboarding · Interactive design" title="One sign-up. Three clear endings." sub="Menu or Shop first. Single or Multiple second. Every screen asks one question, shows the price honestly, and lets the owner preview before publishing. Tap through the phone — this is a working design demo, not a screenshot.">
      <div className="mt-12 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_430px]">
        <div className="space-y-5">
          <Card>
            <h2 className="text-2xl font-black">The rule behind every screen</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                ["One question per screen", "No long form. The owner always knows the next tap."],
                ["Nothing pre-selected", "Menu/Shop and Single/Multiple require an explicit choice."],
                ["Price before effort", "Free up to 5 items. Pro ₹99/month. Franchise ₹99 per outlet, one combined bill."],
                ["Preview before publishing", "The owner sees the customer page before anything goes live."],
                ["Errors clear on edit", "Fix the field and the warning disappears immediately."],
                ["Resume where left", "Leave halfway and return to the same step with answers intact."],
              ].map(([t,d]) => <div key={t} className="rounded-3xl bg-[#F3F3F1] p-4"><h3 className="font-black">{t}</h3><p className="mt-1 text-sm leading-relaxed text-[#1E2330]/65">{d}</p></div>)}
            </div>
          </Card>
          <Card>
            <h2 className="text-2xl font-black">What changes by path</h2>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead><tr className="border-b border-black/10 text-[#1E2330]/55"><th className="py-3 pr-4">Path</th><th className="py-3 pr-4">Owner adds</th><th className="py-3 pr-4">Customer does</th><th className="py-3">Order ends</th></tr></thead>
                <tbody className="[&_td]:border-b [&_td]:border-black/[.06] [&_td]:py-3.5 [&_td]:pr-4 [&_td]:align-top">
                  <tr><td className="font-black">Shop</td><td>Products, prices, WhatsApp number</td><td>Adds to cart</td><td>WhatsApp message to seller</td></tr>
                  <tr><td className="font-black">Single restaurant</td><td>Dishes, categories, options</td><td>Saves an order</td><td>Shown at the counter</td></tr>
                  <tr><td className="font-black">Multiple restaurants</td><td>Brand, outlets, one master menu</td><td>Picks an outlet, saves an order</td><td>Shown at that outlet</td></tr>
                </tbody>
              </table>
            </div>
          </Card>
          <Card className="bg-[#1E2330] text-white">
            <p className="text-sm font-black uppercase tracking-[.16em] text-[#D2E823]">Design decision</p>
            <h2 className="mt-2 text-2xl font-black">The owner never re-enters a dish.</h2>
            <p className="mt-3 leading-relaxed text-white/70">A dish is created once in the master menu with photo, description, category, price and options. Each outlet only links it, removes it, or moves it up and down. That single rule removes the repeated work franchise owners hate.</p>
          </Card>
        </div>

        <Phone label={`Step ${Math.min(step + 1, total)} of ${total} · ${titles[step]}`}>
          <div className="flex min-h-[680px] flex-col bg-[#F3F3F1]">
            <div className="bg-white px-5 pb-4 pt-2">
              <div className="flex items-center justify-between">
                <button type="button" onClick={back} disabled={step === 0} className="flex h-11 w-11 items-center justify-center rounded-full border border-black/10 disabled:opacity-30" aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
                <span className="text-sm font-black">Step {Math.min(step + 1, total)} of {total}</span>
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1E2330] font-black text-[#D2E823]">i</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/[.07]"><div className="h-full rounded-full bg-[#1E2330] transition-all" style={{ width: `${((Math.min(step + 1, total)) / total) * 100}%` }} /></div>
              <h2 className="mt-5 text-[1.7rem] font-black leading-tight">{titles[step]}</h2>
            </div>

            <div className="flex-1 px-5 py-5">
              {step === 0 && (
                <div className="space-y-4">
                  <p className="leading-relaxed text-[#1E2330]/65">Free to start. No card needed. Your page can be live in about two minutes.</p>
                  <label className="block"><span className={label}>Email</span><input className={`${input} mt-2`} defaultValue="owner@curryhouse.example" autoComplete="email" /></label>
                  <label className="block"><span className={label}>Password</span><input className={`${input} mt-2`} type="password" defaultValue="demo-password" autoComplete="new-password" /></label>
                  <button type="button" className={`${softBtn} w-full`}>Continue with Google</button>
                  <p className="text-center text-sm text-[#1E2330]/55">Already have an account? <span className="font-black underline">Log in</span></p>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-3">
                  {([
                    ["menu", UtensilsCrossed, "Menu", "For restaurants that want a visual online menu.", "Dishes · QR code · Saved order"],
                    ["shop", Store, "Shop", "For sellers who want product catalogues.", "Products · Cart · WhatsApp orders"],
                  ] as const).map(([value, Icon, title, body, meta]) => (
                    <button key={value} type="button" onClick={() => chooseKind(value)} aria-pressed={kind === value}
                      className={`w-full rounded-[1.6rem] border-2 bg-white p-5 text-left transition ${kind === value ? "border-[#1E2330]" : "border-transparent"}`}>
                      <span className="flex items-start justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3C8]"><Icon className="h-6 w-6" /></span>{kind === value && <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1E2330] text-[#D2E823]"><Check className="h-5 w-5" /></span>}</span>
                      <span className="mt-4 block text-2xl font-black">{title}</span>
                      <span className="mt-1 block leading-relaxed text-[#1E2330]/65">{body}</span>
                      <span className="mt-3 block text-sm font-black">{meta}</span>
                    </button>
                  ))}
                  <p className="rounded-3xl bg-white p-4 text-sm leading-relaxed text-[#1E2330]/65">Choose carefully: Menu and Shop use different customer flows. You can create another account later for the other type.</p>
                </div>
              )}

              {step === 2 && kind === "menu" && (
                <div className="space-y-3">
                  {([
                    ["single", UtensilsCrossed, "Single Restaurant", "One restaurant, one menu, one QR code.", "Free up to 5 dishes · Pro ₹99/month"],
                    ["multiple", Building2, "Multiple Restaurants", "One brand, many outlets, one master menu.", "₹99/month per outlet · One combined bill"],
                  ] as const).map(([value, Icon, title, body, meta]) => (
                    <button key={value} type="button" onClick={() => { setScale(value); setError(""); }} aria-pressed={scale === value}
                      className={`w-full rounded-[1.6rem] border-2 bg-white p-5 text-left transition ${scale === value ? "border-[#1E2330]" : "border-transparent"}`}>
                      <span className="flex items-start justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3C8]"><Icon className="h-6 w-6" /></span>{scale === value && <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1E2330] text-[#D2E823]"><Check className="h-5 w-5" /></span>}</span>
                      <span className="mt-4 block text-2xl font-black">{title}</span>
                      <span className="mt-1 block leading-relaxed text-[#1E2330]/65">{body}</span>
                      <span className="mt-3 block text-sm font-black">{meta}</span>
                    </button>
                  ))}
                </div>
              )}
              {step === 2 && kind === "shop" && (
                <div className="space-y-4">
                  <img src="/examples/chocolate-cake.webp" alt="Chocolate cake product" className="aspect-[4/3] w-full rounded-[1.6rem] object-cover" />
                  <p className="text-lg leading-relaxed text-[#1E2330]/70">Your customers browse products, add them to one cart, and send one clear WhatsApp order. No commission. You keep the customer relationship.</p>
                  {["One cart, one WhatsApp message", "Prices and total shown before sending", "Delivery and payment agreed directly with you"].map(x => <p key={x} className="flex gap-3 font-semibold"><Check className="mt-0.5 h-5 w-5 shrink-0" />{x}</p>)}
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <label className="block"><span className={label}>{kind === "shop" ? "Shop name" : scale === "multiple" ? "Main brand name" : "Restaurant name"}</span>
                    <input className={`${input} mt-2`} value={name} onChange={e => { setName(e.target.value); setError(""); }} placeholder={kind === "shop" ? "Cake Factory" : "Curry House Co."} /></label>
                  <label className="block"><span className={label}>City</span><input className={`${input} mt-2`} value={city} onChange={e => setCity(e.target.value)} placeholder="Mumbai" /></label>
                  <div className="rounded-3xl bg-white p-4">
                    <p className="flex items-center gap-2 text-sm font-black"><Link2 className="h-4 w-4" /> Your link</p>
                    <p className="mt-1 break-all text-lg font-black">izzytag.shop/{handle}</p>
                    <p className="mt-1 text-sm text-[#1E2330]/60">Available. You can change it before publishing.</p>
                  </div>
                  {scale === "multiple" && <p className="rounded-3xl bg-[#EEF3C8] p-4 font-semibold leading-relaxed">Each outlet gets its own page and QR code under this brand. Billing is ₹99/month per outlet, combined into one bill.</p>}
                </div>
              )}

              {step === 4 && scale === "multiple" && (
                <div className="space-y-4">
                  <p className="leading-relaxed text-[#1E2330]/65">Start with the first outlet. Add the rest now or anytime from the franchise home page.</p>
                  {outlets.map((o, i) => (
                    <div key={`${o}-${i}`} className="flex items-center gap-3 rounded-3xl bg-white p-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEF3C8]"><MapPin className="h-5 w-5" /></span>
                      <div className="min-w-0 flex-1"><p className="truncate font-black">{name} — {o}</p><p className="truncate text-sm text-[#1E2330]/55">izzytag.shop/{handle}-{o.toLowerCase().replace(/[^a-z0-9]+/g, "-")}</p></div>
                      <button type="button" aria-label={`Remove ${o}`} onClick={() => setOutlets(outlets.filter((_, x) => x !== i))} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-red-50"><Trash2 className="h-5 w-5" /></button>
                    </div>
                  ))}
                  <label className="block"><span className={label}>New outlet area</span>
                    <span className="mt-2 flex gap-2"><input className={input} value={newOutlet} onChange={e => setNewOutlet(e.target.value)} placeholder="Powai" />
                    <button type="button" className={`${inkBtn} shrink-0 px-4`} onClick={() => { if (newOutlet.trim()) { setOutlets([...outlets, newOutlet.trim()]); setNewOutlet(""); setError(""); } }}><Plus className="h-5 w-5" /> Add</button></span></label>
                  <p className="rounded-3xl bg-white p-4 font-semibold">{outlets.length} outlet{outlets.length === 1 ? "" : "s"} · {money(outlets.length * 99)}/month when billing starts. Free while you set up.</p>
                </div>
              )}
              {step === 4 && kind === "shop" && (
                <div className="space-y-4">
                  <label className="block"><span className={label}>WhatsApp number for orders</span><input className={`${input} mt-2`} value={whatsapp} onChange={e => setWhatsapp(e.target.value)} inputMode="tel" /></label>
                  <div className="rounded-3xl bg-white p-4">
                    <p className="text-sm font-black">Customer message preview</p>
                    <p className="mt-3 rounded-2xl rounded-tl-md bg-[#F3F3F1] p-4 leading-relaxed">Hi {name}! I would like to order:<br />• Chocolate cake × 1 — ₹499<br /><strong>Total: ₹499</strong><br />Please confirm delivery and payment.</p>
                  </div>
                  <p className="text-sm leading-relaxed text-[#1E2330]/60">One route only: cart first, then WhatsApp. No competing order buttons.</p>
                </div>
              )}
              {step === 4 && kind === "menu" && scale === "single" && (
                <div className="space-y-4">
                  <div className="rounded-[1.6rem] bg-white p-5 text-center">
                    <QrCode className="mx-auto h-28 w-28" strokeWidth={1.2} />
                    <p className="mt-3 break-all text-lg font-black">izzytag.shop/{handle}</p>
                    <p className="mt-1 text-sm text-[#1E2330]/60">Print this QR code for every table.</p>
                  </div>
                  <p className="rounded-3xl bg-[#EEF3C8] p-4 font-semibold leading-relaxed">Customers scan, browse dishes with prices, save their order, and show it at the counter. No app and no WhatsApp needed.</p>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 rounded-full bg-white p-1">
                    {(["ai", "manual"] as const).map(m => <button key={m} type="button" onClick={() => setMethod(m)} className={`min-h-11 rounded-full text-sm font-black ${method === m ? "bg-[#1E2330] text-[#D2E823]" : "text-[#1E2330]/60"}`}>{m === "ai" ? "Upload with AI" : "Add one by one"}</button>)}
                  </div>
                  {method === "ai" ? (
                    <div className="rounded-[1.6rem] border-2 border-dashed border-[#1E2330]/20 bg-white p-5 text-center">
                      <ImagePlus className="mx-auto h-10 w-10" />
                      <p className="mt-3 font-black">Upload up to 20 photos</p>
                      <p className="mt-1 text-sm leading-relaxed text-[#1E2330]/60">AI groups photos into {kind === "shop" ? "products" : "dishes"}, drafts names, categories and descriptions. You add prices and approve.</p>
                      <button type="button" onClick={runAi} disabled={aiState === "working"} className={`${inkBtn} mt-4 w-full`}><Sparkles className="h-5 w-5" />{aiState === "working" ? "Creating draft…" : aiState === "done" ? "Draft ready — review below" : "Try with sample photos"}</button>
                    </div>
                  ) : (
                    <button type="button" className="flex min-h-[104px] w-full items-center justify-center gap-3 rounded-[1.6rem] border-2 border-dashed border-[#1E2330]/20 bg-white font-black"><Camera className="h-6 w-6" /> Add {kind === "shop" ? "product" : "dish"} with photo</button>
                  )}
                  <div className="space-y-2">
                    {items.slice(0, 6).map(item => {
                      const on = selected.includes(item.id);
                      return (
                        <button key={item.id} type="button" aria-pressed={on} onClick={() => setSelected(on ? selected.filter(x => x !== item.id) : [...selected, item.id])}
                          className={`flex w-full items-center gap-3 rounded-3xl border-2 bg-white p-3 text-left ${on ? "border-[#1E2330]" : "border-transparent opacity-60"}`}>
                          <img src={item.image} alt="" className="h-14 w-14 rounded-2xl object-cover" />
                          <span className="min-w-0 flex-1"><span className="block truncate font-black">{item.name}</span><span className="block text-sm text-[#1E2330]/55">{item.category} · {money(item.price)}</span></span>
                          <span className={`flex h-9 w-9 items-center justify-center rounded-full ${on ? "bg-[#1E2330] text-[#D2E823]" : "bg-black/[.06]"}`}>{on ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-sm font-semibold text-[#1E2330]/60">{chosen.length} selected. Free includes 5; Pro is unlimited. Drafts stay editable after publishing.</p>
                </div>
              )}

              {step === 6 && (
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-[1.6rem] bg-white">
                    <img src={chosen[0]?.image ?? "/examples/spice-paneer-tikka.webp"} alt="" className="aspect-[16/9] w-full object-cover" />
                    <div className="p-5">
                      <p className="text-sm font-black uppercase tracking-wide text-[#1E2330]/50">{kind === "shop" ? "Shop preview" : scale === "multiple" ? "Franchise preview" : "Menu preview"}</p>
                      <h3 className="mt-1 text-2xl font-black">{name}</h3>
                      <p className="mt-1 text-sm text-[#1E2330]/60">{city} · izzytag.shop/{handle}</p>
                      <div className="mt-4 space-y-3">
                        {chosen.slice(0, 4).map(item => (
                          <div key={item.id} className="flex items-center gap-3"><img src={item.image} alt="" className="h-12 w-12 rounded-xl object-cover" /><div className="min-w-0 flex-1"><p className="truncate font-black">{item.name}</p><p className="text-sm text-[#1E2330]/55">{item.category}</p></div><strong>{money(item.price)}</strong></div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <p className="flex gap-3 rounded-3xl bg-[#EEF3C8] p-4 font-semibold leading-relaxed"><Eye className="mt-0.5 h-5 w-5 shrink-0" />This is exactly what customers will see. Nothing is public until you tap Publish.</p>
                  {scale === "multiple" && <p className="rounded-3xl bg-white p-4 font-semibold leading-relaxed">Every outlet starts with the full master menu. Remove dishes per outlet after publishing — details are never re-entered.</p>}
                </div>
              )}

              {step === 7 && (
                <div className="space-y-4 text-center">
                  <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#D2E823]"><Check className="h-10 w-10" /></span>
                  <h3 className="text-2xl font-black">{name} is live</h3>
                  <p className="leading-relaxed text-[#1E2330]/65">Share the link, print the QR code, and manage everything from one dashboard.</p>
                  <div className="rounded-[1.6rem] bg-white p-5">
                    <QrCode className="mx-auto h-32 w-32" strokeWidth={1.1} />
                    <p className="mt-3 break-all font-black">izzytag.shop/{handle}</p>
                    <button type="button" onClick={() => setCopied(true)} className={`${softBtn} mt-4 w-full`}><Copy className="h-5 w-5" />{copied ? "Link copied" : "Copy link"}</button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[["Items", String(chosen.length)], ["Outlets", scale === "multiple" ? String(outlets.length) : "1"], ["Plan", "Free"]].map(([a,b]) => <div key={a} className="rounded-3xl bg-white p-3"><p className="text-xl font-black">{b}</p><p className="text-xs font-bold text-[#1E2330]/55">{a}</p></div>)}
                  </div>
                </div>
              )}

              {error && <p role="alert" className="mt-4 rounded-2xl bg-red-50 p-4 font-bold text-red-800">{error}</p>}
            </div>

            <div className="sticky bottom-0 border-t border-black/10 bg-white px-5 py-4">
              {step < 7 ? (
                <button type="button" onClick={next} className={`${inkBtn} w-full`}>
                  {step === 0 ? "Create free account" : step === 6 ? "Publish" : "Continue"} <ArrowRight className="h-5 w-5" />
                </button>
              ) : (
                <button type="button" onClick={() => { setStep(0); setKind(null); setScale(null); setAiState("idle"); setCopied(false); }} className={`${inkBtn} w-full`}>Try another path</button>
              )}
              <p className="mt-2 text-center text-xs font-semibold text-[#1E2330]/50">Design demo — no account is created.</p>
            </div>
            {step === 7 && <BottomNav active="Home" labels={["Home", kind === "shop" ? "Products" : "Menu items", "QR", "More"]} />}
          </div>
        </Phone>
      </div>
    </DesignShell>
  );
}
