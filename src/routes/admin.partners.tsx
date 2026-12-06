import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  adminApproveReferral,
  adminDecidePartnerApplication,
  adminListPartners,
  adminMarkPayoutPaid,
  type AdminPartnerRow,
} from "@/lib/partners.functions";
import { buildPartnerLink, monthLabel } from "@/lib/partners";
import { AdminCard, AdminError, AdminLoading, fmtDate } from "@/components/admin-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/partners")({
  component: AdminPartnersPage,
});

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function GateBadges({ c }: { c: AdminPartnerRow["customers"][number] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge variant={c.paid ? "default" : "secondary"}>{c.paid ? "Paid" : "Not paid"}</Badge>
      <Badge variant={c.published ? "default" : "secondary"}>{c.published ? "Live product" : "No live product"}</Badge>
      <Badge variant={c.approved ? "default" : "secondary"}>{c.approved ? "Approved" : "Awaiting approval"}</Badge>
    </span>
  );
}

/** Payout details for sending the monthly payout: masked, full on demand. */
function PayoutDetailsAdmin({ partner }: { partner: AdminPartnerRow }) {
  const [showFull, setShowFull] = useState(false);
  if (!partner.payoutDetailsAvailable) {
    return (
      <div className="mt-4 border-t pt-3">
        <h3 className="text-sm font-bold">Payout details</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Not set up yet — payout details appear here once the database update (migration 0018) is applied.
        </p>
      </div>
    );
  }
  const d = partner.payoutDetails;
  if (!d) {
    return (
      <div className="mt-4 border-t pt-3">
        <h3 className="text-sm font-bold">Payout details</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          No payout details added yet. Earnings accrue, but a payout cannot be sent until the partner adds bank
          details in their dashboard.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-4 border-t pt-3">
      <h3 className="text-sm font-bold">Payout details</h3>
      <dl className="mt-2 space-y-1 text-sm">
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-muted-foreground">Account holder:</dt>
          <dd className="font-medium">{d.accountName}</dd>
        </div>
        <div className="flex flex-wrap items-center gap-x-2">
          <dt className="text-muted-foreground">Account number:</dt>
          <dd className="font-medium">{showFull ? d.accountNumberFull : d.accountNumberMasked}</dd>
          <Button variant="outline" className="min-h-[36px] px-3 text-sm" onClick={() => setShowFull((v) => !v)}>
            {showFull ? "Hide" : "Show full"}
          </Button>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-muted-foreground">IFSC:</dt>
          <dd className="font-medium">{d.ifsc}</dd>
        </div>
        {d.bankName && (
          <div className="flex flex-wrap gap-x-2">
            <dt className="text-muted-foreground">Bank:</dt>
            <dd className="font-medium">{d.bankName}</dd>
          </div>
        )}
        {d.upiId && (
          <div className="flex flex-wrap gap-x-2">
            <dt className="text-muted-foreground">UPI id:</dt>
            <dd className="font-medium">{d.upiId}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function PartnerSection({ partner, currentMonth }: { partner: AdminPartnerRow; currentMonth: string }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "partners"] });

  const approveReferral = useMutation({
    mutationFn: (customerUserId: string) =>
      adminApproveReferral({ data: { partnerId: partner.id, customerUserId } }),
    onSuccess: () => {
      toast.success("Referral approved. Commission now counts for this customer.");
      void refresh();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not approve the referral."),
  });

  const markPaid = useMutation({
    mutationFn: () => adminMarkPayoutPaid({ data: { partnerId: partner.id, month: currentMonth } }),
    onSuccess: (res) => {
      toast.success(`Recorded ${inr(res.amount)} as paid for ${monthLabel(currentMonth)}.`);
      void refresh();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not record the payout."),
  });

  return (
    <AdminCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{partner.name}</h2>
          <p className="text-sm text-muted-foreground">
            {partner.city} · WhatsApp {partner.whatsapp}
            {partner.code ? ` · izzytag.shop/join/${partner.code}` : ""}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {partner.customers.length} referred customer{partner.customers.length === 1 ? "" : "s"} ·{" "}
            {inr(partner.earningsThisMonth)} earned in {monthLabel(currentMonth)} · {inr(partner.totalPaidOut)} paid
            out so far
          </p>
        </div>
        {partner.currentMonthPaid ? (
          <Badge variant="default">{monthLabel(currentMonth)} paid</Badge>
        ) : (
          <Button
            className="min-h-[44px]"
            disabled={markPaid.isPending || partner.earningsThisMonth <= 0}
            onClick={() => markPaid.mutate()}
          >
            Mark {monthLabel(currentMonth)} paid ({inr(partner.earningsThisMonth)})
          </Button>
        )}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Pay the partner yourself first (bank transfer or UPI, using the payout details below), then record it here.
        This button records the payout — it does not send money.
      </p>

      <PayoutDetailsAdmin partner={partner} />

      {partner.customers.length > 0 ? (
        <ul className="mt-4 divide-y border-t">
          {partner.customers.map((c) => (
            <li key={c.userId} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <span className="font-medium">{c.displayName || (c.username ? `@${c.username}` : "Unnamed business")}</span>
              {c.username && <span className="text-sm text-muted-foreground">izzytag.shop/{c.username}</span>}
              <GateBadges c={c} />
              <span className="text-sm text-muted-foreground">
                {c.counts ? `${c.paidMonths} paid month${c.paidMonths === 1 ? "" : "s"} · ${inr(c.commissionThisMonth)} this month` : "Not earning yet"}
              </span>
              {!c.approved && (
                <Button
                  variant="outline"
                  className="ml-auto min-h-[44px]"
                  disabled={approveReferral.isPending}
                  onClick={() => approveReferral.mutate(c.userId)}
                >
                  Approve referral
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 border-t pt-3 text-sm text-muted-foreground">No referred customers yet.</p>
      )}

      {partner.payouts.length > 0 && (
        <div className="mt-4 border-t pt-3">
          <h3 className="text-sm font-bold">Payout history</h3>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {partner.payouts.map((p) => (
              <li key={p.month}>
                {monthLabel(p.month)} — {inr(p.amount)} · recorded {fmtDate(p.paidAt)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </AdminCard>
  );
}

function ApplicationCard({
  application,
}: {
  application: {
    id: string;
    name: string;
    city: string;
    whatsapp: string;
    reachEstimate: string | null;
    code: string | null;
    createdAt: string;
    linkedAccount: boolean;
  };
}) {
  const qc = useQueryClient();
  const decide = useMutation({
    mutationFn: (decision: "approve" | "reject") =>
      adminDecidePartnerApplication({ data: { partnerId: application.id, decision } }),
    onSuccess: (res, decision) => {
      toast.success(
        decision === "approve"
          ? `Partner approved. Their link: ${res.code ? buildPartnerLink("https://izzytag.shop", res.code) : ""}`
          : "Application rejected.",
      );
      void qc.invalidateQueries({ queryKey: ["admin", "partners"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the decision."),
  });

  return (
    <AdminCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold">{application.name}</h3>
          <p className="text-sm text-muted-foreground">
            {application.city} · WhatsApp {application.whatsapp} · Applied {fmtDate(application.createdAt)}
          </p>
          {application.reachEstimate && (
            <p className="mt-1 text-sm text-muted-foreground">Reach: {application.reachEstimate}</p>
          )}
          {application.code && (
            <p className="mt-1 text-sm text-muted-foreground">
              Link: izzytag.shop/join/{application.code} — already live. Signups through it are recorded as this
              partner's customers; earnings count only after approval.
            </p>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            {application.linkedAccount
              ? "Applied from their Izzy account."
              : "No Izzy account linked to this application yet."}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="min-h-[44px]" disabled={decide.isPending} onClick={() => decide.mutate("approve")}>
          Approve partner
        </Button>
        <Button
          variant="outline"
          className="min-h-[44px]"
          disabled={decide.isPending}
          onClick={() => decide.mutate("reject")}
        >
          Reject
        </Button>
      </div>
    </AdminCard>
  );
}

/**
 * Partner programme admin: applications to approve or reject,
 * approved partners with their referred customers and gate status,
 * per-customer referral approval, and the monthly payout ledger.
 * Commission: ₹50/month per customer for their first 24 paid
 * months, then ₹25/month — only while the customer pays and only
 * after the gate (paid + live product + approved here) passes.
 */
function AdminPartnersPage() {
  const { data, isPending, error } = useQuery({
    queryKey: ["admin", "partners"],
    queryFn: () => adminListPartners(),
  });
  if (isPending) return <AdminLoading />;
  if (error || !data) return <AdminError message={error instanceof Error ? error.message : "Please try again."} />;

  if (!data.available) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold">Partners</h1>
          <p className="mt-1 text-muted-foreground">
            The partner programme is not set up yet. The database update (migration 0017) has not been applied, so
            applications cannot be received or reviewed here yet.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Partners</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Partners earn ₹50/month per referred customer for that customer's first 24 paid months, then ₹25/month.
          Commission counts only after the customer pays for Pro, publishes a live product, and you approve the
          referral here. Payouts are made by UPI manually and recorded below.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-bold">Applications ({data.applications.length})</h2>
        {data.applications.length === 0 ? (
          <p className="text-muted-foreground">No applications waiting for review.</p>
        ) : (
          data.applications.map((a) => <ApplicationCard key={a.id} application={a} />)
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-bold">Approved partners ({data.partners.length})</h2>
        {data.partners.length === 0 ? (
          <p className="text-muted-foreground">No approved partners yet.</p>
        ) : (
          data.partners.map((p) => <PartnerSection key={p.id} partner={p} currentMonth={data.currentMonth} />)
        )}
      </section>
    </div>
  );
}
