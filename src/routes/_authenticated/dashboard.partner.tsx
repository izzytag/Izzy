import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Handshake } from "lucide-react";
import { partnerDashboard } from "@/lib/partners.functions";
import { buildPartnerLink, monthLabel } from "@/lib/partners";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DashboardLoading } from "@/components/DashboardLoading";

export const Route = createFileRoute("/_authenticated/dashboard/partner")({
  pendingComponent: DashboardLoading,
  component: PartnerDashboardPage,
});

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * Partner dashboard: the approved partner's personal link, their
 * referred customers with plain-language status, this month's
 * earnings and payout history. Accounts that are not partners see
 * an invitation to apply. Payouts are made by UPI manually by the
 * Izzy team and recorded in /admin — this page only reports them.
 */
function PartnerDashboardPage() {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const { data, isPending, error } = useQuery({
    queryKey: ["partner-dashboard"],
    queryFn: () => partnerDashboard(),
  });

  if (isPending) return <DashboardLoading />;
  if (error || !data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold sm:text-3xl">Izzy Partner</h1>
        <p className="text-muted-foreground">Could not load your partner page. Please try again.</p>
      </div>
    );
  }

  if (!data.available) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold sm:text-3xl">Izzy Partner</h1>
        <p className="text-muted-foreground">
          The partner programme is opening soon. Your partner page will appear here once it is live.
        </p>
      </div>
    );
  }

  if (!data.isPartner) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold sm:text-3xl">Izzy Partner</h1>
        <p className="max-w-xl text-muted-foreground">
          Bring shops and restaurants to Izzy and earn ₹50/month for every customer who pays for Pro. You are not a
          partner yet.
        </p>
        <Button asChild className="min-h-[48px] rounded-full">
          <Link to="/partners">Apply to become a partner</Link>
        </Button>
      </div>
    );
  }

  const link = data.partner.code ? buildPartnerLink(origin || "https://izzytag.shop", data.partner.code) : null;

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Partner link copied");
    } catch {
      toast.error("Couldn't copy — long-press the link to copy it");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <Handshake className="h-7 w-7" aria-hidden /> Izzy Partner
        </h1>
        <p className="mt-1 text-muted-foreground">
          Welcome, {data.partner.name}. You earn ₹50/month per paying customer for their first two years, then
          ₹25/month.
        </p>
      </div>

      {link && (
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">Your personal link</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Share this link with shops and restaurants. Anyone who signs up through it is recorded as your customer.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-muted px-3 py-2.5 text-sm">{link}</code>
            <Button variant="outline" onClick={copyLink} className="min-h-[48px]">
              <Copy className="h-4 w-4" /> Copy link
            </Button>
          </div>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm font-medium text-muted-foreground">Earned this month</p>
          <p className="mt-1 text-3xl font-extrabold">{inr(data.earningsThisMonth)}</p>
          <p className="mt-1 text-sm text-muted-foreground">Paid by UPI after the month ends.</p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm font-medium text-muted-foreground">Paid out so far</p>
          <p className="mt-1 text-3xl font-extrabold">{inr(data.totalPaidOut)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{data.customers.length} referred customers</p>
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">Your customers</h2>
        {data.customers.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            No customers yet. Share your personal link to bring your first shop or restaurant.
          </p>
        ) : (
          <ul className="mt-3 divide-y">
            {data.customers.map((c) => (
              <li key={c.userId} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                <span className="font-medium">{c.displayName || (c.username ? `@${c.username}` : "Unnamed business")}</span>
                <Badge variant={c.counts ? "default" : "secondary"}>
                  {c.counts ? `Earning · ${c.paidMonths} paid month${c.paidMonths === 1 ? "" : "s"}` : "Getting started"}
                </Badge>
                {!c.counts && (
                  <span className="text-sm text-muted-foreground">
                    {!c.paid
                      ? "Waiting for their first Pro payment"
                      : !c.published
                        ? "Waiting for their first live product"
                        : "Waiting for Izzy approval"}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">Payout history</h2>
        {data.payouts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No payouts yet. Your first payout arrives by UPI after your first earning month.</p>
        ) : (
          <ul className="mt-3 space-y-1.5 text-sm">
            {data.payouts.map((p) => (
              <li key={p.month} className="flex justify-between">
                <span>{monthLabel(p.month)}</span>
                <span className="font-semibold">{inr(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
