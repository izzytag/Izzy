import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { franchiseOutletDetail } from "@/lib/franchise.functions";
import { FranchiseOutletView } from "@/components/FranchiseOutletView";
import { DashboardLoading } from "@/components/DashboardLoading";

export const Route = createFileRoute("/_authenticated/dashboard/franchise/outlet/$outletUserId")({
  pendingComponent: DashboardLoading,
  component: FranchiseOutletRoutePage,
});

function FranchiseOutletRoutePage() {
  const { outletUserId } = Route.useParams();
  return <FranchiseOutletDetailPage outletUserId={outletUserId} />;
}

/** Inner page, exported for tests: takes the outlet id as a prop instead of reading the router. */
export function FranchiseOutletDetailPage({ outletUserId }: { outletUserId: string }) {
  const qc = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ["franchise-outlet-detail", outletUserId],
    queryFn: () => franchiseOutletDetail({ data: { outletUserId } }),
  });

  function refresh() {
    void qc.invalidateQueries({ queryKey: ["franchise-outlet-detail", outletUserId] });
    void qc.invalidateQueries({ queryKey: ["franchise-dashboard"] });
  }

  if (isPending) return <DashboardLoading />;

  if (!data || !data.available) {
    return (
      <div className="space-y-6">
        <p className="text-sm">
          <Link
            to="/dashboard/franchise"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            ← All outlets
          </Link>
        </p>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">Outlet is not set up yet</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            The franchise database update has not been applied yet. Once it is, you can manage each
            outlet from here.
          </p>
        </section>
      </div>
    );
  }

  if (!data.outlet) {
    return (
      <div className="space-y-6">
        <p className="text-sm">
          <Link
            to="/dashboard/franchise"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            ← All outlets
          </Link>
        </p>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">That outlet was not found</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            It may have been removed from your franchise. Go back to your outlets and pick another
            one.
          </p>
        </section>
      </div>
    );
  }

  return <FranchiseOutletView outlet={data.outlet} onChanged={refresh} />;
}
