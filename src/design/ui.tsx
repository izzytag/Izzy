import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ArrowRight, CheckCircle2, CircleAlert, Home, LayoutGrid, LoaderCircle, PackageOpen, QrCode, SlidersHorizontal } from "lucide-react";
import { Logo } from "@/components/Logo";

export const inkBtn = "inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[#1E2330] px-6 text-base font-bold text-[#D2E823] transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40";
export const softBtn = "inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-[#1E2330]/15 bg-white px-6 text-base font-bold text-[#1E2330] transition active:scale-[.98] disabled:opacity-40";
export const chip = "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold transition active:scale-[.98]";

export function DesignShell({ eyebrow, title, sub, children }: { eyebrow:string; title:string; sub:string; children:ReactNode }) {
  const links = [
    ["/design", "Tour"], ["/design/onboarding", "Onboarding"], ["/design/dashboard", "Dashboards"], ["/design/customer", "Customer pages"],
  ] as const;
  return (
    <div className="min-h-screen bg-[#F3F3F1] text-[#1E2330]">
      <header className="sticky top-3 z-40 px-3 sm:px-4">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-wrap items-center justify-between gap-2 rounded-[2rem] border border-black/10 bg-white px-4 py-2 shadow-sm sm:px-6">
          <Logo />
          <nav className="order-3 flex w-full gap-1 overflow-x-auto pb-1 md:order-none md:w-auto md:pb-0" aria-label="Design preview">
            {links.map(([to,label]) => (
              <Link key={to} to={to} className="flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-sm font-bold text-[#1E2330]/65 hover:bg-[#EEF3C8] hover:text-[#1E2330]" activeProps={{ className:"flex min-h-11 shrink-0 items-center rounded-full bg-[#1E2330] px-3.5 text-sm font-bold text-[#D2E823]" }}>
                {label}
              </Link>
            ))}
          </nav>
          <span className="rounded-full bg-[#D2E823] px-3 py-1.5 text-xs font-black uppercase tracking-wide">Design preview</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14 lg:px-8">
        <p className="text-sm font-black uppercase tracking-[.16em] text-[#1E2330]/55">{eyebrow}</p>
        <h1 className="mt-3 max-w-4xl text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl">{title}</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[#1E2330]/70">{sub}</p>
        <p className="mt-5 inline-flex rounded-full border border-[#1E2330]/10 bg-white px-4 py-2 text-sm font-semibold text-[#1E2330]/70">Demo data only. Nothing here creates an account, saves to a database, or takes a payment.</p>
        {children}
      </main>
      <footer className="border-t border-black/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6 lg:px-8">
          <Logo />
          <p className="text-sm font-semibold text-[#1E2330]/60">Full-product design preview · Phone-first · One link for every business</p>
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 font-bold underline underline-offset-4">Homepage <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </footer>
    </div>
  );
}

export function Card({ children, className="" }: { children:ReactNode; className?:string }) {
  return <section className={`rounded-[1.75rem] border border-black/[.07] bg-white p-5 shadow-[0_16px_40px_-28px_rgba(30,35,48,.45)] sm:p-7 ${className}`}>{children}</section>;
}

export function Phone({ children, label }: { children:ReactNode; label:string }) {
  return (
    <figure className="mx-auto w-full max-w-[390px]">
      <div className="overflow-hidden rounded-[2.6rem] border-[10px] border-[#1E2330] bg-[#F3F3F1] shadow-[0_30px_70px_-35px_rgba(30,35,48,.65)]">
        <div className="flex items-center justify-between bg-white px-5 pb-2 pt-3 text-xs font-bold"><span>9:41</span><span className="h-5 w-24 rounded-full bg-[#1E2330]" /><span>5G ▰</span></div>
        <div className="max-h-[720px] overflow-y-auto">{children}</div>
      </div>
      <figcaption className="mt-3 text-center text-sm font-bold text-[#1E2330]/60">{label}</figcaption>
    </figure>
  );
}

export function BottomNav({ active, labels }: { active:string; labels:[string,string,string,string] }) {
  const icons = [Home, LayoutGrid, QrCode, SlidersHorizontal];
  return (
    <nav className="sticky bottom-0 grid grid-cols-4 border-t border-black/10 bg-white px-2 pb-3 pt-2" aria-label="Dashboard">
      {labels.map((label,i) => { const Icon=icons[i] as typeof Home; const on=label===active; return (
        <span key={label} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-bold ${on?"bg-[#EEF3C8] text-[#1E2330]":"text-[#1E2330]/50"}`}>
          <Icon className="h-5 w-5" />{label}
        </span>); })}
    </nav>
  );
}

export function StateDemo() {
  const states = [
    { icon:PackageOpen, title:"Empty", body:"No dishes yet. Add your first dish or upload photos and let AI draft the menu.", action:"Add first dish" },
    { icon:LoaderCircle, title:"Loading", body:"Building your menu from 12 photos. Names, categories and descriptions are being drafted.", action:"Please wait" },
    { icon:CircleAlert, title:"Needs attention", body:"Two dishes have no price. Add prices before publishing, or publish them without prices.", action:"Review dishes" },
    { icon:CheckCircle2, title:"Published", body:"Your menu is live. Print the QR code or share your link.", action:"Share link" },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {states.map(s => (
        <Card key={s.title} className="flex flex-col">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3C8]"><s.icon className={`h-6 w-6 ${s.title==="Loading"?"animate-spin":""}`} /></span>
          <h3 className="mt-4 text-xl font-black">{s.title}</h3>
          <p className="mt-2 flex-1 leading-relaxed text-[#1E2330]/65">{s.body}</p>
          <button type="button" className={`${s.title==="Loading"?"cursor-wait opacity-60":""} mt-5 ${softBtn} w-full`} disabled={s.title==="Loading"}>{s.action}</button>
        </Card>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value:T; onChange:(v:T)=>void; options:{value:T;label:string}[]; label:string }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-full border border-black/10 bg-white p-1" role="tablist" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" role="tab" aria-selected={value===o.value} onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 shrink-0 rounded-full px-4 text-sm font-black transition ${value===o.value?"bg-[#1E2330] text-[#D2E823]":"text-[#1E2330]/60 hover:bg-[#F3F3F1]"}`}>{o.label}</button>
      ))}
    </div>
  );
}
