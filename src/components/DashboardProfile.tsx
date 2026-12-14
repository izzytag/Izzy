import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CreditCard,
  Handshake,
  LifeBuoy,
  LogOut,
  Plus,
  QrCode,
  Settings,
  Camera,
  Trash2,
} from "lucide-react";
import { removeFranchiseOutlet, updateFranchise } from "@/lib/franchise.functions";
import { supabase } from "@/integrations/supabase/client";
import { businessCategoriesFor } from "@/lib/categories";
import { photoUploadMeta, processCataloguePhoto } from "@/lib/catalogue";
import {
  showCategoryTabsOf,
  showTagOf,
  withShowCategoryTabs,
  withShowTag,
} from "@/lib/profile-identity";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type DashboardProfileFranchise = {
  id: string;
  name: string;
  city: string;
  outlets: { outletUserId: string; name: string; outletUsername: string }[];
};

/**
 * Dashboard profile (Mukesh, 2026-12-13): the mobile header's
 * top-right hamburger is replaced by the profile. Tapping it
 * opens the profile — brand, city, account — where the owner
 * can add a new outlet or remove an outlet, plus every action
 * the old hamburger held (QR code, Settings, Help, Log out)
 * and Plan & billing / Partner.
 */
export function DashboardProfile({
  name,
  avatarUrl,
  username,
  email,
  accountType,
  isPro,
  franchise,
  userId,
  category,
  socials,
  shopType = "menu",
  onSignOut,
  onChanged,
}: {
  name: string;
  avatarUrl?: string | null;
  userId?: string;
  category?: string | null;
  socials?: Record<string, string> | null;
  shopType?: "shop" | "menu";
  username?: string | null;
  email?: string | null;
  accountType: string;
  isPro: boolean;
  franchise: DashboardProfileFranchise | null;
  onSignOut: () => void;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const displayName = franchise?.name || name;
  // Business identity (Mukesh, 2026-12-13): logo, business
  // name and tag (Restaurant / Cafe …) with a Show tag switch,
  // editable here in Profile. Explicit Save only; on failure
  // the fields roll back to the saved values — never a false
  // "saved" message.
  const [bizName, setBizName] = useState(displayName);
  const [tag, setTag] = useState(category ?? "");
  const [showTag, setShowTag] = useState(showTagOf(socials));
  const [showCategoryTabs, setShowCategoryTabs] = useState(showCategoryTabsOf(socials));
  const [logo, setLogo] = useState<string | null>(avatarUrl ?? null);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [savingIdentity, setSavingIdentity] = useState(false);
  const logoFileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      setBizName(displayName);
      setTag(category ?? "");
      setShowTag(showTagOf(socials));
      setShowCategoryTabs(showCategoryTabsOf(socials));
      setLogo(avatarUrl ?? null);
      setIdentityError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function pickLogo(f: File) {
    if (!userId) return;
    try {
      const processed = await processCataloguePhoto(f);
      const meta = photoUploadMeta(processed);
      const path = `${userId}/avatar-${Date.now()}.${meta.ext}`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(path, processed, { upsert: true, contentType: meta.contentType });
      if (error) throw error;
      const { data: signed } = await supabase.storage
        .from("avatars")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (!signed) throw new Error("Could not read the uploaded logo.");
      setLogo(signed.signedUrl);
      setIdentityError(null);
    } catch (e) {
      setIdentityError(
        e instanceof Error ? e.message : "Could not upload the logo. Please try again.",
      );
    }
  }

  async function saveIdentity() {
    const cleanName = bizName.trim().replace(/\s+/g, " ").slice(0, 60);
    if (cleanName.length < 2) {
      setIdentityError("Please enter your business name.");
      return;
    }
    if (!userId) {
      setIdentityError("Could not save. Please sign in again.");
      return;
    }
    setSavingIdentity(true);
    setIdentityError(null);
    try {
      if (franchise) {
        const result = await updateFranchise({
          data: { franchiseId: franchise.id, name: cleanName, city: franchise.city },
        });
        if (!result.ok) throw new Error("error" in result ? result.error : "Could not save.");
      }
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: cleanName,
          category: tag || null,
          avatar_url: logo,
          socials: withShowCategoryTabs(withShowTag(socials, showTag), showCategoryTabs),
        })
        .eq("id", userId);
      if (error) throw error;
      setBizName(cleanName);
      toast.success("Business profile saved.");
      onChanged();
    } catch (e) {
      // Roll back to the saved values — no false saved state.
      setBizName(displayName);
      setTag(category ?? "");
      setShowTag(showTagOf(socials));
      setShowCategoryTabs(showCategoryTabsOf(socials));
      setLogo(avatarUrl ?? null);
      setIdentityError(
        e instanceof Error
          ? e.message
          : e && typeof e === "object" && "message" in e
            ? String((e as { message: unknown }).message)
            : "Could not save your business profile. Please try again.",
      );
    } finally {
      setSavingIdentity(false);
    }
  }

  const remove = useMutation({
    mutationFn: (outletUserId: string) =>
      removeFranchiseOutlet({ data: { franchiseId: franchise!.id, outletUserId } }),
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

  const actions = [
    { to: "/dashboard/qr", label: "QR Code", icon: QrCode },
    { to: "/dashboard/upgrade", label: "Plan & billing", icon: CreditCard },
    { to: "/dashboard/partner", label: "Partner", icon: Handshake },
    { to: "/dashboard/settings", label: "Settings", icon: Settings },
    { to: "/dashboard/support", label: "Help / Support", icon: LifeBuoy },
  ] as const;

  return (
    <>
      <button
        type="button"
        aria-label="Profile"
        onClick={() => setOpen(true)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-muted"
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-base font-bold text-primary">
            {displayName[0]?.toUpperCase() ?? "I"}
          </span>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Profile</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col items-center gap-3 pt-2 text-center">
            {logo ? (
              <img src={logo} alt="" className="h-20 w-20 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary-soft text-2xl font-bold text-primary">
                {displayName[0]?.toUpperCase() ?? "I"}
              </span>
            )}
            <div className="min-w-0">
              <p className="flex flex-wrap items-center justify-center gap-2 text-2xl font-extrabold leading-tight tracking-tight">
                <span className="break-words">{displayName}</span>
                <Badge variant={isPro ? "default" : "secondary"}>{isPro ? "Pro" : "Free"}</Badge>
              </p>
              {showTag && tag && (
                <p className="mt-1">
                  <span className="inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em]">
                    {tag}
                  </span>
                </p>
              )}
              <p className="break-words text-sm text-muted-foreground">
                {franchise?.city ? `${franchise.city} · ` : ""}
                {accountType}
                {username ? ` · @${username}` : ""}
              </p>
              {email && <p className="break-words text-sm text-muted-foreground">{email}</p>}
            </div>
          </div>

          <section aria-label="Business identity" className="space-y-4 rounded-3xl border border-black/5 bg-card p-4 shadow-[0_6px_24px_rgba(30,35,48,0.06)]">
            <div>
              <h3 className="font-bold">Business logo, name and tag</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Same profile for Shop, Single and Multiple. Shown at the top of your page.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                aria-label="Upload business logo"
                onClick={() => logoFileRef.current?.click()}
                className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-muted"
              >
                {logo ? (
                  <img src={logo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-2xl font-bold text-muted-foreground">
                    {(bizName || "?")[0]?.toUpperCase()}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 flex justify-center bg-foreground/60 py-1 text-background">
                  <Camera className="h-4 w-4" />
                </span>
              </button>
              <input
                ref={logoFileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pickLogo(f); }}
              />
              <div className="min-w-0 space-y-2">
                <p className="font-semibold">Logo</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Tap the logo to add or change it. Optional.
                </p>
                {logo && (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px]"
                    onClick={() => { setLogo(null); setIdentityError(null); }}
                  >
                    Remove logo
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-business-name">Business name</Label>
              <Input
                id="profile-business-name"
                value={bizName}
                maxLength={60}
                onChange={(e) => { setBizName(e.target.value); setIdentityError(null); }}
                placeholder="Business name"
                className="min-h-[48px] text-base"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-business-tag">Tag</Label>
              <select
                id="profile-business-tag"
                value={tag}
                onChange={(e) => { setTag(e.target.value); setIdentityError(null); }}
                className="h-12 w-full appearance-none rounded-full border border-input bg-card px-4 pr-10 text-base text-foreground"
              >
                <option value="">No tag</option>
                {businessCategoriesFor(shopType).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
                {tag && !businessCategoriesFor(shopType).includes(tag) && (
                  <option value={tag}>{tag}</option>
                )}
              </select>
            </div>
            <div className="flex min-h-[44px] items-center justify-between gap-3">
              <div className="min-w-0">
                <Label htmlFor="profile-show-tag">Show tag on my menu</Label>
                <p className="text-sm text-muted-foreground">
                  When off, customers see only your logo and business name.
                </p>
              </div>
              <Switch
                id="profile-show-tag"
                checked={showTag}
                onCheckedChange={(v) => { setShowTag(v); setIdentityError(null); }}
                aria-label="Show tag on my menu"
              />
            </div>
            <div className="flex min-h-[44px] items-center justify-between gap-3">
              <div className="min-w-0">
                <Label htmlFor="profile-show-category-tabs">Show category tabs on my menu</Label>
                <p className="text-sm text-muted-foreground">
                  All, Starters, Main Course pills customers tap to filter your menu.
                  When off, every dish shows in one list.
                </p>
              </div>
              <Switch
                id="profile-show-category-tabs"
                checked={showCategoryTabs}
                onCheckedChange={(v) => { setShowCategoryTabs(v); setIdentityError(null); }}
                aria-label="Show category tabs on my menu"
              />
            </div>
            {identityError && (
              <p role="alert" className="text-sm font-medium text-destructive">{identityError}</p>
            )}
            <Button
              type="button"
              className="min-h-[52px] w-full rounded-full bg-[#1E2330] text-base font-bold text-[#D2E823] hover:bg-[#1E2330]/90"
              disabled={savingIdentity}
              onClick={() => void saveIdentity()}
            >
              {savingIdentity ? "Saving…" : "Save business profile"}
            </Button>
          </section>

          {franchise && (
            <section aria-label="Outlets" className="space-y-3">
              <h3 className="font-bold">
                Outlets ({franchise.outlets.length})
              </h3>
              <Button asChild className="min-h-[52px] w-full text-base font-semibold">
                <Link
                  to="/dashboard/franchise"
                  search={{ addOutlet: true }}
                  onClick={() => setOpen(false)}
                >
                  <Plus className="h-5 w-5" /> Add a new outlet
                </Link>
              </Button>
              {franchise.outlets.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No outlets yet. Add your first outlet and Izzy makes its menu page and QR.
                </p>
              ) : (
                <ul className="space-y-2">
                  {franchise.outlets.map((outlet) => (
                    <li key={outlet.outletUserId} className="rounded-xl border bg-card p-3">
                      <div className="flex min-h-[44px] items-center gap-2">
                        <span className="min-w-0 flex-1">
                          <span className="block break-words font-semibold">{outlet.name}</span>
                          <span className="block break-words text-sm text-muted-foreground">
                            @{outlet.outletUsername}
                          </span>
                        </span>
                        {confirmingDeleteId !== outlet.outletUserId && (
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-[44px] shrink-0 text-destructive"
                            onClick={() => setConfirmingDeleteId(outlet.outletUserId)}
                          >
                            <Trash2 className="h-4 w-4" /> Remove
                          </Button>
                        )}
                      </div>
                      {confirmingDeleteId === outlet.outletUserId && (
                        <div className="mt-2 space-y-2">
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            Delete {outlet.name} from {franchise.name}? The outlet leaves this
                            brand, shared dishes come off its page, and the combined bill drops by
                            ₹99/month. This cannot be undone.
                          </p>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="destructive"
                              className="min-h-[44px] flex-1"
                              disabled={remove.isPending}
                              onClick={() => remove.mutate(outlet.outletUserId)}
                            >
                              {remove.isPending ? "Deleting…" : "Yes, delete outlet"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="min-h-[44px] flex-1"
                              onClick={() => setConfirmingDeleteId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <nav aria-label="Account" className="space-y-1">
            {actions.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                onClick={() => setOpen(false)}
                className="flex min-h-[52px] items-center gap-3 rounded-2xl px-4 text-base font-semibold transition hover:bg-muted"
              >
                <a.icon className="h-5 w-5 shrink-0" /> {a.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="flex min-h-[52px] w-full items-center gap-3 rounded-lg px-3 text-left text-base font-medium transition hover:bg-muted"
            >
              <LogOut className="h-5 w-5 shrink-0" /> Log out
            </button>
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
}
