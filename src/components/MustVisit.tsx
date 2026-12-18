import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin } from "lucide-react";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { MUST_VISIT_CITIES, type MustVisitCity } from "@/lib/must-visit";

export function ClaimCta({ city }: { city?: string }) {
  return (
    <section className="mx-auto mt-12 w-full max-w-5xl px-4 sm:px-6">
      <div className="rounded-[24px] bg-[#2665D6] px-6 py-10 text-center text-white sm:px-10">
        <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
          Run a restaurant{city ? ` in ${city}` : " in India"}? Claim your listing.
        </h2>
        <p className="mx-auto mt-3 max-w-xl leading-relaxed text-white/85">
          Put your menu, photos and QR code online in 2 minutes with Izzy. Free to start,
          Pro is ₹99/month per outlet in India. Customers scan, see every dish, and save
          their order — no app needed.
        </p>
        <Link
          to="/auth"
          className="mt-7 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[#D2E823] px-7 font-bold text-[#1E2330]"
        >
          Claim your listing <ArrowRight className="h-5 w-5" />
        </Link>
        <p className="mt-4 text-sm text-white/75">
          Photo se menu: upload your printed menu card and Izzy drafts it for you.
        </p>
      </div>
    </section>
  );
}

export function MustVisitShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F3F3F1] text-[#1E2330]">
      <SiteHeader />
      <main className="pb-16">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function CityChips({ active }: { active?: string }) {
  return (
    <nav aria-label="Cities" className="mt-8 flex flex-wrap gap-2">
      <Link
        to="/must-visit-restaurants-2027"
        className={`min-h-[44px] rounded-full px-4 py-2.5 font-semibold ${!active ? "bg-[#1E2330] text-white" : "bg-white"}`}
      >
        All India
      </Link>
      {MUST_VISIT_CITIES.map((c) => (
        <Link
          key={c.slug}
          to="/must-visit-restaurants-2027/$city"
          params={{ city: c.slug }}
          className={`min-h-[44px] rounded-full px-4 py-2.5 font-semibold ${active === c.slug ? "bg-[#1E2330] text-white" : "bg-white"}`}
        >
          {c.name}
        </Link>
      ))}
    </nav>
  );
}

export function CityPlaces({ city }: { city: MustVisitCity }) {
  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-2">
      {city.places.map((p) => (
        <article key={p.name} className="rounded-[24px] bg-white p-6 shadow-sm">
          <h3 className="text-xl font-black tracking-tight">{p.name}</h3>
          <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-[#2665D6]">
            <MapPin className="h-4 w-4" /> {p.area}, {city.name}
          </p>
          <p className="mt-2 text-sm font-bold uppercase tracking-wide text-neutral-500">{p.cuisine}</p>
          <p className="mt-3 leading-relaxed text-neutral-600">{p.why}</p>
        </article>
      ))}
    </div>
  );
}
