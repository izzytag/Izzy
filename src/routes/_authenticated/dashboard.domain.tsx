import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { accountQuery } from "@/lib/account";
import { DashboardLoading } from "@/components/DashboardLoading";
import { OwnDomainFlow } from "@/components/OwnDomainFlow";

export const Route = createFileRoute("/_authenticated/dashboard/domain")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(accountQuery);
  },
  pendingComponent: DashboardLoading,
  component: DomainPage,
});

/**
 * Own domain — preview prototype. Front-end flow only: no
 * purchase, no DNS change, no database write. Connection stays
 * manual done-for-you until owner demand is proven.
 */
function DomainPage() {
  const { data: acc } = useSuspenseQuery(accountQuery);
  const brand = acc.profile.display_name || acc.profile.username || "";
  return <OwnDomainFlow initialBrand={brand} />;
}
