import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  MapPin,
  Megaphone,
  Plus,
  QrCode,
  Receipt,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { DemoBanner } from "@/routes/demo";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { seoHead } from "@/lib/seo";
import {
  FRANCHISE_CITY,
  FRANCHISE_EST,
  FRANCHISE_MASTER_MENU,
  FRANCHISE_NAME,
  FRANCHISE_OUTLETS,
  FRANCHISE_PRICE_OVERRIDE,
  franchiseMonthlyBill,
} from "@/lib/demo-franchise";

export const Route = createFileRoute("/demo/franchise")({
  head: () => ({
    ...seoHead({
      title: "Sagar Gaire franchise — example head-office view — izzy",
      description:
        "Example: how a 5-outlet Bhopal franchise would run on Izzy — one master menu, per-outlet QR codes, one combined bill of ₹495/month.",
      path: "/demo/franchise",
      // An example franchise is not a real customer — keep it out of search results.
      robots: "noindex",
    }),
  }),
  component: FranchiseDemoPage,
});

const OUTLET_COUNT = FRANCHISE_OUTLETS.length;
const MONTHLY_BILL = franchiseMonthlyBill(OUTLET_COUNT);

const HOW_IT_WORKS = [
  {
    title: "Owner signs up once",
    body: "The franchise owner creates one Izzy account and adds each outlet as its own menu page — one account per outlet at ₹99/month Pro.",
  },
  {
    title: "One master menu",
    body: "Dishes, photos and prices are set once at head office. Every outlet shows the same menu, and prices can differ per outlet where needed.",
  },
  {
    title: "Each outlet runs its own counter",
    body: "Each outlet manager runs their own menu, Table QR and saved orders. Customers scan, save their order and show it at the counter.",
  },
  {
    title: "One bill",
    body: "Instead of five separate payments, the owner gets one combined bill — 5 outlets × ₹99 = ₹495/month. Combined billing is a future build; today each outlet bills separately.",
  },
] as const;

export function FranchiseDemoPage() {
  return (
    <div className="min-h-screen bg-background">
      <DemoBanner menu />
      <main className="mx-auto w-full max-w-5xl px-4 pb-16 sm:px-5">
        {/* Example disclaimer — this is a concept preview, not a real customer. */}
        <p className="mt-6 rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">Example franchise.</strong>{" "}
          {FRANCHISE_NAME} is not an Izzy customer. This page shows how a franchise would
          work on Izzy. Outlet dish counts and the price example below are illustrative.
        </p>

        {/* Hero */}
        <header className="mt-8 text-center">
          <h1 className="font-display text-4xl font-black leading-[1.0] tracking-[-0.04em] sm:text-6xl">
            One menu. Five outlets.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            {FRANCHISE_NAME} — a veg fast-food chain in {FRANCHISE_CITY}, serving since{" "}
            {FRANCHISE_EST}. Self-service counter, about ₹400 for two. Here is what its
            head office would see on Izzy.
          </p>
        </header>

        {/* Combined bill — concept of the future single bill */}
        <section aria-label="Combined bill" className="mt-10">
          <div className="rounded-3xl bg-primary px-5 py-6 text-primary-foreground sm:px-8">
            <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide">
              <Receipt className="size-4" aria-hidden />
              One combined bill — concept
            </div>
            <p className="mt-3 font-display text-4xl font-black tracking-[-0.04em] sm:text-5xl">
              ₹{MONTHLY_BILL}/month
            </p>
            <p className="mt-2 text-base leading-relaxed opacity-90">
              {OUTLET_COUNT} outlets × ₹99/month Pro. One bill for the whole franchise,
              instead of five separate payments.
            </p>
            <p className="mt-2 text-sm leading-relaxed opacity-75">
              Combined billing is a future build — today each outlet is a separate
              ₹99/month Pro account. This card shows what the bill will look like.
            </p>
          </div>
        </section>

        {/* Head-office controls — concept preview */}
        <section aria-label="Head-office controls" className="mt-10">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
            Head-office controls
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            Concept preview — these buttons show what head office will be able to do.
            They don&apos;t change anything yet.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-4">
              <Megaphone className="size-5" aria-hidden />
              <h3 className="mt-2 font-display font-bold">Publish to all outlets</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Change a dish or price once, and push it to all {OUTLET_COUNT} outlets
                at the same time.
              </p>
              <Button disabled className="mt-3 min-h-[44px] w-full">
                Publish menu change
              </Button>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <Plus className="size-5" aria-hidden />
              <h3 className="mt-2 font-display font-bold">Add an outlet</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                A new outlet gets its own menu page and Table QR in minutes — and adds
                ₹99/month to the bill.
              </p>
              <Button disabled className="mt-3 min-h-[44px] w-full">
                Add outlet
              </Button>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <QrCode className="size-5" aria-hidden />
              <h3 className="mt-2 font-display font-bold">Table QR codes</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Download every outlet&apos;s Table QR at once, ready to print for the
                tables.
              </p>
              <Button disabled className="mt-3 min-h-[44px] w-full">
                Download all QRs
              </Button>
            </div>
          </div>
        </section>

        {/* Outlets */}
        <section aria-label="Outlets" className="mt-12">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
            {OUTLET_COUNT} outlets in {FRANCHISE_CITY}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {FRANCHISE_OUTLETS.map((outlet) => (
              <article
                key={outlet.id}
                className="rounded-2xl border border-border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-bold leading-snug">
                    {outlet.name}
                  </h3>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    Live
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="size-4 shrink-0" aria-hidden />
                  {outlet.area} — {outlet.landmark}
                </p>
                {outlet.flagship && (
                  <p className="mt-1 text-sm font-semibold">Flagship outlet</p>
                )}
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {outlet.dishes} dishes on the menu · Menu mode · Saved orders at the
                  counter
                </p>
                <div className="mt-3 flex gap-2">
                  <Button asChild size="sm" className="min-h-[44px] flex-1">
                    <Link to={outlet.menuPath}>View menu</Link>
                  </Button>
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="min-h-[44px] flex-1"
                  >
                    <Link to={outlet.menuPath}>Table QR</Link>
                  </Button>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Dish counts are example numbers. “View menu” opens the shared demo menu —
            each outlet would have its own menu page.
          </p>
        </section>

        {/* Master menu */}
        <section aria-label="Master menu" className="mt-12">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
            <UtensilsCrossed className="size-6" aria-hidden />
            One master menu
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            Set once at head office, shown at every outlet. Prices can differ per
            outlet where needed.
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {FRANCHISE_MASTER_MENU.map((dish) => (
              <li
                key={dish.id}
                className="flex gap-3 rounded-2xl border border-border bg-card p-3"
              >
                <img
                  src={dish.image}
                  alt={dish.name}
                  loading="lazy"
                  decoding="async"
                  className="aspect-square size-20 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <p className="font-display font-bold leading-snug">{dish.name}</p>
                  <p className="text-sm font-semibold">{dish.price}</p>
                  <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                    {dish.description}
                  </p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {dish.category}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            <strong className="font-semibold text-foreground">
              Price override — example:
            </strong>{" "}
            {FRANCHISE_PRICE_OVERRIDE.dish} is {FRANCHISE_PRICE_OVERRIDE.defaultPrice}{" "}
            at most outlets, but {FRANCHISE_PRICE_OVERRIDE.outletPrice} at{" "}
            {FRANCHISE_PRICE_OVERRIDE.outletName}. This is an example of how prices can
            differ per outlet — not a real price.
          </p>
        </section>

        {/* How it works */}
        <section aria-label="How it works for a franchise" className="mt-12">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
            How it works for a franchise
          </h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2">
            {HOW_IT_WORKS.map((step, i) => (
              <li key={step.title} className="rounded-2xl border border-border bg-card p-4">
                <p className="font-display text-sm font-bold uppercase tracking-wide text-muted-foreground">
                  Step {i + 1}
                </p>
                <h3 className="mt-1 font-display font-bold">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* CTA */}
        <section className="mt-12 rounded-3xl bg-primary px-5 py-8 text-center text-primary-foreground sm:px-8">
          <h2 className="flex items-center justify-center gap-2 font-display text-2xl font-black tracking-[-0.04em] sm:text-3xl">
            <Store className="size-6" aria-hidden />
            Run your franchise on Izzy
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-base leading-relaxed opacity-90">
            One menu, every outlet, one bill. Start with your first outlet — add the
            rest when you&apos;re ready.
          </p>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="mt-5 min-h-[44px] w-full sm:w-auto"
          >
            <Link to="/auth">Create your franchise page</Link>
          </Button>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
