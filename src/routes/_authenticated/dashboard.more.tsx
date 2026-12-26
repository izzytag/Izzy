import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CreditCard, Globe, Handshake, LifeBuoy, LogOut, QrCode, Settings } from "lucide-react";
import { accountQuery } from "@/lib/account";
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

  const items = [
    { to: "/dashboard/qr" as const, label: "QR", icon: QrCode },
    { to: "/dashboard/upgrade" as const, label: "Plan", icon: CreditCard },
    { to: "/dashboard/partner" as const, label: "Partner", icon: Handshake },
    { to: "/dashboard/domain" as const, label: "Own domain", icon: Globe },
    { to: "/dashboard/settings" as const, label: "Settings", icon: Settings },
    { to: "/dashboard/support" as const, label: "Help", icon: LifeBuoy },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold sm:text-3xl">More</h1>

      <section className="rounded-xl border bg-card">
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="flex min-h-[56px] items-center gap-3 px-5 py-3 transition hover:bg-muted/60"
              >
                <item.icon className="h-5 w-5 shrink-0 text-muted-foreground" />
<span className="min-w-0 flex-1 font-semibold">{item.label}</span>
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
