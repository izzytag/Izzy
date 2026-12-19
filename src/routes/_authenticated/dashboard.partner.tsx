import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Handshake, Landmark } from "lucide-react";
import {
  applyAsPartner,
  partnerDashboard,
  savePartnerPayoutDetails,
  type PartnerApplicationPrefill,
  type PartnerPayoutDetailsView,
} from "@/lib/partners.functions";
import {
  buildPartnerLink,
  monthLabel,
  validatePartnerApplication,
  validatePartnerPayoutDetails,
} from "@/lib/partners";
import { clearPartnerIntent } from "@/lib/auth-redirect";
import { PartnerLinkCard } from "@/components/PartnerLinkCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DashboardLoading } from "@/components/DashboardLoading";

export const Route = createFileRoute("/_authenticated/dashboard/partner")({
  pendingComponent: DashboardLoading,
  component: PartnerDashboardPage,
});

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * Partner application form (signed-in only). Name and WhatsApp are
 * prefilled from the account profile; the application is saved
 * against the account, and the personal link + QR are generated
 * immediately on submission (approval gates earnings, not the
 * link).
 */
function ApplyForm({ prefill, rejected }: { prefill: PartnerApplicationPrefill; rejected: boolean }) {
  const qc = useQueryClient();
  const [name, setName] = useState(prefill.name);
  const [city, setCity] = useState(prefill.city);
  const [whatsapp, setWhatsapp] = useState(prefill.whatsapp);
  const [reach, setReach] = useState(prefill.reachEstimate);

  const apply = useMutation({
    mutationFn: (input: { name: string; city: string; whatsapp: string; reachEstimate: string }) =>
      applyAsPartner({ data: input }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success("Application submitted. Your personal link and QR code are ready below.");
        void qc.invalidateQueries({ queryKey: ["partner-dashboard"] });
      } else if ("unavailable" in result && result.unavailable) {
        toast.error("Partner applications are opening soon. Please try again shortly.");
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not submit your application. Please try again."),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validatePartnerApplication({ name, city, whatsapp, reachEstimate: reach });
    if (!validation.ok) return void toast.error(validation.error);
    apply.mutate({
      name: validation.value.name,
      city: validation.value.city,
      whatsapp: validation.value.whatsapp,
      reachEstimate: validation.value.reachEstimate ?? "",
    });
  }

  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="font-bold">{rejected ? "Apply again" : "Apply to become a partner"}</h2>
      {rejected && (
        <p className="mt-1 text-sm text-muted-foreground">
          Your previous application was not approved. You can update your details and apply again.
        </p>
      )}
      <form onSubmit={submit} className="mt-4 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="partner-name">Full name</Label>
          <Input
            id="partner-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="next"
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
            autoCapitalize="words"
            enterKeyHint="next"
            className="min-h-[48px]"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="partner-whatsapp">WhatsApp number</Label>
          <Input
            id="partner-whatsapp"
            type="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="next"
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
            autoCapitalize="sentences"
            placeholder="For example: 40 restaurants in my area"
          />
        </div>
        <Button type="submit" disabled={apply.isPending} className="min-h-[52px] w-full rounded-full text-base font-semibold">
          {apply.isPending ? "Submitting…" : "Submit application"}
        </Button>
        <p className="text-sm text-muted-foreground">
          Your personal partner link and QR code are generated as soon as you apply, so you can start sharing
          straight away. We review every application and reply on WhatsApp. No fee to join.
        </p>
      </form>
    </section>
  );
}

/**
 * Payout details: bank account (+ optional UPI) for monthly
 * payouts. Can be added or edited anytime after approval;
 * earnings accrue without them, a payout just cannot be sent.
 * The stored account number is only ever shown masked here.
 */
function PayoutDetailsSection({
  available,
  details,
}: {
  available: boolean;
  details: PartnerPayoutDetailsView | null;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(!details);
  const [accountName, setAccountName] = useState(details?.accountName ?? "");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState(details?.ifsc ?? "");
  const [bankName, setBankName] = useState(details?.bankName ?? "");
  const [upiId, setUpiId] = useState(details?.upiId ?? "");

  useEffect(() => {
    if (!details) return;
    setAccountName(details.accountName);
    setIfsc(details.ifsc);
    setBankName(details.bankName ?? "");
    setUpiId(details.upiId ?? "");
  }, [details]);

  const save = useMutation({
    mutationFn: (input: { accountName: string; accountNumber: string; ifsc: string; bankName: string; upiId: string }) =>
      savePartnerPayoutDetails({ data: input }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success("Payout details saved");
        setAccountNumber("");
        setEditing(false);
        void qc.invalidateQueries({ queryKey: ["partner-dashboard"] });
      } else if ("unavailable" in result && result.unavailable) {
        toast.error("Payout details are opening soon. Please try again shortly.");
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not save payout details. Please try again."),
  });

  if (!available) {
    return (
      <section className="rounded-xl border bg-card p-5">
        <h2 className="flex items-center gap-2 font-bold">
          <Landmark className="h-5 w-5" aria-hidden /> Payout details
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Payout details are opening soon. Your earnings keep accruing here in the meantime.
        </p>
      </section>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validatePartnerPayoutDetails(
      { accountName, accountNumber, ifsc, bankName, upiId },
      { hasExistingAccount: Boolean(details) },
    );
    if (!validation.ok) return void toast.error(validation.error);
    save.mutate({
      accountName: validation.value.accountName,
      accountNumber: validation.value.accountNumber ?? "",
      ifsc: validation.value.ifsc,
      bankName: validation.value.bankName ?? "",
      upiId: validation.value.upiId ?? "",
    });
  }

  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="flex items-center gap-2 font-bold">
        <Landmark className="h-5 w-5" aria-hidden /> Payout details
      </h2>
      {details && !editing ? (
        <div className="mt-2 space-y-3">
          <dl className="space-y-1 text-sm">
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-muted-foreground">Account holder:</dt>
              <dd className="font-medium">{details.accountName}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-muted-foreground">Account number:</dt>
              <dd className="font-medium">{details.accountNumberMasked}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-muted-foreground">IFSC:</dt>
              <dd className="font-medium">{details.ifsc}</dd>
            </div>
            {details.bankName && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted-foreground">Bank:</dt>
                <dd className="font-medium">{details.bankName}</dd>
              </div>
            )}
            {details.upiId && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted-foreground">UPI id:</dt>
                <dd className="font-medium">{details.upiId}</dd>
              </div>
            )}
          </dl>
          <p className="text-sm text-muted-foreground">Your monthly payout is sent to this account after the month ends.</p>
          <Button variant="outline" className="min-h-[48px]" onClick={() => setEditing(true)}>
            Update payout details
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-4">
          <p className="text-sm text-muted-foreground">
            Add your bank details so we can send your monthly payout. Your earnings accrue either way — without
            these details, a payout cannot be sent.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="payout-account-name">Account holder name</Label>
            <Input
              id="payout-account-name"
              enterKeyHint="next"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              autoComplete="name"
              autoCapitalize="words"
              className="min-h-[48px]"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payout-account-number">Account number</Label>
            <Input
              id="payout-account-number"
              enterKeyHint="next"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              placeholder={details ? `Leave blank to keep ${details.accountNumberMasked}` : "9–18 digit account number"}
              className="min-h-[48px]"
              required={!details}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payout-ifsc">IFSC code</Label>
            <Input
              id="payout-ifsc"
              enterKeyHint="next"
              value={ifsc}
              onChange={(e) => setIfsc(e.target.value.toUpperCase())}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="off"
              placeholder="HDFC0001234"
              className="min-h-[48px]"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payout-bank-name">Bank name (optional)</Label>
            <Input
              id="payout-bank-name"
              enterKeyHint="next"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              autoCapitalize="words"
              className="min-h-[48px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payout-upi">UPI id (optional)</Label>
            <Input
              id="payout-upi"
              enterKeyHint="done"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="email"
              autoComplete="off"
              placeholder="name@okhdfcbank"
              className="min-h-[48px]"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={save.isPending} className="min-h-[52px] rounded-full px-6 text-base font-semibold">
              {save.isPending ? "Saving…" : "Save payout details"}
            </Button>
            {details && (
              <Button type="button" variant="outline" className="min-h-[52px]" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}

/**
 * Partner dashboard. Signed-in flow: apply here → personal link
 * and QR generated immediately (share while under review) →
 * approval unlocks earnings tracking and payout details → track
 * customers, earnings and payouts. Payouts are made manually by
 * the Izzy team and recorded in /admin — this page only reports
 * them.
 */
function PartnerDashboardPage() {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  // The partner page is reached — the remembered partner intent
  // (src/lib/auth-redirect.ts) has done its job.
  useEffect(() => clearPartnerIntent(), []);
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

  if (data.state === "none" || data.state === "rejected") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
            <Handshake className="h-7 w-7" aria-hidden /> Izzy Partner
          </h1>
          <p className="mt-1 max-w-xl text-muted-foreground">
            Bring restaurants and shops to Izzy and earn ₹50/month for every customer who pays for Pro — for their
            first two years, then ₹25/month. Apply below — your personal link and QR code are generated as soon as
            you apply.
          </p>
        </div>
        <ApplyForm prefill={data.prefill} rejected={data.state === "rejected"} />
      </div>
    );
  }

  const pending = data.state === "pending";
  const link = data.partner.code ? buildPartnerLink(origin || "https://izzytag.shop", data.partner.code) : null;
  const since = data.partner.approvedAt ?? data.partner.createdAt;
  const counts = {
    total: data.customers.length,
    liveShops: data.customers.filter((c) => c.published).length,
    paying: data.customers.filter((c) => c.paid).length,
    earning: data.customers.filter((c) => c.counts).length,
  };

  return (
    <div className="space-y-6">
      {/* Header / status */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <Handshake className="h-7 w-7" aria-hidden /> Izzy Partner
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="font-medium">{data.partner.name}</span>
          <Badge variant={pending ? "secondary" : "default"}>{pending ? "Under review" : "Active partner"}</Badge>
          {since && <span className="text-sm text-muted-foreground">Partner since {formatDate(since)}</span>}
        </div>
      </div>

      {pending && (
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">Application under review</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Your link is active — start sharing. Customers who sign up through it are recorded as yours straight
            away. Earnings count once your application is approved; we will contact you on WhatsApp with the
            decision. Payout details can be added after approval.
          </p>
        </section>
      )}

      {/* Earnings summary */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm font-medium text-muted-foreground">Earned this month</p>
          <p className="mt-1 text-2xl font-extrabold">{inr(data.earningsThisMonth)}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm font-medium text-muted-foreground">Total earned</p>
          <p className="mt-1 text-2xl font-extrabold">{inr(data.totalEarned)}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm font-medium text-muted-foreground">Paid out so far</p>
          <p className="mt-1 text-2xl font-extrabold">{inr(data.totalPaidOut)}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-sm font-medium text-muted-foreground">Next payout</p>
          <p className="mt-1 text-2xl font-extrabold">{formatDate(data.nextPayoutDate)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Payouts are made on the 5th of the month.</p>
        </div>
      </section>
      {pending ? (
        <p className="-mt-3 text-sm text-muted-foreground">Earnings start counting once your application is approved.</p>
      ) : (
        !data.payoutDetails && (
          <p className="-mt-3 text-sm text-muted-foreground">
            Add your payout details below so we can send your payout.
          </p>
        )
      )}

      {/* My link + QR */}
      {link ? (
        <PartnerLinkCard link={link} downloadName={`izzy-partner-${data.partner.code}`} />
      ) : (
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">Your personal link</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your link is being generated — refresh this page in a moment.
          </p>
        </section>
      )}

      {/* My customers */}
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">My customers</h2>
        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          <div className="rounded-lg bg-muted px-1 py-2.5">
            <p className="text-lg font-extrabold">{counts.total}</p>
            <p className="text-xs text-muted-foreground">Signups</p>
          </div>
          <div className="rounded-lg bg-muted px-1 py-2.5">
            <p className="text-lg font-extrabold">{counts.liveShops}</p>
            <p className="text-xs text-muted-foreground">Live shops</p>
          </div>
          <div className="rounded-lg bg-muted px-1 py-2.5">
            <p className="text-lg font-extrabold">{counts.paying}</p>
            <p className="text-xs text-muted-foreground">Paying</p>
          </div>
          <div className="rounded-lg bg-muted px-1 py-2.5">
            <p className="text-lg font-extrabold">{counts.earning}</p>
            <p className="text-xs text-muted-foreground">Earning</p>
          </div>
        </div>
        {data.customers.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Share your link to bring your first customer.</p>
        ) : (
          <ul className="mt-2 divide-y">
            {data.customers.map((c) => (
              <li key={c.userId} className="space-y-1.5 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="font-medium">
                    {c.displayName || (c.username ? `@${c.username}` : "Unnamed business")}
                  </span>
                  <Badge variant={c.status === "earning" ? "default" : "secondary"}>{customerStatusLabel(c)}</Badge>
                  {c.monthlyRate > 0 && (
                    <span className="text-sm font-semibold">{inr(c.monthlyRate)}/month</span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {c.joinedAt && <>Joined {formatDate(c.joinedAt)}</>}
                  {c.joinedAt && customerHint(c) && " · "}
                  {customerHint(c)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Payouts */}
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">Payouts</h2>
        {data.payouts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {pending
              ? "Payouts begin after your application is approved and your first customer starts earning."
              : "No payouts yet. Your first payout arrives on the 5th after your first earning month."}
          </p>
        ) : (
          <ul className="mt-3 divide-y text-sm">
            {data.payouts.map((p) => (
              <li key={`${p.month}-${p.status}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <span className="font-medium">{monthLabel(p.month)}</span>
                <span className="font-semibold">{inr(p.amount)}</span>
                <Badge variant={p.status === "paid" ? "default" : "secondary"}>
                  {p.status === "paid" ? "Paid" : "Pending"}
                </Badge>
                {p.status === "paid" && p.paidAt && (
                  <span className="text-muted-foreground">Paid on {formatDate(p.paidAt)}</span>
                )}
                {p.status === "pending" && (
                  <span className="text-muted-foreground">Payout on {formatDate(data.nextPayoutDate)}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {pending ? (
        <section className="rounded-xl border bg-card p-5">
          <h2 className="flex items-center gap-2 font-bold">
            <Landmark className="h-5 w-5" aria-hidden /> Payout details
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You can add your bank or UPI details here once your application is approved.
          </p>
        </section>
      ) : (
        <PayoutDetailsSection available={data.payoutDetailsAvailable} details={data.payoutDetails} />
      )}

      {/* How earnings work */}
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">How earnings work</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
          <li>You earn ₹50 per month for every customer who pays for Izzy Pro, for that customer's first two years.</li>
          <li>After two years, you earn ₹25 per month for that customer, for as long as they keep paying.</li>
          <li>A customer starts earning for you once they have paid for Pro, their menu or shop is live with an item, and Izzy has approved the referral.</li>
          <li>When a customer stops paying, earnings for that customer stop.</li>
          <li>Earnings are paid monthly, on the 5th of the month, to the bank or UPI details you add here.</li>
          <li>Earnings count only after your partner application is approved. Customers you bring in before approval are still recorded as yours.</li>
        </ul>
      </section>
    </div>
  );
}

type PartnerCustomer = {
  status: "earning" | "paying" | "live" | "signed-up";
  monthlyRate: number;
  paidMonths: number;
  paid: boolean;
  published: boolean;
};

function customerStatusLabel(c: PartnerCustomer): string {
  switch (c.status) {
    case "earning":
      return `Earning ${inr(c.monthlyRate)}/month`;
    case "paying":
      return "Paying Pro";
    case "live":
      return "Shop live";
    default:
      return "Signed up";
  }
}

function customerHint(c: PartnerCustomer): string | null {
  if (c.status === "earning") return `${c.paidMonths} paid month${c.paidMonths === 1 ? "" : "s"}`;
  if (!c.paid) return "Waiting for their first Pro payment";
  if (!c.published) return "Waiting for their first live product";
  return "Waiting for Izzy approval";
}

/** "6 Dec 2026" for an ISO date/timestamp; empty string when unusable. */
function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
