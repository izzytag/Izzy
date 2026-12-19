import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Building2, Pencil, Plus, Store, Trash2, X } from "lucide-react";
import { accountQuery } from "@/lib/account";
import {
  addFranchiseOutlet,
  createFranchise,
  createFranchiseOutlet,
  franchiseDashboard,
  removeFranchiseOutlet,
  setFranchiseOutletLive,
  type FranchiseDashboardData,
  type FranchiseOutletView,
} from "@/lib/franchise.functions";
import {
  franchiseOutletStatus,
  franchiseOutletStatusLabel,
  suggestOutletUsername,
  validateFranchiseName,
} from "@/lib/franchise";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DashboardLoading } from "@/components/DashboardLoading";
import { visibleTag } from "@/lib/profile-identity";

export const Route = createFileRoute("/_authenticated/dashboard/franchise")({
  // Profile "Add a new outlet" lands here with the pop-up open.
  validateSearch: (search: Record<string, unknown>): { addOutlet?: boolean } => ({
    addOutlet: search.addOutlet === true || search.addOutlet === "true" ? true : undefined,
  }),
  pendingComponent: DashboardLoading,
  component: FranchiseDashboardPage,
});

type FranchiseView = Extract<FranchiseDashboardData, { available: true; franchise: object }>;

export function FranchiseDashboardPage() {
  // This route is the PARENT of the outlet edit route
  // (/dashboard/franchise/outlet/$outletUserId). Without
  // rendering <Outlet /> for child paths, tapping Edit on an
  // outlet card changed the URL but the edit screen never
  // appeared — Home stayed on screen (Mukesh, 2026-12-13).
  const { pathname, searchStr } = useLocation();
  const addOutlet = /(?:^|[?&])addOutlet=(?:true|1)(?:&|$)/.test(searchStr ?? "");
  const qc = useQueryClient();
  const { data: acc } = useSuspenseQuery(accountQuery);
  const { data, isPending } = useQuery({
    queryKey: ["franchise-dashboard"],
    queryFn: () => franchiseDashboard(),
  });

  function refresh() {
    void qc.invalidateQueries({ queryKey: ["franchise-dashboard"] });
  }

  if (pathname.startsWith("/dashboard/franchise/outlet/")) return <Outlet />;

  if (isPending) return <DashboardLoading />;

  if (!data || !data.available) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Multiple Restaurants</h1>
          <p className="mt-1 text-base text-muted-foreground">
            One brand, many outlets, one dashboard, one bill.
          </p>
        </div>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-bold">Multiple restaurants are not set up yet</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            The database update has not been applied yet. Once it is, you can add your main brand
            here, create or link outlets and publish one menu to all of them.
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
  void acc;
  return (
    <FranchiseHome franchise={view.franchise} onChanged={refresh} autoOpenAdd={!!addOutlet}  logoUrl={acc?.profile?.avatar_url} tag={visibleTag(acc?.profile?.category, (acc?.profile?.socials as Record<string, string> | null) ?? null)} />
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
        toast.success("Brand created. Now add your first outlet.");
        onCreated();
      } else if ("unavailable" in result && result.unavailable) {
        toast.error(
          "Multiple restaurants are not set up yet — the database update has not been applied.",
        );
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not create the brand. Please try again."),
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
        <h1 className="text-2xl font-bold sm:text-3xl">Multiple Restaurants</h1>
        <p className="mt-1 text-base text-muted-foreground">
          One brand, many outlets, one dashboard, one bill.
        </p>
      </div>
      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-bold">Add your main brand</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Start with your main brand name, then add your first outlet. Izzy makes each outlet&apos;s
          menu page and QR. Add new outlets anytime from this home page, and manage every
          outlet&apos;s menu separately from one dashboard.
        </p>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="franchise-name">Main brand name</Label>
            <Input
              id="franchise-name"
              enterKeyHint="next"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sunrise Foods"
              autoComplete="off"
              autoCapitalize="words"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="franchise-city">City</Label>
            <Input
              id="franchise-city"
              enterKeyHint="done"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Mumbai"
              autoComplete="off"
              autoCapitalize="words"
            />
          </div>
          <Button
            type="submit"
            disabled={create.isPending}
            className="min-h-[44px] w-full sm:w-auto"
          >
            {create.isPending ? "Creating…" : "Create brand"}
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
            Build one shared menu under Master menu — create dishes or upload photos in bulk.
            Preview, publish, and every outlet updates. Then manage each outlet&apos;s menu
            separately from that outlet.
          </li>
          <li>
            One combined bill: ₹99 per outlet per month. While it is active, every outlet is on Pro.
          </li>
        </ol>
      </section>
    </div>
  );
}

/**
 * Home (Mukesh Home spec, 2026-12-13): remove the other
 * cards. Home is only the brand header, "+ Add a new outlet"
 * (opens a pop-up) and the outlet cards. Menu management is
 * the Menu tab, look redesign is the Preview tab, and the
 * combined bill is More > Plan & billing.
 */
function FranchiseHome({
  franchise,
  onChanged,
  autoOpenAdd = false,
  logoUrl,
  tag,
}: {
  franchise: FranchiseView["franchise"];
  onChanged: () => void;
  autoOpenAdd?: boolean;
  logoUrl?: string | null;
  tag?: string | null;
}) {
  const [addOpen, setAddOpen] = useState(autoOpenAdd);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-3 text-2xl font-bold sm:text-3xl">
          {logoUrl ? (
            <img src={logoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
          ) : (
            <Building2 className="h-6 w-6 shrink-0" />
          )}
          <span className="min-w-0 break-words">{franchise.name}</span>
          {tag && (
            <span className="inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em]">
              {tag}
            </span>
          )}
        </h1>
        <p className="mt-1 text-base text-muted-foreground">
          {franchise.city ? `${franchise.city} · ` : ""}
          {franchise.outlets.length} outlet{franchise.outlets.length === 1 ? "" : "s"}
        </p>
      </div>

      <Button
        type="button"
        onClick={() => setAddOpen(true)}
        data-testid="add-outlet"
        className="min-h-[52px] w-full text-base font-semibold sm:w-auto"
      >
        <Plus className="h-5 w-5" /> Add a new outlet
      </Button>

      <OutletList franchiseId={franchise.id} outlets={franchise.outlets} onChanged={onChanged} />

      <AddOutletPopup
        open={addOpen}
        onOpenChange={setAddOpen}
        franchiseId={franchise.id}
        franchiseName={franchise.name}
        city={franchise.city}
        onChanged={onChanged}
      />
    </div>
  );
}

function OutletList({
  franchiseId,
  outlets,
  onChanged,
}: {
  franchiseId: string;
  outlets: FranchiseOutletView[];
  onChanged: () => void;
}) {
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  // Optimistic Live state per outlet while the save is in flight.
  const [liveOverride, setLiveOverride] = useState<Record<string, boolean>>({});

  const remove = useMutation({
    mutationFn: (outletUserId: string) =>
      removeFranchiseOutlet({ data: { franchiseId, outletUserId } }),
    onSuccess: (result) => {
      if (result.ok) {
        toast.success("Outlet deleted from this brand. Its shared dishes were taken off its page.");
        setConfirmingDeleteId(null);
        onChanged();
      } else if ("error" in result) {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Could not remove the outlet. Please try again."),
  });

  const setLive = useMutation({
    mutationFn: (input: { outletUserId: string; live: boolean }) =>
      setFranchiseOutletLive({ data: { franchiseId, ...input } }),
    onSuccess: (result, input) => {
      if (result.ok) {
        toast.success(
          input.live
            ? "Outlet is Live — customers can save their order again."
            : "Outlet paused — customers see the menu, ordering is paused.",
        );
        onChanged();
      } else if ("error" in result) {
        setLiveOverride((prev) => ({ ...prev, [input.outletUserId]: !input.live }));
        toast.error(result.error);
      }
    },
    onError: (_e, input) => {
      setLiveOverride((prev) => ({ ...prev, [input.outletUserId]: !input.live }));
      toast.error("Could not change the Live setting. Please try again.");
    },
  });

  return (
    <section aria-label="Outlets">
      <h2 className="flex items-center gap-2 font-bold">
        <Store className="h-5 w-5" /> Outlets
      </h2>
      {outlets.length === 0 ? (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          No outlets yet. Tap Add a new outlet — Izzy makes its menu page and QR for you.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {outlets.map((outlet) => {
            const status = franchiseOutletStatus(outlet);
            const live = liveOverride[outlet.outletUserId] ?? outlet.live !== false;
            return (
              <li
                key={outlet.outletUserId}
                className="flex flex-col rounded-2xl border bg-card p-4"
              >
                <div className="flex min-h-[56px] items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <Link
                      to="/dashboard/franchise/outlet/$outletUserId"
                      params={{ outletUserId: outlet.outletUserId }}
                      className="line-clamp-2 min-h-[44px] break-words py-2.5 font-semibold underline-offset-2 hover:underline"
                    >
                      {outlet.name} · @{outlet.outletUsername}
                    </Link>
                    <span className="block break-words text-sm text-muted-foreground">
                      {outlet.area}
                      {outlet.landmark ? ` · ${outlet.landmark}` : ""} · {outlet.liveDishCount}{" "}
                      shared dish{outlet.liveDishCount === 1 ? "" : "es"} ·{" "}
                      {franchiseOutletStatusLabel(status)}
                      {outlet.publicLive === false
                        ? " · Link locked — Pro ₹99/month for this outlet makes it live"
                        : outlet.pro
                          ? " · Pro — all dishes live"
                          : " · Free live link — customers see first 5 dishes"}
                    </span>
                  </span>
                  {/* Live toggle (Mukesh 2026-12-13): green dot +
                      "Live" when on; off pauses ordering on this
                      outlet's page only. */}
                  <label className="flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2">
                    <span
                      aria-hidden
                      className={`h-2.5 w-2.5 rounded-full ${live ? "bg-green-500" : "bg-muted-foreground/40"}`}
                    />
                    <span className="text-sm font-semibold">{live ? "Live" : "Paused"}</span>
                    <Switch
                      checked={live}
                      disabled={setLive.isPending}
                      aria-label={`Live toggle for ${outlet.name}`}
                      onCheckedChange={(next) => {
                        setLiveOverride((prev) => ({ ...prev, [outlet.outletUserId]: next }));
                        setLive.mutate({ outletUserId: outlet.outletUserId, live: next });
                      }}
                    />
                  </label>
                </div>
                {/* Edit and Delete at the BOTTOM of the outlet card. */}
                <div className="mt-4 grid grid-cols-2 gap-2 border-t pt-3">
                  <Button asChild className="min-h-[48px] px-4 text-base font-semibold">
                    <Link
                      to="/dashboard/franchise/outlet/$outletUserId"
                      params={{ outletUserId: outlet.outletUserId }}
                      aria-label={`Edit ${outlet.name}`}
                    >
                      <Pencil className="h-4 w-4" /> Edit
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={`Delete ${outlet.name}`}
                    aria-expanded={confirmingDeleteId === outlet.outletUserId}
                    onClick={() =>
                      setConfirmingDeleteId(
                        confirmingDeleteId === outlet.outletUserId ? null : outlet.outletUserId,
                      )
                    }
                    disabled={remove.isPending}
                    className="min-h-[48px] px-4 text-base font-semibold text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" /> Delete
                  </Button>
                </div>
                {confirmingDeleteId === outlet.outletUserId && (
                  <div
                    role="alertdialog"
                    aria-label={`Delete ${outlet.name}?`}
                    className="mt-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4"
                  >
                    <p className="font-semibold">Delete {outlet.name} from this brand?</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      The outlet leaves this brand and the shared menu dishes come off its page
                      (izzytag.shop/{outlet.outletUsername}). Dishes that belong to this outlet
                      only stay on its page. The combined bill drops by ₹99/month. This cannot be
                      undone from here — you would add the outlet again to bring it back.
                    </p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(outlet.outletUserId)}
                        className="min-h-[44px] w-full sm:w-auto"
                      >
                        {remove.isPending ? "Deleting…" : `Yes, delete ${outlet.name}`}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={remove.isPending}
                        onClick={() => setConfirmingDeleteId(null)}
                        className="min-h-[44px] w-full sm:w-auto"
                      >
                        Keep this outlet
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * Add a new outlet pop-up (Mukesh 2026-12-13): tapping
 * "+ Add a new outlet" on Home opens this pop-up — create a
 * new outlet or link an existing page. Create button stays
 * pinned at the pop-up bottom; errors clear on edit; a taken
 * page name shows the concrete alternative from the server.
 */
function AddOutletPopup({
  open,
  onOpenChange,
  franchiseId,
  franchiseName,
  city,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  franchiseId: string;
  franchiseName: string;
  city: string;
  onChanged: () => void;
}) {
  const [mode, setMode] = useState<"create" | "link">("create");
  const [username, setUsername] = useState("");
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [landmark, setLandmark] = useState("");
  const [formError, setFormError] = useState("");
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  function onNameChange(value: string) {
    setName(value);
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
    setMode("create");
  }

  function handleResult(
    result: { ok: true; menuPublished?: boolean } | { ok: false; error?: string; unavailable?: boolean },
    successMessage: string,
  ) {
    if (result.ok) {
      toast.success(
        result.menuPublished === false
          ? "Outlet created — its menu page and QR are ready. The master menu didn't publish yet — tap Publish menu to try again."
          : successMessage,
      );
      resetForm();
      onOpenChange(false);
      onChanged();
    } else if (result.unavailable) {
      const message = "Franchise is not set up yet — the database update has not been applied.";
      setFormError(message);
      toast.error(message);
    } else if (result.error) {
      setFormError(result.error);
      toast.error(result.error);
    }
  }

  const create = useMutation({
    mutationFn: (input: { username: string; name: string; area: string; landmark: string }) =>
      createFranchiseOutlet({ data: { franchiseId, ...input } }),
    onSuccess: (result) =>
      handleResult(
        result,
        "Outlet created — its menu page and QR are ready, with your master menu on it.",
      ),
    onError: () => {
      const message = "Could not create the outlet. Please try again.";
      setFormError(message);
      toast.error(message);
    },
  });

  const add = useMutation({
    mutationFn: (input: { username: string; name: string; area: string; landmark: string }) =>
      addFranchiseOutlet({ data: { franchiseId, ...input } }),
    onSuccess: (result) =>
      handleResult(result, "Outlet linked. Publish the menu to put dishes on its page."),
    onError: () => {
      const message = "Could not add the outlet. Please try again.";
      setFormError(message);
      toast.error(message);
    },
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
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm();
        onOpenChange(next);
      }}
    >
      <DialogContent className="flex max-h-[90dvh] flex-col">
        <DialogHeader>
          <DialogTitle>Add a new outlet</DialogTitle>
        </DialogHeader>
        <p className="-mt-2 text-sm leading-relaxed text-muted-foreground">
          Each outlet gets its own menu page and QR under {franchiseName}
          {city ? ` · ${city}` : ""}.
        </p>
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
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {mode === "create" ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="outlet-name">Outlet name</Label>
                  <Input
                    id="outlet-name"
                    enterKeyHint="next"
                    ref={nameInputRef}
                    value={name}
                    onChange={(e) => onNameChange(e.target.value)}
                    placeholder="Shivaji Nagar"
                    autoComplete="off"
                    autoCapitalize="words"
                    autoFocus
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="outlet-username">Page name</Label>
                  <Input
                    id="outlet-username"
                    enterKeyHint="next"
                    data-testid="outlet-username"
                    value={username}
                    onChange={(e) => {
                      setUsernameTouched(true);
                      setUsername(e.target.value);
                      setFormError("");
                    }}
                    placeholder="shivaji_nagar"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                  <p className="text-sm text-muted-foreground">
                    Suggested from the outlet name — you can change it. This will be the
                    outlet&apos;s page: izzytag.shop/{username.trim() || "shivaji_nagar"}. The
                    outlet is managed by your franchise — it has no separate login.
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="outlet-username">Outlet username</Label>
                  <Input
                    id="outlet-username"
                    enterKeyHint="next"
                    data-testid="outlet-username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setFormError("");
                    }}
                    placeholder="sunrise_bandra"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus
                  />
                  <p className="text-sm text-muted-foreground">
                    Only an outlet page created by your franchise can be linked here — for
                    example, one you removed earlier. A page owned by someone else cannot be
                    added.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="outlet-name">Outlet name</Label>
                  <Input
                    id="outlet-name"
                    enterKeyHint="next"
                    ref={nameInputRef}
                    value={name}
                    onChange={(e) => onNameChange(e.target.value)}
                    placeholder="Sunrise Foods — Shivaji Nagar"
                    autoComplete="off"
                    autoCapitalize="words"
                  />
                </div>
              </>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="outlet-area">Area</Label>
              <Input
                id="outlet-area"
                enterKeyHint="next"
                value={area}
                onChange={(e) => {
                  setArea(e.target.value);
                  setFormError("");
                }}
                placeholder="Shivaji Nagar"
                autoComplete="off"
                autoCapitalize="words"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="outlet-landmark">Landmark</Label>
              <Input
                id="outlet-landmark"
                enterKeyHint="done"
                value={landmark}
                onChange={(e) => {
                  setLandmark(e.target.value);
                  setFormError("");
                }}
                placeholder="Near the main market"
                autoComplete="off"
                autoCapitalize="words"
              />
            </div>
            {city ? (
              <div className="space-y-1.5">
                <Label htmlFor="outlet-city">City</Label>
                <Input id="outlet-city" value={city} readOnly aria-readonly="true" />
              </div>
            ) : null}
            {formError ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {formError}
              </p>
            ) : null}
          </div>
          <DialogFooter className="flex-row gap-2 border-t pt-3">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => {
                resetForm();
                onOpenChange(false);
              }}
              className="min-h-[52px] flex-1 text-base font-semibold"
            >
              <X className="h-4 w-4" /> Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="min-h-[52px] flex-1 text-base font-semibold"
            >
              <Plus className="h-4 w-4" />{" "}
              {submitting
                ? mode === "create"
                  ? "Creating…"
                  : "Linking…"
                : mode === "create"
                  ? "Create outlet"
                  : "Link outlet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
