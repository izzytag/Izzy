import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CityChips, CityPlaces, ClaimCta, MustVisitShell } from "@/components/MustVisit";
import { mustVisitCity } from "@/lib/must-visit";
import { breadcrumbJsonLd, itemListJsonLd, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/must-visit-restaurants-2027/$city")({
  loader: ({ params }) => {
    const city = mustVisitCity(params.city);
    if (!city) throw notFound();
    return { city };
  },
  head: ({ loaderData }) => {
    const city = loaderData?.city;
    if (!city) return {};
    const path = `/must-visit-restaurants-2027/${city.slug}`;
    return {
      ...seoHead({
        title: `Must Visit Restaurants in ${city.name} 2027 | izzy`,
        description: `Must-visit restaurants and cafés in ${city.name} for 2027: ${city.places
          .slice(0, 3)
          .map((p) => p.name)
          .join(", ")} and more, with area and cuisine for each.`,
        path,
      }),
      scripts: [
        {
          type: "application/ld+json",
          children: breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Must Visit Restaurants in India 2027", path: "/must-visit-restaurants-2027" },
            { name: city.name, path },
          ]),
        },
        {
          type: "application/ld+json",
          children: itemListJsonLd(city.places.map((p) => ({ name: p.name, path }))),
        },
      ],
    };
  },
  component: MustVisitCityPage,
});

function MustVisitCityPage() {
  const { city } = Route.useLoaderData();
  return (
    <MustVisitShell>
      <section className="bg-[#D2E823]">
        <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="font-bold uppercase tracking-wide">
            <Link to="/must-visit-restaurants-2027" className="underline underline-offset-4">
              Must visit India 2027
            </Link>{" "}
            · {city.name}
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl font-black leading-tight tracking-tight sm:text-6xl">
            Must visit restaurants in {city.name}, 2027.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed sm:text-xl">{city.intro}</p>
          <CityChips active={city.slug} />
        </div>
      </section>
      <section className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <CityPlaces city={city} />
        <p className="mt-8 text-sm leading-relaxed text-neutral-500">
          An editorial shortlist of well-known places in {city.name}, in no ranked order.
          Menus, hours and availability change — check with the restaurant before you go.
          Own one of these places, or a {city.name} restaurant we should know? Claim your
          listing below and put your live menu online.
        </p>
      </section>
      <ClaimCta city={city.name} />
    </MustVisitShell>
  );
}
