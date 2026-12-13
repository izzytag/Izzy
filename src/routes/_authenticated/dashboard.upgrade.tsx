import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { accountQuery } from "@/lib/account";
import {
  cancelFranchiseSubscription,
  createFranchiseSubscription,
  franchiseDashboard,
  verifyFranchisePayment,
} from "@/lib/franchise.functions";
import { franchiseBillLine, startFranchiseSubscription } from "@/lib/franchise";
import {
  proPriceLine,
  startProSubscription,
  planDisplayState,
  requestProCancellation,
} from "@/lib/billing";
import { useRegion } from "@/lib/useRegion";
import { PricingCards } from "@/components/PricingCards";
import { ReferralCard } from "@/components/ReferralCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

import { DashboardLoading } from "@/components/DashboardLoading";

export const Route = createFileRoute("/_authenticated/dashboard/upgrade")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQuery),
  pendingComponent: DashboardLoading,
  component: UpgradePage,
});

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function stateLabel(state: ReturnType<typeof planDisplayState>): string {
  switch (state.kind) {
    case "free":
      return "Free";
    case "active":
      return "Active";
    case "expired":
      return "Ended";
    case "cancelled":
      return "Cancelled";
    case "other":
      return state.status;
  }
}

/**
 * Plan & billing — the subscription section. Everything shown comes
 * from the caller's own subscriptions row (plan, status, period end,
 * Razorpay reference) plus the plan definitions in billing.ts.
 * Cancellation goes through the server function, which re-verifies
 * ownership with Razorpay and cancels at cycle end; this page never
 * marks a subscription cancelled itself.
 */
function UpgradePage() {
  const { data: acc } = useSuspenseQuery(accountQuery);
  const qc = useQueryClient();
  // Franchise owners bill per outlet, not per shop — same cached
  // query as the franchise home and products pages. Non-franchise
  // owners get no franchise data and see no franchise section.
  const franchiseQuery = useQuery({
    queryKey: ["franchise-dashboard"],
    queryFn: () => franchiseDashboard(),
    retry: false,
  });
  const franchise =
    franchiseQuery.data?.available && franchiseQuery.data.franchise
      ? franchiseQuery.data.franchise
      : null;
  const cancelFranchiseBill = useMutation({
    mutationFn: () =>
      cancelFranchiseSubscription({ data: { franchiseId: franchise?.id ?? "" } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(
          "Combined bill cancelled at cycle end — outlets stay on Pro until the paid-through date.",
        );
        void qc.invalidateQueries({ queryKey: ["franchise-dashboard"] });
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not cancel the bill. Please try again."),
  });

  async function startFranchiseBill() {
    if (!franchise) return;
    await startFranchiseSubscription({
      franchiseId: franchise.id,
      franchiseName: franchise.name,
      email: acc.user.email ?? null,
      deps: {
        createFranchiseSubscription: (input) => createFranchiseSubscription({ data: input }),
        verifyFranchisePayment: (input) => verifyFranchisePayment({ data: input }),
      },
      onSuccess: () => void qc.invalidateQueries({ queryKey: ["franchise-dashboard"] }),
    });
  }

  const region = useRegion();
  const isRow = region === "ROW";
  const sub = acc.sub;
  const state = planDisplayState(sub);
  const [cancelling, setCancelling] = useState(false);
  const [cancelScheduled, setCancelScheduled] = useState<{ periodEnd: string | null } | null>(null);

  async function handleCancel() {
    setCancelling(true);
    const result = await requestProCancellation();
    setCancelling(false);
    if (!result.ok) return; // the wrapper already toasted the reason
    setCancelScheduled({ periodEnd: result.periodEnd });
    void qc.invalidateQueries({ queryKey: ["account"] });
    toast.success(
      result.alreadyEnded
        ? "Your Pro subscription has already ended — there will be no further charges."
        : "Cancellation scheduled — Pro stays active until your paid period ends.",
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Plan &amp; billing</h1>
        <p className="mt-1 text-muted-foreground">
          {proPriceLine(region)}, cancel anytime. {isRow ? "Stripe checkout coming soon." : "Card, UPI, or netbanking at checkout."}
        </p>
      </div>

      <section className="rounded-xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold">Your plan</h2>
          {state.kind === "free" ? (
            <Badge variant="secondary">Free</Badge>
          ) : (
            <>
              <Badge>Pro</Badge>
              <Badge variant="secondary">{stateLabel(state)}</Badge>
            </>
          )}
        </div>

        {state.kind === "free" && (
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {`You're on the Free plan — up to 5 products, the Light and Dark themes, and 7-day analytics. Pro gives you unlimited products, all 8 themes, no izzy branding and 30-day analytics.`}
          </p>
        )}

        {state.kind === "active" && (
          <div className="mt-3 space-y-3 text-base leading-relaxed text-muted-foreground">
            <p>
              {`You're on izzy Pro (${proPriceLine(region)}) — unlimited products, all themes, no izzy branding, 30-day analytics.`}
            </p>
            {state.periodEnd ? (
              <p>
                {`Your subscription renews on ${fmtDate(state.periodEnd)} — Razorpay charges automatically each month until you cancel.`}
              </p>
            ) : (
              <p>Your subscription renews automatically each month until you cancel.</p>
            )}
            {cancelScheduled ? (
              <p className="rounded-xl bg-primary-soft p-3 font-medium text-accent-foreground">
                Cancellation scheduled. Pro stays active until{" "}
                {cancelScheduled.periodEnd ? fmtDate(cancelScheduled.periodEnd) : "the end of your paid period"},
                then your shop moves to Free. Nothing is deleted, and Razorpay won&apos;t charge you again.
              </p>
            ) : sub?.razorpay_subscription_id ? (
              <div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" className="min-h-[44px]">Cancel subscription</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel Pro?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Your Pro stays active until{" "}
                        {state.periodEnd ? fmtDate(state.periodEnd) : "the end of your current paid period"} —
                        Razorpay won&apos;t charge you again after that. When it ends, your shop moves to Free:
                        everything stays and nothing is deleted, but if you have more than 5 products you won&apos;t be able to
                        add new ones until you&apos;re under the Free limit
                        or back on Pro. There&apos;s no refund for the current period.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="min-h-[44px]">Keep Pro</AlertDialogCancel>
                      <AlertDialogAction onClick={() => void handleCancel()} disabled={cancelling} className="min-h-[44px]">
                        {cancelling ? "Cancelling…" : "Yes, cancel at period end"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            ) : (
              <p>
                This Pro was set up without Razorpay checkout, so there&apos;s no subscription to cancel
                here — contact us if you need changes.
              </p>
            )}
          </div>
        )}

        {state.kind === "expired" && (
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {`Your Pro ended${state.periodEnd ? ` on ${fmtDate(state.periodEnd)}` : ""}. You're on the Free plan now — your shop and products are unchanged, and you can upgrade again below.`}
          </p>
        )}

        {state.kind === "cancelled" && (
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {`Your Pro subscription was cancelled${state.periodEnd ? ` — your last paid period ended ${fmtDate(state.periodEnd)}` : ""}. You're on the Free plan now, and you can upgrade again below.`}
          </p>
        )}

        {state.kind === "other" && (
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {`Your Pro subscription status is ${state.status}${state.periodEnd ? ` — current paid period ends ${fmtDate(state.periodEnd)}` : ""}. If something looks wrong, contact us and we'll check.`}
          </p>
        )}
      </section>

      {franchise && (
        <section className="rounded-xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">Franchise billing</h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {`Your franchise “${franchise.name}” is billed ₹99/month per outlet, one combined Razorpay bill — ${franchiseBillLine(franchise.outlets.length)}.`}
          </p>
          <dl className="mt-4 space-y-3">
            <div>
              <dt className="text-sm text-muted-foreground">Outlets</dt>
              <dd className="text-base font-medium">{`${franchise.outlets.length} outlet${franchise.outlets.length === 1 ? "" : "s"}`}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Combined bill</dt>
              <dd className="text-base font-medium">
                {franchise.billing.status === "active"
                  ? `Active${franchise.billing.periodEnd ? ` — paid through ${fmtDate(franchise.billing.periodEnd)}` : ""}`
                  : franchise.billing.status === "cancelled"
                    ? "Cancelled"
                    : "Not started"}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Your menu works free until you start the bill — starting it puts every outlet on Pro.
          </p>
          {franchise.billing.status === "active" ? (
            <Button
              variant="outline"
              onClick={() => cancelFranchiseBill.mutate()}
              disabled={cancelFranchiseBill.isPending}
              className="mt-4 min-h-[44px]"
            >
              {cancelFranchiseBill.isPending
                ? "Cancelling…"
                : "Cancel combined bill at cycle end"}
            </Button>
          ) : franchise.outlets.length === 0 ? (
            <p className="mt-4 text-base">
              <Link
                to="/dashboard/franchise"
                className="font-semibold text-primary underline-offset-2 hover:underline"
              >
                Add an outlet first →
              </Link>
            </p>
          ) : (
            <Button
              onClick={() => void startFranchiseBill()}
              data-testid="start-combined-bill"
              className="mt-4 min-h-[44px] w-full sm:w-auto"
            >
              {`Start combined bill — ₹${franchise.billing.amountInr.toLocaleString("en-IN")}/month`}
            </Button>
          )}
        </section>
      )}

      <ReferralCard username={acc.profile.username} />

      {state.kind !== "free" && (
        <section className="rounded-xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-bold">What happens when Pro ends</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-muted-foreground">
            <li>{`Your products and shop stay exactly as they are — nothing is ever deleted.`}</li>
            <li>If you have more than 5 products, they all stay live — you just can&apos;t add new ones until you&apos;re under the Free limit or back on Pro.</li>
            <li>Pro themes stop applying and your shop falls back to the Light theme (Light and Dark are free), and the &quot;Made with Izzy&quot; footer returns.</li>
            <li>Analytics goes back to the last 7 days.</li>
          </ul>
        </section>
      )}

      <section className="rounded-xl border bg-card p-5 sm:p-6">
        <h2 className="text-xl font-bold">Billing history</h2>
        {sub?.plan === "pro" ? (
          <>
            <dl className="mt-4 space-y-3">
              <div>
                <dt className="text-sm text-muted-foreground">Plan</dt>
                <dd className="text-base font-medium">izzy Pro</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Status</dt>
                <dd className="text-base font-medium">{stateLabel(state)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Amount</dt>
                <dd className="text-base font-medium">{sub.razorpay_subscription_id ? "₹99/month" : "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Current period end</dt>
                <dd className="text-base font-medium">{sub.current_period_end ? fmtDate(sub.current_period_end) : "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Subscription reference</dt>
                <dd className="break-all text-base font-medium">{sub.razorpay_subscription_id ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Last updated</dt>
                <dd className="text-base font-medium">{fmtDate(sub.updated_at)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              This is your current subscription record — izzy keeps one per shop. Each monthly charge is made
              by Razorpay, which emails your payment receipt; izzy doesn&apos;t generate invoices.
            </p>
          </>
        ) : (
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            No billing history yet — you&apos;re on the Free plan, and there&apos;s nothing to show until you upgrade.
          </p>
        )}
      </section>

      {isRow && !acc.isPro && (
        <p className="rounded-xl border p-3 text-base text-muted-foreground">Stripe checkout coming soon — Pro is $1/month. Razorpay checkout is for India only.</p>
      )}
      <div>
        <PricingCards
          region={region}
          freeCta={<Button variant="outline" disabled className="min-h-[52px] w-full rounded-xl text-base">{acc.isPro ? "Free plan" : "Current plan"}</Button>}
          proCta={acc.isPro
            ? <Button disabled className="min-h-[52px] w-full rounded-xl text-base">Current plan</Button>
            : isRow
              ? <Button disabled className="min-h-[52px] w-full rounded-xl text-lg">Stripe checkout coming soon</Button>
              : <Button onClick={() => void startProSubscription({ region, email: acc.user.email ?? null, onSuccess: () => void qc.invalidateQueries({ queryKey: ["account"] }) })} className="min-h-[52px] w-full rounded-xl text-lg">Upgrade ({proPriceLine(region)})</Button>}
        />
      </div>
    </div>
  );
}
