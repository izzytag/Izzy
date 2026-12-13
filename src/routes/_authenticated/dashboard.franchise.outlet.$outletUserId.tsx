import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { accountQuery } from "@/lib/account";
import { franchiseOutletDetail } from "@/lib/franchise.functions";
import { FranchiseOutletView } from "@/components/FranchiseOutletView";
import { DashboardLoading } from "@/components/DashboardLoading";
import { Button } from "@/components/ui/button";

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
  const { data: acc } = useSuspenseQuery(accountQuery);
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["franchise-outlet-detail", outletUserId],
    queryFn: () => franchiseOutletDetail({ data: { outletUserId } }),
    // Fail fast with a Retry button instead of React Query's
    // default 3 retries with backoff — on a phone that read as
    // "Edit takes too much time to load" (Mukesh, 2026-12-13).
    retry: false,
  });

  function refresh() {
    void qc.invalidateQueries({ queryKey: ["franchise-outlet-detail", outletUserId] });
    void qc.invalidateQueries({ queryKey: ["franchise-dashboard"] });
  }

  if (isPending) return <DashboardLoading />;

  // A failed load is NOT "database update not applied" — that
  // false message hid a server crash on Edit (Mukesh,
  // 2026-12-13). Show an honest error with a way back in.
  if (isError) {
    return (
      <div className="space-y-6">
        <p className="text-sm">
          <Link
            to="/dashboard/franchise"
            className="inline-flex min-h-[44px] items-center font-semibold text-primary underline-offset-2 hover:underline"
          >
            ← All outlets
          </Link>
        </p>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">Could not load this outlet</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Something went wrong while loading. Your outlet and menu are safe — please try again.
          </p>
          <Button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="mt-4 min-h-[48px] w-full text-base font-semibold sm:w-auto"
          >
            {isFetching ? "Trying again…" : "Try again"}
          </Button>
        </section>
      </div>
    );
  }

  if (!data || !data.available) {
    return (
      <div className="space-y-6">
        <p className="text-sm">
          <Link
            to="/dashboard/franchise"
            className="inline-flex min-h-[44px] items-center font-semibold text-primary underline-offset-2 hover:underline"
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
            className="inline-flex min-h-[44px] items-center font-semibold text-primary underline-offset-2 hover:underline"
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

  return (
    <FranchiseOutletView outlet={data.outlet} ownerUserId={acc.user.id} onChanged={refresh} />
  );
}
