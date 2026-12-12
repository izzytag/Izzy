import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronRight, CreditCard, Plus, Store, Trash2, UtensilsCrossed } from "lucide-react";
import { accountQuery } from "@/lib/account";
import {
  addFranchiseOutlet,
  cancelFranchiseSubscription,
  createFranchise,
  createFranchiseOutlet,
  createFranchiseSubscription,
  franchiseDashboard,
  removeFranchiseOutlet,
  verifyFranchisePayment,
  type FranchiseDashboardData,
  type FranchiseOutletView,
} from "@/lib/franchise.functions";
import {
  franchiseBillLine,
  franchiseOutletStatus,
  franchiseOutletStatusLabel,
  startFranchiseSubscription,
  suggestOutletUsername,
  validateFranchiseName,
} from "@/lib/franchise";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DashboardLoading } from "@/components/DashboardLoading";

export const Route = createFileRoute("/_authenticated/dashboard/franchise")({
  pendingComponent: DashboardLoading,
  component: FranchiseDashboardPage,
});

type FranchiseView = Extract<FranchiseDashboardData, { available: true; franchise: object }>;

export function FranchiseDashboardPage() {
  const qc = useQueryClient();
  const { data: acc } = useSuspenseQuery(accountQuery);
  const { data, isPending } = useQuery({
    queryKey: ["franchise-dashboard"],
    queryFn: () => franchiseDashboard(),
  });

  function refresh() {
    void qc.invalidateQueries({ queryKey: ["franchise-dashboard"] });
  }

  if (isPending) return <DashboardLoading />;

  if (!data || !data.available) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Franchise</h1>
          <p className="mt-1 text-base text-muted-foreground">One menu, many outlets, one bill.</p>
        </div>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">Franchise is not set up yet</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            The franchise database update has not been applied yet. Once it is, you can create your
            franchise here, create or link outlets and publish one menu to all of them.
          </p>
        </section>
      </div>
    );
  }

  if (!data.franchise) {
    return (
      <CreateFranchiseForm
        prefillName={data.prefill.name}
        prefillCity={data.prefill.city}
        onCreated={refresh}
      />
    );
  }

  const view = data as FranchiseView;
  return (
    <FranchiseHome franchise={view.franchise} email={acc.user.email ?? null} onChanged={refresh} />
  );
}

function CreateFranchiseForm({
  prefillName,
  prefillCity,
  onCreated,
}: {
  prefillName: string;
  prefillCity: string;
  onCreated: () => void;
}) {
  const [name, setName] = useState(prefillName);
  const [city, setCity] = useState(prefillCity);

  const create = useMutation({
    mutationFn: (input: { name: string; city: string }) => createFranchise({ data: input }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success("Franchise created. Now add your first outlet.");
        onCreated();
      } else if ("unavailable" in result && result.unavailable) {
        toast.error("Franchise is not set up yet — the database update has not been applied.");
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not create the franchise. Please try again."),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validateFranchiseName(name);
    if (!validation.ok) return void toast.error(validation.error);
    create.mutate({ name: validation.value, city: city.trim() });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Franchise</h1>
        <p className="mt-1 text-base text-muted-foreground">One menu, many outlets, one bill.</p>
      </div>
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">Create your franchise</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Your head-office account. Create each outlet here — Izzy makes its menu page and QR — or
          link an outlet that already has an Izzy menu page, then publish one menu to all of them.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="franchise-name">Franchise name</Label>
            <Input
              id="franchise-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sunrise Foods"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="franchise-city">City</Label>
            <Input
              id="franchise-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Mumbai"
              autoComplete="off"
            />
          </div>
          <Button
            type="submit"
            disabled={create.isPending}
            className="min-h-[44px] w-full sm:w-auto"
          >
            {create.isPending ? "Creating…" : "Create franchise"}
          </Button>
        </form>
      </section>
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">How it works</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
          <li>
            Create each outlet here, or add one by its Izzy username — the outlet must already be a
            menu page to link it.
          </li>
          <li>
            Build one master menu under Menu items. Change a dish once, publish, and every outlet
            updates.
          </li>
          <li>
            One combined bill: ₹99 per outlet per month. While it is active, every outlet is on Pro.
          </li>
        </ol>
      </section>
    </div>
  );
}

function FranchiseHome({
  franchise,
  email,
  onChanged,
}: {
  franchise: FranchiseView["franchise"];
  email: string | null;
  onChanged: () => void;
}) {
  const billing = franchise.billing;
  const outletSectionRef = useRef<HTMLElement | null>(null);
  const outletUsernameRef = useRef<HTMLInputElement | null>(null);
  /** The outlet form sets this to focus its first field for the current mode. */
  const outletFocusRef = useRef<(() => void) | null>(null);

  // The big button in the bill card must take the owner to the add-outlet
  // form — it used to be a disabled button that did nothing on tap.
  function scrollToOutletForm() {
    outletSectionRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    // Focus after the scroll starts so the keyboard opens on phones.
    window.setTimeout(() => outletFocusRef.current?.(), 350);
  }
  const cancel = useMutation({
    mutationFn: () => cancelFranchiseSubscription({ data: { franchiseId: franchise.id } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(
          "Combined bill cancelled at cycle end — outlets stay on Pro until the paid-through date.",
        );
        onChanged();
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not cancel the bill. Please try again."),
  });

  async function startBilling() {
    await startFranchiseSubscription({
      franchiseId: franchise.id,
      franchiseName: franchise.name,
      email,
      deps: {
        createFranchiseSubscription: (input) => createFranchiseSubscription({ data: input }),
        verifyFranchisePayment: (input) => verifyFranchisePayment({ data: input }),
      },
      onSuccess: onChanged,
    });
  }

  return (
    <div className="space-y-6">
      {/* Franchise profile: the brand itself at the top of its
          home screen, then the one main action. */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{franchise.name}</h1>
        <p className="mt-1 text-base text-muted-foreground">
          {franchise.outlets.length} outlet{franchise.outlets.length === 1 ? "" : "s"}
          {franchise.city ? ` · ${franchise.city}` : ""}
        </p>
      </div>

      <Button
        type="button"
        onClick={scrollToOutletForm}
        data-testid="add-outlet"
        className="min-h-[56px] w-full rounded-full text-base font-semibold"
      >
        <Plus className="h-5 w-5" />{" "}
        Create a new outlet
      </Button>

      {/* Dishes are uploaded in one place — the master menu.
          Each outlet then picks which of them it serves. */}
      <section className="flex items-center gap-3 rounded-2xl border bg-card p-5">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 font-bold">
            <UtensilsCrossed className="h-5 w-5" /> Master menu
          </span>
          <span className="mt-1 block text-sm text-muted-foreground">
            {franchise.dishes.length} dish{franchise.dishes.length === 1 ? "" : "es"} · upload
            dishes here
          </span>
        </span>
        <Link
          to="/dashboard/products"
          className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#D2E823] px-4 text-sm font-semibold text-[#1E2330]"
        >
          Upload dishes
        </Link>
      </section>

      <OutletSection
        franchiseId={franchise.id}
        outlets={franchise.outlets}
        onChanged={onChanged}
        sectionRef={outletSectionRef}
        usernameRef={outletUsernameRef}
        focusRef={outletFocusRef}
      />

      <section className="rounded-xl border bg-card p-5">
        <h2 className="flex items-center gap-2 font-bold">
          <CreditCard className="h-5 w-5" />{" "}
          Combined bill
        </h2>
        <p className="mt-2 text-lg font-semibold">{franchiseBillLine(franchise.outlets.length)}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          One Razorpay payment for the whole franchise. While it is active, every linked outlet is
          on Pro — unlimited dishes. An outlet that already pays Pro on its own keeps its own
          subscription untouched.
        </p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Your menu is live and free until you start the bill — starting it puts every outlet on Pro.
        </p>
        {billing.status === "active" ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm">
              <Badge>Active</Badge>{" "}
              {billing.periodEnd
                ? `Paid through ${new Date(billing.periodEnd).toLocaleDateString("en-IN")}.`
                : ""}
            </p>
            <Button
              variant="outline"
              onClick={() => cancel.mutate()}
              disabled={cancel.isPending}
              className="min-h-[44px]"
            >
              {cancel.isPending ? "Cancelling…" : "Cancel combined bill at cycle end"}
            </Button>
          </div>
        ) : billing.status === "cancelled" ? (
          <p className="mt-3 text-sm">
            <Badge variant="secondary">Cancelled</Badge>{" "}
            The bill ended. Start it again below to put outlets back on Pro.
          </p>
        ) : null}
        {billing.status !== "active" &&
          (franchise.outlets.length === 0 ? (
            <Button
              type="button"
              onClick={scrollToOutletForm}
              data-testid="add-outlet-first"
              className="mt-3 min-h-[44px] w-full sm:w-auto"
            >
              Add an outlet first
            </Button>
          ) : (
            <Button
              onClick={() => void startBilling()}
              data-testid="start-combined-bill"
              className="mt-3 min-h-[44px] w-full sm:w-auto"
            >
              {`Start combined bill — ₹${billing.amountInr.toLocaleString("en-IN")}/month`}
            </Button>
          ))}
        <p className="mt-4 text-sm">
          <Link
            to="/dashboard/products"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            Manage master menu →
          </Link>
        </p>
      </section>

    </div>
  );
}

function OutletSection({
  franchiseId,
  outlets,
  onChanged,
  sectionRef,
  usernameRef,
  focusRef,
}: {
  franchiseId: string;
  outlets: FranchiseOutletView[];
  onChanged: () => void;
  sectionRef: React.RefObject<HTMLElement | null>;
  usernameRef: React.RefObject<HTMLInputElement | null>;
  focusRef: React.MutableRefObject<(() => void) | null>;
}) {
  const [mode, setMode] = useState<"create" | "link">("create");
  const [username, setUsername] = useState("");
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [landmark, setLandmark] = useState("");
  const [formError, setFormError] = useState("");
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // "Add outlet" jumps here: focus the first field of the mode
  // the owner is in — the name field when creating, the username
  // field when linking.
  useEffect(() => {
    focusRef.current = () => {
      const target = mode === "create" ? nameInputRef.current : usernameRef.current;
      target?.focus({ preventScroll: true });
    };
  }, [mode, focusRef, usernameRef]);

  function onNameChange(value: string) {
    setName(value);
    // A stale error (e.g. "already taken") must not sit under the
    // form while the owner is fixing the field that caused it.
    setFormError("");
    if (mode === "create" && !usernameTouched) {
      setUsername(suggestOutletUsername(value));
    }
  }

  function resetForm() {
    setUsername("");
    setUsernameTouched(false);
    setName("");
    setArea("");
    setLandmark("");
    setFormError("");
  }

  const create = useMutation({
    mutationFn: (input: { username: string; name: string; area: string; landmark: string }) =>
      createFranchiseOutlet({ data: { franchiseId, ...input } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success(
          result.menuPublished === false
            ? "Outlet created — its menu page and QR are ready. The master menu didn't publish yet — tap Publish menu to try again."
            : "Outlet created — its menu page and QR are ready, with your master menu on it.",
        );
        resetForm();
        onChanged();
      } else if ("unavailable" in result && result.unavailable) {
        const message = "Franchise is not set up yet — the database update has not been applied.";
        setFormError(message);
        toast.error(message);
      } else if ("error" in result) {
        setFormError(result.error);
        toast.error(result.error);
      }
    },
    onError: () => {
      const message = "Could not create the outlet. Please try again.";
      setFormError(message);
      toast.error(message);
    },
  });

  const add = useMutation({
    mutationFn: (input: { username: string; name: string; area: string; landmark: string }) =>
      addFranchiseOutlet({ data: { franchiseId, ...input } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success("Outlet linked. Publish the menu to put dishes on its page.");
        resetForm();
        onChanged();
      } else if ("unavailable" in result && result.unavailable) {
        const message = "Franchise is not set up yet — the database update has not been applied.";
        setFormError(message);
        toast.error(message);
      } else if ("error" in result) {
        setFormError(result.error);
        toast.error(result.error);
      }
    },
    onError: () => {
      const message = "Could not add the outlet. Please try again.";
      setFormError(message);
      toast.error(message);
    },
  });

  const remove = useMutation({
    mutationFn: (outletUserId: string) =>
      removeFranchiseOutlet({ data: { franchiseId, outletUserId } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success("Outlet removed. Its franchise dishes were taken off its page.");
        onChanged();
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not remove the outlet. Please try again."),
  });

  const submitting = mode === "create" ? create.isPending : add.isPending;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (mode === "create") {
      create.mutate({ username, name, area, landmark });
    } else {
      add.mutate({ username, name, area, landmark });
    }
  }

  return (
    <section id="outlets" className="space-y-3">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <Store className="h-5 w-5" />{" "}
        Your outlets
      </h2>
      {outlets.length === 0 ? (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          No outlets yet. Create one here — Izzy makes its menu page and QR for you — or link an
          outlet that already has an Izzy menu page.
        </p>
      ) : (
        <ul className="space-y-3">
          {outlets.map((outlet) => {
            const status = franchiseOutletStatus(outlet);
            return (
              <li
                key={outlet.outletUserId}
                className="flex items-center gap-1 rounded-2xl border bg-card pr-1"
              >
                {/* Each outlet is its own profile card. Tapping it
                    opens that outlet, where the owner picks which
                    master-menu dishes it serves. */}
                <Link
                  to="/dashboard/franchise/outlet/$outletUserId"
                  params={{ outletUserId: outlet.outletUserId }}
                  className="flex min-h-[72px] min-w-0 flex-1 items-center gap-3 rounded-2xl p-4"
                >
                  <span
                    aria-hidden
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#D2E823] text-lg font-bold text-[#1E2330]"
                  >
                    {outlet.name.trim()[0]?.toUpperCase() ?? "O"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-semibold">{outlet.name}</span>
                      {status === "live" ? (
                        <Badge className="shrink-0 bg-[#3E7C1F] text-white hover:bg-[#3E7C1F]">
                          Live
                        </Badge>
                      ) : null}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      izzytag.shop/{outlet.outletUsername} · {outlet.liveDishCount} dish
                      {outlet.liveDishCount === 1 ? "" : "es"}
                      {status === "live" ? "" : ` · ${franchiseOutletStatusLabel(status)}`}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${outlet.name}`}
                  onClick={() => remove.mutate(outlet.outletUserId)}
                  disabled={remove.isPending}
                  className="min-h-[44px] min-w-[44px] shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <div ref={sectionRef} className="scroll-mt-4 rounded-2xl border bg-card p-5">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Add outlet">
        <Button
          type="button"
          variant={mode === "create" ? "default" : "outline"}
          onClick={() => {
            setMode("create");
            setFormError("");
          }}
          className="min-h-[52px] text-base"
        >
          Create a new outlet
        </Button>
        <Button
          type="button"
          variant={mode === "link" ? "default" : "outline"}
          onClick={() => {
            setMode("link");
            setFormError("");
          }}
          className="min-h-[52px] text-base"
        >
          Link an existing page
        </Button>
      </div>
      <form className="mt-4 space-y-3 border-t pt-4" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          {mode === "create" ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="outlet-name">Outlet name</Label>
                <Input
                  id="outlet-name"
                  ref={nameInputRef}
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder="Shivaji Nagar"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="outlet-username">Page name</Label>
                <Input
                  id="outlet-username"
                  ref={usernameRef}
                  data-testid="outlet-username"
                  value={username}
                  onChange={(e) => {
                    setUsernameTouched(true);
                    setUsername(e.target.value);
                    setFormError("");
                  }}
                  placeholder="shivaji_nagar"
                  autoComplete="off"
                />
                <p className="text-sm text-muted-foreground">
                  Suggested from the outlet name — you can change it. This will be the outlet&apos;s
                  page: izzytag.shop/{username.trim() || "shivaji_nagar"}. The outlet is managed by
                  your franchise — it has no separate login.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="outlet-username">Outlet username</Label>
                <Input
                  id="outlet-username"
                  ref={usernameRef}
                  data-testid="outlet-username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setFormError("");
                  }}
                  placeholder="sunrise_bandra"
                  autoComplete="off"
                />
                <p className="text-sm text-muted-foreground">
                  Lowercase letters, numbers and _ only — no spaces or hyphens.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="outlet-name">Outlet name</Label>
                <Input
                  id="outlet-name"
                  ref={nameInputRef}
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder="Sunrise Foods — Shivaji Nagar"
                  autoComplete="off"
                />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="outlet-area">Area</Label>
            <Input
              id="outlet-area"
              value={area}
              onChange={(e) => {
                setArea(e.target.value);
                setFormError("");
              }}
              placeholder="Shivaji Nagar"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="outlet-landmark">Landmark</Label>
            <Input
              id="outlet-landmark"
              value={landmark}
              onChange={(e) => {
                setLandmark(e.target.value);
                setFormError("");
              }}
              placeholder="Near the main market"
              autoComplete="off"
            />
          </div>
        </div>
        {formError ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {formError}
          </p>
        ) : null}
        <Button type="submit" disabled={submitting} className="min-h-[44px] w-full sm:w-auto">
          <Plus className="h-4 w-4" />{" "}
          {submitting
            ? mode === "create"
              ? "Creating…"
              : "Linking…"
            : mode === "create"
              ? "Create outlet"
              : "Link outlet"}
        </Button>
      </form>
      </div>
    </section>
  );
}
