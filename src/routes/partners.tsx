import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Link2, Store, Wallet } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { seoHead } from "@/lib/seo";
import { applyAsPartner } from "@/lib/partners.functions";
import { validatePartnerApplication } from "@/lib/partners";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/partners")({
  head: () => ({
    ...seoHead({
      title: "Become an Izzy Partner — Earn Monthly for Every Shop You Bring | izzy",
      description:
        "Bring shops and restaurants to Izzy and earn ₹50/month per paying customer for two years, then ₹25/month. Apply with your name, city and WhatsApp number.",
      path: "/partners",
      ogTitle: "Become an Izzy Partner",
      ogDescription:
        "Earn ₹50/month for every shop or restaurant you bring to Izzy, for as long as they pay. Apply in one minute.",
    }),
  }),
  component: PartnersPage,
});

const EARNINGS = [
  { customers: "10 customers", monthly: "₹500/month" },
  { customers: "50 customers", monthly: "₹2,500/month" },
  { customers: "200 customers", monthly: "₹10,000/month" },
] as const;

const STEPS = [
  {
    icon: Link2,
    title: "Get your personal link",
    body: "Apply below. Once approved, you receive your own Izzy link to share with shops and restaurants.",
  },
  {
    icon: Store,
    title: "Bring shops and restaurants",
    body: "Help them create their shop page or menu card. Izzy AI drafts their catalogue from photos in minutes.",
  },
  {
    icon: Wallet,
    title: "Earn every month",
    body: "For every customer who pays for Pro, you earn ₹50/month for their first two years, then ₹25/month. Paid monthly by UPI.",
  },
] as const;

function PartnersPage() {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [reach, setReach] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validatePartnerApplication({ name, city, whatsapp, reachEstimate: reach });
    if (!validation.ok) return void toast.error(validation.error);
    setBusy(true);
    try {
      const result = await applyAsPartner({
        data: {
          name: validation.value.name,
          city: validation.value.city,
          whatsapp: validation.value.whatsapp,
          reachEstimate: validation.value.reachEstimate ?? "",
        },
      });
      if (result.ok) {
        setSent(true);
      } else if ("unavailable" in result && result.unavailable) {
        setUnavailable(true);
      } else if ("error" in result) {
        toast.error(result.error);
      }
    } catch {
      toast.error("Could not submit your application. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen">
      <div className="bg-hero">
        <SiteHeader />
        <div className="mx-auto max-w-3xl px-5 pb-14 pt-10 text-center sm:pt-14">
          <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">Become an Izzy Partner</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Bring shops and restaurants to Izzy. Earn <strong className="text-foreground">₹50/month</strong> for every
            customer who pays for Pro — for their first two years, then ₹25/month for as long as they stay.
          </p>
          <a
            href="#apply"
            className="mt-7 inline-flex min-h-[52px] items-center justify-center rounded-full bg-primary px-8 text-lg font-semibold text-primary-foreground"
          >
            Apply to become a partner
          </a>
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
            Every referral is reviewed before commission starts: the customer must be on a paid Pro plan with a live
            shop or menu. This keeps the programme fair for genuine partners.
          </p>
        </section>

        <section id="apply" aria-labelledby="apply-heading" className="mt-12 scroll-mt-24">
          <div className="rounded-3xl border bg-card p-6 shadow-soft">
            <h2 id="apply-heading" className="text-2xl font-extrabold">
              Apply to become a partner
            </h2>
            {sent ? (
              <div className="mt-4 flex gap-3">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-green-600" aria-hidden />
                <div>
                  <p className="font-bold">Application received.</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    We will review your application and contact you on WhatsApp with your personal partner link.
                  </p>
                </div>
              </div>
            ) : unavailable ? (
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Partner applications are opening soon. Please check back shortly, or{" "}
                <Link to="/contact" className="font-semibold text-primary underline underline-offset-2">
                  contact us
                </Link>{" "}
                and mention the partner programme.
              </p>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="partner-name">Full name</Label>
                  <Input
                    id="partner-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    className="min-h-[48px]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="partner-city">City</Label>
                  <Input
                    id="partner-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    autoComplete="address-level2"
                    className="min-h-[48px]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="partner-whatsapp">WhatsApp number</Label>
                  <Input
                    id="partner-whatsapp"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="98765 43210"
                    className="min-h-[48px]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="partner-reach">How many shops or restaurants can you reach? (optional)</Label>
                  <Textarea
                    id="partner-reach"
                    value={reach}
                    onChange={(e) => setReach(e.target.value)}
                    rows={3}
                    placeholder="For example: 40 restaurants in my area"
                  />
                </div>
                <Button type="submit" disabled={busy} className="min-h-[52px] w-full rounded-full text-base font-semibold">
                  {busy ? "Submitting…" : "Submit application"}
                </Button>
                <p className="text-sm text-muted-foreground">
                  We review every application and reply on WhatsApp. No fee to join.
                </p>
              </form>
            )}
          </div>
        </section>

        <section className="mt-12">
          <div className="rounded-xl bg-[#2665D6] px-6 py-12 text-center text-white sm:px-10">
            <h2 className="text-2xl font-extrabold sm:text-3xl">Your network can earn every month.</h2>
            <p className="mx-auto mt-3 max-w-md leading-relaxed text-white/85">
              Every shop you bring pays you for as long as they pay Izzy. Start with one.
            </p>
            <a
              href="#apply"
              className="mt-6 inline-flex min-h-[52px] items-center justify-center rounded-full bg-white px-8 text-base font-semibold text-[#2665D6]"
            >
              Apply now
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
