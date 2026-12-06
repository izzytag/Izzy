import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Handshake, Landmark } from "lucide-react";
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
 * against the account, and approval generates the personal link.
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
        toast.success("Application submitted. We will review it and contact you on WhatsApp.");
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
        <Button type="submit" disabled={apply.isPending} className="min-h-[52px] w-full rounded-full text-base font-semibold">
          {apply.isPending ? "Submitting…" : "Submit application"}
        </Button>
        <p className="text-sm text-muted-foreground">
          We review every application and reply on WhatsApp. Once approved, your personal partner link is generated
          automatically here. No fee to join.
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
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              autoComplete="name"
              className="min-h-[48px]"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payout-account-number">Account number</Label>
            <Input
              id="payout-account-number"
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
              value={ifsc}
              onChange={(e) => setIfsc(e.target.value.toUpperCase())}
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
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="min-h-[48px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payout-upi">UPI id (optional)</Label>
            <Input
              id="payout-upi"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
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
 * Partner dashboard. Signed-in flow: apply here → approval
 * generates the personal link automatically → add payout details
 * anytime → track customers, earnings and payouts. Payouts are
 * made manually by the Izzy team and recorded in /admin — this
 * page only reports them.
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
            Bring shops and restaurants to Izzy and earn ₹50/month for every customer who pays for Pro — for their
            first two years, then ₹25/month. Apply below; once approved, your personal link is generated
            automatically.
          </p>
        </div>
        <ApplyForm prefill={data.prefill} rejected={data.state === "rejected"} />
      </div>
    );
  }

  if (data.state === "pending") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
            <Handshake className="h-7 w-7" aria-hidden /> Izzy Partner
          </h1>
          <p className="mt-1 text-muted-foreground">Welcome, {data.partner.name}.</p>
        </div>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">Application under review</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            We are reviewing your partner application and will contact you on WhatsApp. Once approved, your personal
            partner link appears here automatically — no further steps needed from you.
          </p>
        </section>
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
          <p className="mt-1 text-sm text-muted-foreground">
            {data.payoutDetails
              ? "Paid monthly after the month ends."
              : "Add your payout details below so we can send your payout."}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm font-medium text-muted-foreground">Paid out so far</p>
          <p className="mt-1 text-3xl font-extrabold">{inr(data.totalPaidOut)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{data.customers.length} referred customers</p>
        </div>
      </section>

      <PayoutDetailsSection available={data.payoutDetailsAvailable} details={data.payoutDetails} />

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
          <p className="mt-2 text-sm text-muted-foreground">No payouts yet. Your first payout arrives after your first earning month.</p>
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
