import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { CityChips, ClaimCta, MustVisitShell } from "@/components/MustVisit";
import { MUST_VISIT_CITIES } from "@/lib/must-visit";
import { breadcrumbJsonLd, itemListJsonLd, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/must-visit-restaurants-2027/")({
  head: () => ({
    ...seoHead({
      title: "Must Visit Restaurants in India 2027 — City Lists | izzy",
      description:
        "Must-visit restaurants and cafés across India in 2027: Bhopal, Mumbai, Indore, Delhi, Bengaluru, Pune, Hyderabad, Chennai, Kolkata and Jaipur.",
      path: "/must-visit-restaurants-2027",
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Must Visit Restaurants in India 2027", path: "/must-visit-restaurants-2027" },
        ]),
      },
      {
        type: "application/ld+json",
        children: itemListJsonLd(
          MUST_VISIT_CITIES.map((c) => ({
            name: `Must Visit Restaurants in ${c.name} 2027`,
            path: `/must-visit-restaurants-2027/${c.slug}`,
          })),
        ),
      },
    ],
  }),
  component: MustVisitHub,
});

function MustVisitHub() {
  return (
    <MustVisitShell>
      <section className="bg-[#D2E823]">
        <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="font-bold uppercase tracking-wide">India · 2027</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-black leading-tight tracking-tight sm:text-6xl">
            Must visit restaurants in India, 2027.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed sm:text-xl">
            The places that show a city's quality: old institutions, beloved cafés and
            dining rooms worth planning a trip around. Pick your city.
          </p>
          <CityChips />
        </div>
      </section>
      <section className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {MUST_VISIT_CITIES.map((c) => (
            <Link
              key={c.slug}
              to="/must-visit-restaurants-2027/$city"
              params={{ city: c.slug }}
              className="rounded-[24px] bg-white p-6 shadow-sm"
            >
              <h2 className="text-2xl font-black tracking-tight">{c.name}</h2>
              <p className="mt-2 leading-relaxed text-neutral-600">{c.intro}</p>
              <p className="mt-4 inline-flex items-center gap-1 font-bold text-[#2665D6]">
                {c.places.length} places to visit <ArrowRight className="h-4 w-4" />
              </p>
            </Link>
          ))}
        </div>
        <p className="mt-8 text-sm leading-relaxed text-neutral-500">
          An editorial shortlist of well-known places, in no ranked order. Menus, hours
          and availability change — check with the restaurant before you go.
        </p>
      </section>
      <ClaimCta />
    </MustVisitShell>
  );
}
