import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BarChart3,
  Building2,
  CreditCard,
  Handshake,
  LifeBuoy,
  LogOut,
  QrCode,
  Settings,
} from "lucide-react";
import { accountQuery } from "@/lib/account";
import { franchiseDashboard } from "@/lib/franchise.functions";
import { proPriceLine } from "@/lib/billing";
import { useRegion } from "@/lib/useRegion";
import { ReferralCard } from "@/components/ReferralCard";
import { DashboardLoading } from "@/components/DashboardLoading";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/_authenticated/dashboard/more")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(accountQuery);
  },
  pendingComponent: DashboardLoading,
  component: MorePage,
});

/**
 * More — a plain list. Everything that is not a main tab lives
 * here: QR, Plan & billing, Partner, Settings, Help. For
 * multiple-restaurant owners (Home / Menu / Preview / More)
 * the Franchise entry is dropped — Home already is their
 * outlet list. Existing pages keep their routes; this page
 * only links to them. Refer a seller sits at the bottom.
 */
function MorePage() {
  const region = useRegion();
  const navigate = useNavigate();
  const qc = useQueryClient();
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  const { data: acc } = useSuspenseQuery(accountQuery);
  const p = acc.profile;
  const { data: franchiseData } = useQuery({
    queryKey: ["franchise-dashboard"],
    queryFn: () => franchiseDashboard(),
    retry: false,
  });
  const isFranchiseOwner = franchiseData?.available === true && !!franchiseData.franchise;

  const items = [
    { to: "/dashboard/analytics" as const, label: "Views & taps", hint: "How many people saw your page and tapped items", icon: BarChart3 },
    { to: "/dashboard/qr" as const, label: "QR code", hint: "Print it for your counter or packaging", icon: QrCode },
    {
      to: "/dashboard/upgrade" as const,
      label: "Plan & billing",
      hint: isFranchiseOwner
        ? "One combined bill — ₹99/month per outlet"
        : acc.isPro
          ? `Pro — ${proPriceLine(region)}`
          : `Free $0 · Pro ${proPriceLine(region)}`,
      icon: CreditCard,
    },
    {
      to: "/dashboard/partner" as const,
      label: "Izzy Partner",
      hint: "Bring restaurants and shops, earn every month",
      icon: Handshake,
    },
    {
      to: "/dashboard/franchise" as const,
      label: "Franchise",
      hint: "One menu, many outlets, one bill",
      icon: Building2,
    },
    {
      to: "/dashboard/settings" as const,
      label: "Settings",
      hint: "Account and page settings",
      icon: Settings,
    },
    { to: "/dashboard/support" as const, label: "Help", hint: "Contact support", icon: LifeBuoy },
  ].filter((item) => !(isFranchiseOwner && item.to === "/dashboard/franchise"));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">More</h1>
        <p className="mt-1 text-base text-muted-foreground">
          {isFranchiseOwner
            ? "QR, plan and billing, partner and settings — in one list."
            : "Everything else for your page, in one list."}
        </p>
      </div>

      <section className="rounded-xl border bg-card">
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="flex min-h-[56px] items-center gap-3 px-5 py-3 transition hover:bg-muted/60"
              >
                <item.icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{item.label}</span>
                  <span className="block text-sm leading-snug text-muted-foreground">{item.hint}</span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ReferralCard username={p.username} />

      <button
        type="button"
        onClick={() => void signOut()}
        className="flex min-h-[52px] w-full items-center gap-3 rounded-xl border bg-card px-5 text-base font-semibold transition hover:bg-muted/60"
      >
        <LogOut className="h-5 w-5 shrink-0 text-muted-foreground" /> Log out
      </button>
    </div>
  );
}
