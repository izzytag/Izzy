import { createFileRoute, Link } from "@tanstack/react-router";
import { Link2, Store, UserRoundPlus, Wallet } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/partners")({
  head: () => ({
    ...seoHead({
      title: "Izzy Partner — Earn ₹50/month per Restaurant | izzy",
      description:
        "Bring restaurants to Izzy and earn ₹50/month per paying customer for two years, then ₹25/month. Sign up free, then apply from your dashboard.",
      path: "/partners",
      ogTitle: "Become an Izzy Partner",
      ogDescription:
        "Earn ₹50/month for every restaurant or shop you bring to Izzy, for as long as they pay. Sign up free, then apply from your dashboard.",
    }),
  }),
  component: PartnersPage,
});

const EARNINGS = [
  { customers: "10 restaurants", monthly: "₹500/month" },
  { customers: "50 restaurants", monthly: "₹2,500/month" },
  { customers: "100 restaurants", monthly: "₹5,000/month" },
  { customers: "200 restaurants", monthly: "₹10,000/month" },
] as const;

const STEPS = [
  {
    icon: UserRoundPlus,
    title: "Create your account and apply",
    body: "Sign up for a free Izzy account, then open Dashboard → More → Izzy Partner and apply with your name, city and WhatsApp number. Your earnings and customers live in the same dashboard.",
  },
  {
    icon: Link2,
    title: "Get your personal link",
    body: "As soon as you apply, your personal Izzy link and QR code are generated in your partner dashboard — start sharing straight away. Anyone who signs up through your link is recorded as your customer; earnings count once your application is approved.",
  },
  {
    icon: Store,
    title: "Bring restaurants and shops",
    body: "Help them create their menu card or shop page. Izzy AI drafts their catalogue from photos in minutes.",
  },
  {
    icon: Wallet,
    title: "Earn every month",
    body: "For every customer who pays for Pro, you earn ₹50/month for their first two years, then ₹25/month. Add your bank or UPI details in your dashboard anytime; payouts are made monthly.",
  },
] as const;

function PartnerCta({ className }: { className: string }) {
  return (
    <Link to="/auth" search={{ redirect: "partner" }} className={className}>
      Sign up / Sign in to become a partner
    </Link>
  );
}

/**
 * Public partner programme page. Partners need an Izzy account
 * first (so customers, earnings and payouts live in one
 * dashboard), so this page is marketing only — the application
 * form lives in the signed-in dashboard at /dashboard/partner.
 */
function PartnersPage() {
  return (
    <div className="min-h-screen">
      <div className="bg-hero">
        <SiteHeader />
        <div className="mx-auto max-w-3xl px-5 pb-14 pt-10 text-center sm:pt-14">
          <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">Become an Izzy Partner</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Bring restaurants and shops to Izzy. Earn <strong className="text-foreground">₹50/month</strong> for every
            customer who pays for Pro — for their first two years, then ₹25/month for as long as they stay.
          </p>
          <PartnerCta className="mt-7 inline-flex min-h-[52px] items-center justify-center rounded-full bg-primary px-8 text-lg font-semibold text-primary-foreground" />
        </div>
      </div>

      <main className="mx-auto max-w-3xl px-5 py-12">
        <section aria-labelledby="earnings-heading">
          <h2 id="earnings-heading" className="text-2xl font-extrabold">
            What you can earn
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            Commission is paid only for months your customer actually pays for Pro. If a customer stops paying,
            commission for that customer stops too — no targets, no lock-in.
          </p>
          <div className="mt-5 overflow-hidden rounded-3xl border bg-card shadow-soft">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-5 py-3.5 text-sm font-bold">Paying customers you brought</th>
                  <th className="px-5 py-3.5 text-sm font-bold">You earn</th>
                </tr>
              </thead>
              <tbody>
                {EARNINGS.map((row) => (
                  <tr key={row.customers} className="border-b last:border-0">
                    <td className="px-5 py-3.5">{row.customers}</td>
                    <td className="px-5 py-3.5 font-bold">{row.monthly}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            At ₹50 per customer per month for the first 24 paid months, then ₹25 per month after that.
          </p>
        </section>

        <section aria-labelledby="how-heading" className="mt-12">
          <h2 id="how-heading" className="text-2xl font-extrabold">
            How it works
          </h2>
          <div className="mt-5 space-y-4">
            {STEPS.map((step, i) => (
              <div key={step.title} className="flex gap-4 rounded-3xl border bg-card p-5 shadow-soft">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <div>
                  <h3 className="flex items-center gap-2 font-bold">
                    <step.icon className="h-5 w-5 text-muted-foreground" aria-hidden />
                    {step.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Partner is a referral programme, not a franchise: there is no joining fee, no downline and no inventory. Every referral is reviewed before commission starts: the customer must be on a paid Pro plan with a live
            shop or menu. This keeps the programme fair for genuine partners.
          </p>
        </section>

        <section id="apply" aria-labelledby="apply-heading" className="mt-12 scroll-mt-24">
          <div className="rounded-3xl border bg-card p-6 text-center shadow-soft">
            <h2 id="apply-heading" className="text-2xl font-extrabold">
              Start from your Izzy account
            </h2>
            <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-muted-foreground">
              Partners apply from inside their Izzy dashboard, so your personal link, customers, earnings and payouts
              stay in one place. Create your free account first — it takes a minute.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <PartnerCta className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-primary px-8 text-base font-semibold text-primary-foreground" />
              <Link to="/design/dashboard" className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-border bg-white px-8 text-base font-semibold">Preview partner dashboard</Link>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Already signed in?{" "}
              <Link to="/dashboard/partner" className="font-semibold text-primary underline underline-offset-2">
                Open Izzy Partner in your dashboard
              </Link>
              . No fee to join.
            </p>
          </div>
        </section>

        <section className="mt-12">
          <div className="rounded-xl bg-[#2665D6] px-6 py-12 text-center text-white sm:px-10">
            <h2 className="text-2xl font-extrabold sm:text-3xl">Your network can earn every month.</h2>
            <p className="mx-auto mt-3 max-w-md leading-relaxed text-white/85">
              Every shop you bring pays you for as long as they pay Izzy. Start with one.
            </p>
            <PartnerCta className="mt-6 inline-flex min-h-[52px] items-center justify-center rounded-full bg-white px-8 text-base font-semibold text-[#2665D6]" />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
