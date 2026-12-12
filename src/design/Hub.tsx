import { Link } from "@tanstack/react-router";
import { ArrowRight, Building2, Check, LayoutDashboard, MousePointerClick, Store, UtensilsCrossed } from "lucide-react";
import { Card, DesignShell, StateDemo } from "./ui";

const TOUR = [
  { to:"/design/onboarding", icon:MousePointerClick, title:"1 · Onboarding", body:"Sign up, choose Menu or Shop, then Single or Multiple. Add outlets, build the menu, preview, publish.", time:"3 minutes" },
  { to:"/design/dashboard", icon:LayoutDashboard, title:"2 · Dashboards", body:"Shop, single and franchise homes. Manage items, link outlet dishes, customise colours, QR, analytics, plan and partner earnings.", time:"3 minutes" },
  { to:"/design/customer", icon:Store, title:"3 · Customer pages", body:"Shop cart to WhatsApp, single-restaurant saved order, franchise outlet picker and menu.", time:"2 minutes" },
] as const;

export function DesignHub() {
  return (
    <DesignShell eyebrow="Full-product design preview" title="How Izzy should really look and work." sub="A complete product design with realistic demo data: homepage direction, onboarding, three dashboards, management, appearance, QR, analytics, billing, partners and customer pages. No sign-up is needed to judge it.">
      <section className="mt-12 overflow-hidden rounded-[2rem] bg-[#D2E823] p-6 text-[#1E2330] sm:p-10">
        <p className="text-sm font-black uppercase tracking-[.16em]">The product in one sentence</p>
        <h2 className="mt-3 max-w-4xl text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl">Your menu or shop, ready in 2 minutes. One link. No commission.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            [UtensilsCrossed, "Single restaurant", "Dishes with photos and prices. Customers save their order and show it at the counter."],
            [Building2, "Multiple restaurants", "One master menu. Every outlet links its dishes and keeps its own page and QR."],
            [Store, "Shop", "Products with prices. One cart sends one clear WhatsApp order."],
          ].map(([Icon, title, body]) => {
            const I = Icon as typeof Store;
            return <article key={title as string} className="rounded-[1.6rem] bg-white p-5"><I className="h-7 w-7" /><h3 className="mt-4 text-xl font-black">{title as string}</h3><p className="mt-2 leading-relaxed text-[#1E2330]/65">{body as string}</p></article>;
          })}
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        {TOUR.map(item => (
          <Link key={item.to} to={item.to} className="group rounded-[1.75rem] border border-black/[.07] bg-white p-6 shadow-[0_16px_40px_-28px_rgba(30,35,48,.45)] transition hover:-translate-y-1">
            <item.icon className="h-8 w-8" />
            <h2 className="mt-5 text-2xl font-black">{item.title}</h2>
            <p className="mt-2 leading-relaxed text-[#1E2330]/65">{item.body}</p>
            <span className="mt-6 flex items-center justify-between font-black"><span>{item.time}</span><span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1E2330] text-[#D2E823] transition group-hover:translate-x-1"><ArrowRight className="h-5 w-5" /></span></span>
          </Link>
        ))}
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-2xl font-black">What is different from today</h2>
          <ul className="mt-5 space-y-3">
            {[
              "Franchise is a visible third path on the homepage and pricing page, not a hidden concept page.",
              "Shop sellers get shop language from the first screen — products, not dishes.",
              "One ordering route per type. No competing buttons.",
              "Options have sensible defaults, so adding a dish never errors after the tap.",
              "Franchise home starts with brand profile and Create a new outlet at the top.",
              "Master menu is the single upload place; outlets only link dishes.",
              "Preview before publishing is an explicit step for menu, shop and appearance.",
              "Free price uses the visitor's currency consistently — ₹0 in India, $0 elsewhere.",
            ].map(x => <li key={x} className="flex gap-3 font-semibold leading-relaxed"><Check className="mt-1 h-5 w-5 shrink-0" />{x}</li>)}
          </ul>
        </Card>
        <Card className="bg-[#1E2330] text-white">
          <p className="text-sm font-black uppercase tracking-[.16em] text-[#D2E823]">Design standard</p>
          <h2 className="mt-2 text-2xl font-black">Phone-first means thumb-first.</h2>
          <div className="mt-5 space-y-4 text-white/75">
            <p><strong className="text-white">44px minimum tap targets.</strong> Primary actions are 52px pills, sticky where the thumb already is.</p>
            <p><strong className="text-white">One job per screen.</strong> The owner or customer always knows the next tap.</p>
            <p><strong className="text-white">Honest money.</strong> Free, ₹99 Pro and ₹99 per outlet are shown before effort is spent.</p>
            <p><strong className="text-white">Complete states.</strong> Empty, loading, error and success are designed with the same care as the happy path.</p>
          </div>
        </Card>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-3xl font-black">States every surface must handle</h2>
        <StateDemo />
      </section>

      <section className="mt-6 rounded-[2rem] bg-[#2665D6] p-6 text-white sm:p-10">
        <h2 className="max-w-3xl text-3xl font-black leading-tight sm:text-4xl">Start with onboarding. Judge the product as a new owner.</h2>
        <p className="mt-3 max-w-2xl leading-relaxed text-white/80">Choose Menu, then Multiple Restaurants. Add outlets, build the master menu, preview and publish. Then open the franchise dashboard and customer page.</p>
        <Link to="/design/onboarding" className="mt-7 inline-flex min-h-[56px] items-center gap-2 rounded-full bg-[#D2E823] px-7 font-black text-[#1E2330]">Start the tour <ArrowRight className="h-5 w-5" /></Link>
      </section>
    </DesignShell>
  );
}
