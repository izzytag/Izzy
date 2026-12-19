import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  LogOut,
  MessageCircle,
  PartyPopper,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { accountQuery } from "@/lib/account";
import { track } from "@/lib/posthog";
import { businessCategoriesFor } from "@/lib/categories";
import { clearReferralCapture, readReferralCapture } from "@/lib/referral";
import { claimReferralAttribution } from "@/lib/referral.functions";
import { clearPartnerCapture, readPartnerCapture } from "@/lib/partners";
import { claimPartnerAttribution } from "@/lib/partners.functions";
import { photoUploadMeta, LOGO_PHOTO_OPTIONS, processCataloguePhoto } from "@/lib/catalogue";
import { validateUsername } from "@/lib/themes";
import {
  MENU_CATEGORIES,
  isMissingShopTypeColumnError,
  shopTypeOf,
  typeWords,
  type ShopType,
} from "@/lib/shop-type";
import {
  describeOutletUsernameProblem,
  franchiseBillLine,
  normalizeDishPrice,
  parseOutletUsername,
  suggestOutletUsername,
  validateFranchiseName,
  type MenuPreviewDish,
} from "@/lib/franchise";
import {
  createFranchise,
  createFranchiseOutlet,
  deleteFranchiseDish,
  franchiseDashboard,
  franchiseOutletMenuState,
  publishFranchiseMenu,
  removeFranchiseOutlet,
  saveFranchiseDish,
  setFranchiseOutletMenu,
  updateFranchise,
} from "@/lib/franchise.functions";
import { FranchiseMenuPreview } from "@/components/FranchiseMenuPreview";
import { franchiseDishToLinkRow } from "@/components/FranchiseMasterMenu";
import { ProductFormPopup, type ProductFormData } from "@/components/ProductFormPopup";
import { FranchiseBulkMenuPopup } from "@/components/FranchiseBulkMenu";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Set up your page — izzy" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context }) => {
    const acc = await context.queryClient.ensureQueryData(accountQuery);
    // Onboarding is only for owners who have not claimed a shop link
    // yet. Anyone who already has one goes straight to the dashboard
    // and is never asked to repeat setup.
    if (acc.profile.username) throw redirect({ to: "/dashboard" });
    return acc;
  },
  component: OnboardingPage,
});

/**
 * Internal steps are always numbered 0–4 (Type, Business,
 * WhatsApp, Link, Done). The Menu Card flow has no WhatsApp
 * ordering, so it skips step 2 entirely — the progress labels
 * below are what each flow actually shows. The menu flow
 * counts the Restaurants question as its own step, so a
 * single restaurant is 5 steps and a franchise is 8 — one
 * consistent count per flow, never changing mid-flow.
 */
const SHOP_STEP_LABELS = ["Type", "Business", "WhatsApp", "Shop link", "Done"];
const MENU_STEP_LABELS = ["Type", "Restaurants", "Business", "Menu link", "Done"];
/**
 * Menu flow for a franchise owner: the Type step asks how many
 * restaurants they run, then Franchise (name + city), Outlets
 * (create each outlet inside the named franchise), Menu (first
 * dishes + publish), Outlet menus (each outlet starts with the
 * full shared menu — remove dishes it doesn't serve, move dishes
 * up or down), then the usual Menu link and Done. Done lands on
 * /dashboard/franchise instead of the plain dashboard.
 */
const MULTI_MENU_STEP_LABELS = [
  "Type",
  "Restaurants",
  "Brand",
  "Outlets",
  "Menu",
  "Outlet menus",
  "Menu link",
  "Done",
];
/** Internal step → position in the multi-menu labels above. */
const MULTI_MENU_DISPLAY_STEP: Record<number, number> = {
  0: 0,
  1: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  3: 6,
  4: 7,
};

/** Dial codes offered at the WhatsApp step. India first (the default). */
const COUNTRIES = [
  { name: "India", code: "91" },
  { name: "United Arab Emirates", code: "971" },
  { name: "United States", code: "1" },
  { name: "Canada", code: "1" },
  { name: "United Kingdom", code: "44" },
  { name: "Singapore", code: "65" },
  { name: "Malaysia", code: "60" },
  { name: "Indonesia", code: "62" },
  { name: "Philippines", code: "63" },
  { name: "Australia", code: "61" },
  { name: "New Zealand", code: "64" },
  { name: "Saudi Arabia", code: "966" },
  { name: "Qatar", code: "974" },
  { name: "Kuwait", code: "965" },
  { name: "Oman", code: "968" },
  { name: "Bahrain", code: "973" },
  { name: "Pakistan", code: "92" },
  { name: "Bangladesh", code: "880" },
  { name: "Sri Lanka", code: "94" },
  { name: "Nepal", code: "977" },
  { name: "South Africa", code: "27" },
  { name: "Kenya", code: "254" },
  { name: "Nigeria", code: "234" },
  { name: "Germany", code: "49" },
  { name: "France", code: "33" },
  { name: "Netherlands", code: "31" },
  { name: "Spain", code: "34" },
  { name: "Italy", code: "39" },
  { name: "Brazil", code: "55" },
  { name: "Mexico", code: "52" },
] as const;

/**
 * Split a stored profiles.whatsapp value back into dial code + local
 * number for the form. Stored values are digits only, country code
 * first (the Store tab normalises them the same way).
 */
function splitWhatsapp(stored: string | null): { cc: string; national: string } {
  if (!stored) return { cc: "91", national: "" };
  const digits = stored.replace(/\D/g, "");
  const byLength = [...COUNTRIES].sort((a, b) => b.code.length - a.code.length);
  for (const c of byLength) {
    if (digits.startsWith(c.code) && digits.length - c.code.length >= 6) {
      return { cc: c.code, national: digits.slice(c.code.length) };
    }
  }
  return { cc: "91", national: digits };
}

/**
 * Build the stored WhatsApp value from dial code + typed number,
 * following the same normalisation rules as the Store tab: digits
 * only; a 10-digit Indian number gets the 91 country code; the full
 * international number must be 11–15 digits. If the typed number
 * already starts with the chosen dial code it is not doubled.
 */
function buildWhatsapp(cc: string, raw: string): { value: string } | { error: string } {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return { error: "Enter your WhatsApp number so customers can reach you." };
  let national = digits;
  if (national.startsWith(cc) && national.length - cc.length >= 6)
    national = national.slice(cc.length);
  national = national.replace(/^0+/, "");
  const full = cc + national;
  if (national.length < 6 || full.length < 11 || full.length > 15) {
    return {
      error: "That doesn't look like a complete WhatsApp number — check the number and try again.",
    };
  }
  return { value: full };
}

/** "+91 ••••• 210" — enough to recognise the number, not to expose it. */
function maskWhatsapp(num: string): string {
  if (num.length <= 5) return num;
  const ccLen = num.length - 10 > 0 ? num.length - 10 : 2;
  return `+${num.slice(0, ccLen)} ••••• ${num.slice(-3)}`;
}

/** Suggest a short link handle from a business name: "Spice Route" → "spiceroute". */
function suggestLinkHandle(businessName: string): string {
  return businessName
    .toLowerCase()
    .replace(/[\s-]+/g, "")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 30);
}

/** Resume where the owner left off: every step reads saved values.
 * Anyone who already started (business step saved) skips the
 * Type question and resumes in their saved type's flow — a menu
 * owner goes straight to the link step (there is no WhatsApp
 * step in the menu flow), a shop owner to the WhatsApp step.
 * The type can still be changed later in Business details.
 *
 * "Already started" is NOT display_name alone: the signup
 * trigger (handle_new_user) pre-fills display_name from the
 * account name/email before onboarding ever runs, so a fresh
 * signup can arrive with a name already set. The business step
 * always writes bio (empty string when left blank), while a
 * fresh profile's bio is null — so bio === null with no
 * WhatsApp number means the business step was never saved and
 * onboarding starts at the Type question. */
function initialStep(
  p: { display_name: string | null; whatsapp: string | null; bio: string | null },
  type: ShopType,
): number {
  if (p.bio === null && !p.whatsapp) return 0;
  if (p.display_name && (p.whatsapp || type === "menu")) return 3;
  if (p.display_name) return 2;
  return 0;
}

export function OnboardingPage() {
  const { data: acc } = useSuspenseQuery(accountQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const p = acc.profile;

  const [busy, setBusy] = useState(false);

  // Page type (step 0): Shop or Menu Card. Skip = Shop (the
  // default). Saved on Continue; changeable later in Business
  // details. Pre-migration the save fails honestly but
  // onboarding continues — the type simply stays Shop.
  // Everything after the Type question follows the chosen
  // type: menu wording, menu categories, and no WhatsApp step.
  // No pre-selection: a fresh owner must pick explicitly — the
  // old Shop default let a restaurant owner tap "Select" and
  // set up the wrong thing. Returning owners (business step
  // already saved) keep their saved type.
  const [pageType, setPageType] = useState<ShopType | null>(() =>
    p.bio === null && !p.whatsapp ? null : shopTypeOf(p),
  );
  const words = typeWords(pageType ?? "shop");
  const isMenuFlow = pageType === "menu";
  const [step, setStep] = useState(() => initialStep(p, shopTypeOf(p)));
  // How many restaurants the owner runs — asked once, right after
  // they choose "Create a Menu Card", only for fresh menu signups.
  // Existing users never see it: anyone who already saved a
  // business step resumes at the link step (initialStep above),
  // and anyone with a username is redirected to the dashboard by
  // the loader. "single" continues today's exact menu flow;
  // "multi" runs the franchise path (steps 10–12 below).
  const [countChoice, setCountChoice] = useState<"single" | "multi" | null>(null);
  // The pending Restaurants answer: tapping an option selects
  // it, Continue confirms it. The old flow advanced the moment
  // an option was tapped, with no way to confirm the choice.
  const [countSelection, setCountSelection] = useState<"single" | "multi" | null>(null);
  const showCountQuestion = isMenuFlow && step === 1 && countChoice === null;
  // The pending Restaurants answer counts too: the header
  // must switch to 8 the moment "More than one" is tapped,
  // before Continue — otherwise it says "Step 2 of 5" while
  // the option itself promises "8 short steps", and the total
  // jumps only after advancing. Tapping "One restaurant"
  // flips it back to 5 the same way.
  const isMulti = isMenuFlow && (countChoice === "multi" || countSelection === "multi");
  // Internal step → position in this flow's labels. One
  // consistent count per flow, so the total never changes
  // mid-flow: shop 5, single menu 5, franchise 8. The count
  // question is step 2 ("Restaurants") in both menu flows and
  // the business form is step 3 in the single-menu flow. The
  // total only changes when the owner explicitly picks a
  // different path — and the header follows the tap at once
  // (see isMulti above), before Continue, so it never
  // disagrees with the option copy ("5 short steps" /
  // "8 short steps").
  const displayStep = showCountQuestion
    ? 1
    : isMulti
      ? (MULTI_MENU_DISPLAY_STEP[step] ?? step)
      : isMenuFlow
        ? step === 0
          ? 0
          : step === 1
            ? 2
            : step
        : step;

  // Franchise path (steps 10–13, multi-menu only): the head
  // office creates the franchise, creates outlets inside it,
  // adds the first dishes to the shared menu, then arranges
  // each outlet's own menu (remove + reorder) from that menu.
  const [franchiseId, setFranchiseId] = useState<string | null>(null);
  const [frName, setFrName] = useState("");
  const [frCity, setFrCity] = useState("");
  const [frError, setFrError] = useState<string | null>(null);
  /** The name was just saved in this visit — the outlets step says so in plain words. */
  const [frJustSaved, setFrJustSaved] = useState(false);
  const [frUnavailable, setFrUnavailable] = useState(false);
  const [outUsername, setOutUsername] = useState("");
  const [outName, setOutName] = useState("");
  const [outArea, setOutArea] = useState("");
  const [outError, setOutError] = useState<string | null>(null);
  /** The owner typed the page name by hand — stop overwriting the suggestion. */
  const [outUsernameTouched, setOutUsernameTouched] = useState(false);
  const [addedOutlets, setAddedOutlets] = useState<
    { username: string; name: string; created?: boolean; outletUserId?: string }[]
  >([]);
  /** One master-menu dish, as the "Add Dish" pop-up saves it. */
  type AddedDish = {
    id: string;
    name: string;
    price: string;
    category: string;
    description: string;
    image: string;
    imageUrls: string[];
    optionLabel: string | null;
    options: string[];
    optionPrices: string[];
  };
  /** The dish being added or edited in the "Add Dish" pop-up
   * (null = pop-up closed). The pop-up is the SAME form a
   * single-restaurant owner uses — photos, name, price,
   * category + one option, description. */
  const [dishPopup, setDishPopup] = useState<AddedDish | "new" | null>(null);
  /** Bulk upload + AI pop-up — same as a single restaurant's. */
  const [bulkOpen, setBulkOpen] = useState(false);
  const [addedDishes, setAddedDishes] = useState<AddedDish[]>([]);

  /**
   * Per-outlet menus (step 13): each outlet's menu as the owner
   * arranged it — the master dishes in that outlet's order,
   * hidden ones flagged. Every outlet starts with the full
   * master menu; the owner removes dishes it doesn't serve and
   * moves dishes up or down. The list is saved to the server on
   * every change (chained per outlet, so rapid taps apply in
   * order) and once more on Continue — the outlet's public page
   * reads the same rows, so what is arranged here is exactly
   * what customers see. The master menu is never changed here.
   */
  type OutletMenuItemState = { dishId: string; hidden: boolean };
  const [outletMenus, setOutletMenus] = useState<Record<string, OutletMenuItemState[]>>({});
  const [outletMenusLoading, setOutletMenusLoading] = useState(false);
  const outletMenuSaveChains = useRef<Record<string, Promise<void>>>({});

  /** One outlet's menu items with the dish details attached, in display order. */
  function outletMenuRows(outletUserId: string) {
    const items =
      outletMenus[outletUserId] ?? addedDishes.map((d) => ({ dishId: d.id, hidden: false }));
    const byId = new Map(addedDishes.map((d) => [d.id, d]));
    return items
      .filter((it) => byId.has(it.dishId))
      .map((it) => ({ ...it, dish: byId.get(it.dishId)! }));
  }

  /**
   * Put a saved franchise back on screen: id, name, city, the
   * outlets and dishes already added, and the step to carry on
   * from. The outlets and dishes live on the server (saved when
   * each one was added), so this is what makes leaving and
   * coming back work — the lists are reloaded, not rebuilt
   * from memory. Returns the step to resume at.
   */
  const applyRestoredFranchise = useCallback(
    (f: {
      id: string;
      name: string;
      city: string;
      outlets: { outletUsername: string; name: string; outletUserId?: string }[];
      dishes: {
        id: string;
        name: string;
        price: string;
        category?: string;
        description?: string;
        image?: string | null;
        imageUrls?: string[];
        optionLabel?: string | null;
        options?: string[];
        optionPrices?: string[];
      }[];
    }): number => {
      // A saved franchise is a menu flow by definition — set the
      // type explicitly, or a fresh profile (bio null, type not
      // yet chosen) would resume on the franchise steps with the
      // single-menu labels and a wrong step count.
      setPageType("menu");
      setFranchiseId(f.id);
      setFrName(f.name);
      setFrCity(f.city);
      setFrJustSaved(false);
      setAddedOutlets(
        f.outlets.map((o) => ({
          username: o.outletUsername,
          name: o.name,
          outletUserId: o.outletUserId,
        })),
      );
      setAddedDishes(
        f.dishes.map((d) => ({
          id: d.id,
          name: d.name,
          price: d.price,
          category: d.category ?? "",
          description: d.description ?? "",
          image: d.image ?? "",
          imageUrls: d.imageUrls ?? (d.image ? [d.image] : []),
          optionLabel: d.optionLabel ?? null,
          options: d.options ?? [],
          optionPrices: d.optionPrices ?? [],
        })),
      );
      setCountChoice("multi");
      const resumeStep = f.outlets.length === 0 ? 11 : 12;
      setStep(resumeStep);
      return resumeStep;
    },
    [],
  );

  /**
   * Load the caller's saved franchise and resume in it. Returns
   * true when a franchise was found and restored. Used by the
   * resume effect and by the name step when the server says the
   * franchise already exists — one place, so a re-tap can never
   * strand the owner on the name step.
   */
  const restoreSavedFranchise = useCallback(async (): Promise<boolean> => {
    try {
      const data = await franchiseDashboard();
      if (data.available && data.franchise) {
        applyRestoredFranchise(data.franchise);
        return true;
      }
    } catch {
      // The caller shows the error in plain words.
    }
    return false;
  }, [applyRestoredFranchise]);

  const franchiseRestoredRef = useRef(false);
  useEffect(() => {
    // Resume a franchise setup the owner left halfway: reload
    // the outlets and dishes from the server instead of showing
    // empty lists. Runs for any menu owner, even one who saved a
    // business step in an earlier visit — that used to skip the
    // restore entirely, so the franchise path vanished and the
    // owner landed on the menu-link step with no way back to
    // their outlets. Only owners still without a shop link can
    // be mid-franchise — anyone who finished onboarding never
    // comes back here (the loader sends them to the dashboard
    // once they have a link). Runs once: the ref guard makes
    // later profile refetches a no-op.
    if (franchiseRestoredRef.current) return;
    franchiseRestoredRef.current = true;
    if (shopTypeOf(p) !== "menu") return;
    void restoreSavedFranchise();
  }, [p, restoreSavedFranchise]);

  const stepLabels = isMulti
    ? MULTI_MENU_STEP_LABELS
    : isMenuFlow
      ? MENU_STEP_LABELS
      : SHOP_STEP_LABELS;

  // Load each outlet's menu when the owner reaches the
  // outlet-menus step: the server's rows are the truth (a dish
  // removed or reordered in an earlier visit comes back as the
  // owner left it). When the load fails or an outlet has no
  // rows yet, the outlet starts with the full master menu in
  // master order — the safe default, since the menu step just
  // published it. Reloads on every arrival at the step, so a
  // dish added on the menu step (Back, add, publish, forward)
  // shows up.
  useEffect(() => {
    if (step !== 13 || !franchiseId) return;
    let cancelled = false;
    setOutletMenusLoading(true);
    void (async () => {
      const next: Record<string, OutletMenuItemState[]> = {};
      for (const outlet of addedOutlets) {
        if (!outlet.outletUserId) continue;
        const fallback = addedDishes.map((d) => ({ dishId: d.id, hidden: false }));
        try {
          const state = await franchiseOutletMenuState({
            data: { franchiseId, outletUserId: outlet.outletUserId },
          });
          next[outlet.outletUserId] =
            state.available && state.items
              ? state.items.map((it) => ({ dishId: it.dishId, hidden: it.hidden }))
              : fallback;
        } catch {
          next[outlet.outletUserId] = fallback;
        }
      }
      if (!cancelled) {
        setOutletMenus(next);
        setOutletMenusLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // The load is keyed to arriving at the step, with the
    // outlets and dishes on screen at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, franchiseId]);

  // Live preview for the shared-menu step: the dishes already
  // saved, exactly as customers will see them. Mirrors
  // FranchiseMasterMenu. (The "Add Dish" pop-up has no draft
  // row — the dish appears here the moment it is saved, as in
  // the single-restaurant flow.)
  const menuPreviewDishes: MenuPreviewDish[] = addedDishes.map((d, i) => ({
    id: d.id || `dish-${i}`,
    name: d.name,
    description: d.description,
    price: d.price,
    image: d.imageUrls[0] ?? d.image ?? null,
    category: d.category || "Main Course",
    optionLabel: d.optionLabel,
    options: d.options,
    optionPrices: d.optionPrices,
    position: i,
    source: "master" as const,
  }));

  // Business information (step 0)
  // Fresh owners start with an empty name: the profile's
  // display_name is pre-filled by the signup trigger from the
  // email address, and that must never be published as the
  // business name. Returning owners keep their saved name.
  const [name, setName] = useState(p.bio === null && !p.whatsapp ? "" : (p.display_name ?? ""));
  const [category, setCategory] = useState(p.category ?? "");
  const [bio, setBio] = useState(p.bio ?? "");
  const [avatar, setAvatar] = useState(p.avatar_url);
  const [nameError, setNameError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // WhatsApp (step 1)
  const split = splitWhatsapp(p.whatsapp);
  const [cc, setCc] = useState(split.cc);
  const [national, setNational] = useState(split.national);
  const [waError, setWaError] = useState<string | null>(null);
  const [savedWhatsapp, setSavedWhatsapp] = useState(p.whatsapp ?? "");

  // Shop link (step 2)
  const [raw, setRaw] = useState("");
  const [origin, setOrigin] = useState("");
  const [availability, setAvailability] = useState<"idle" | "checking" | "available" | "taken">(
    "idle",
  );
  const [savedUsername, setSavedUsername] = useState("");
  const [skipLinkError, setSkipLinkError] = useState<string | null>(null);
  // A handle suggested from the name already typed — the owner
  // can take it with one tap instead of inventing a link.
  const linkSuggestion = suggestLinkHandle(isMulti ? frName : name);
  const u = raw
    .toLowerCase()
    .replace(/[\s-]+/g, "")
    .replace(/[^a-z0-9_]/g, "");
  const uErr = u ? validateUsername(u) : null;

  useEffect(() => setOrigin(window.location.host), []);

  /**
   * Referral attribution: if this account arrived via a referral link,
   * the stored capture is sent to the server function, which resolves
   * the username and records the attribution. Best-effort by design —
   * a failed claim never blocks onboarding. The capture is cleared on
   * every final outcome; only "unavailable" (migration not applied
   * yet) keeps it, so a later visit retries.
   */
  async function maybeClaimReferral() {
    let capture = null;
    try {
      capture = readReferralCapture(window.localStorage, Date.now());
    } catch {
      return;
    }
    if (!capture) return;
    try {
      const result = await claimReferralAttribution({
        data: { refUsername: capture.username, capturedAt: capture.capturedAt },
      });
      if (result.attributed || result.reason !== "unavailable") {
        clearReferralCapture(window.localStorage);
      }
    } catch {
      // Attribution failure must never surface as an onboarding error.
    }
  }

  /**
   * Partner attribution: same best-effort pattern as the referral
   * claim above, for accounts that arrived via a partner's
   * /join/<code> link. Only "unavailable" (migration 0017 not
   * applied yet) keeps the capture for a later retry.
   */
  async function maybeClaimPartner() {
    let capture = null;
    try {
      capture = readPartnerCapture(window.localStorage, Date.now());
    } catch {
      return;
    }
    if (!capture) return;
    try {
      const result = await claimPartnerAttribution({
        data: { code: capture.code, capturedAt: capture.capturedAt },
      });
      if (result.attributed || result.reason !== "unavailable") {
        clearPartnerCapture(window.localStorage);
      }
    } catch {
      // Attribution failure must never surface as an onboarding error.
    }
  }

  // Claim on arrival (the profile row already exists) and again after
  // the first profile save; the server call is idempotent, and the
  // capture is cleared after the first final outcome.
  useEffect(() => {
    void maybeClaimReferral();
    void maybeClaimPartner();
  }, []);

  useEffect(() => {
    if (!u || validateUsername(u)) {
      setAvailability("idle");
      return;
    }
    setAvailability("checking");
    // Ignore a slow answer for an older spelling: once the owner
    // edits the name, this effect cleans up and the in-flight
    // lookup must not overwrite the newer name's result.
    let cancelled = false;
    const t = setTimeout(async () => {
      const { data: existing } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", u)
        .maybeSingle();
      if (!cancelled) setAvailability(existing ? "taken" : "available");
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [u]);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  async function uploadLogo(f: File) {
    // Logos go through the same in-browser pipeline as catalogue
    // photos: big phone photos are shrunk and re-encoded as JPEG
    // instead of being rejected for being over 2MB.
    try {
      const processed = await processCataloguePhoto(f, LOGO_PHOTO_OPTIONS);
      const meta = photoUploadMeta(processed);
      const path = `${acc.user.id}/avatar-${Date.now()}.${meta.ext}`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(path, processed, { upsert: true, contentType: meta.contentType });
      if (error) throw error;
      const { data: s } = await supabase.storage
        .from("avatars")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (!s) return;
      await supabase.from("profiles").update({ avatar_url: s.signedUrl }).eq("id", acc.user.id);
      setAvatar(s.signedUrl);
      qc.invalidateQueries({ queryKey: ["account"] });
      toast.success("Logo saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't upload the logo. Please try again.");
    }
  }

  async function saveType() {
    if (!pageType) {
      toast.error("Choose Shop or Menu Card first.");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ shop_type: pageType })
      .eq("id", acc.user.id);
    setBusy(false);
    if (error) {
      toast.error(
        isMissingShopTypeColumnError(error)
          ? "Your choice could not be saved just now. Continuing as a shop — you can contact support if this keeps happening."
          : error.message,
      );
      if (!isMissingShopTypeColumnError(error)) return;
    } else {
      qc.invalidateQueries({ queryKey: ["account"] });
    }
    track("onboarding_choice", { choice: pageType });
    setStep(1);
  }

  // --- Franchise path (multi-menu onboarding, steps 10–12) ---
  // The head office signs up first, then creates the franchise
  // (name + city), links each outlet by its existing Izzy
  // username, and adds the first dishes to the shared menu.
  // Every call degrades the same way as /dashboard/franchise:
  // until migration 0019 is applied the feature reports as
  // "not set up yet" and the owner can continue as a single
  // restaurant instead — the page never crashes.

  function chooseSingleRestaurant() {
    track("onboarding_choice", { choice: "single" });
    setCountChoice("single");
  }

  function chooseMultipleRestaurants() {
    track("onboarding_choice", { choice: "multi" });
    setCountChoice("multi");
    // The franchise name starts EMPTY: the profile's display
    // name is pre-filled by the signup trigger from the email
    // address, and that must never become the restaurant's name.
    setStep(10);
  }

  async function saveFranchiseDetails(e: React.FormEvent) {
    e.preventDefault();
    const checked = validateFranchiseName(frName);
    if (!checked.ok) {
      setFrError(checked.error);
      return;
    }
    // The city is asked here and only here: the outlet form
    // shows it pre-filled from the franchise, and there is no
    // per-outlet city field — so a blank city would leave every
    // outlet without one.
    if (!frCity.trim()) {
      setFrError("Enter the city your restaurants are in.");
      return;
    }
    setFrError(null);
    setFrUnavailable(false);
    setBusy(true);
    // The owner went Back from the outlets step and edited the
    // name: update the franchise already created instead of
    // creating a second one (the server allows one per account).
    if (franchiseId) {
      let updated: Awaited<ReturnType<typeof updateFranchise>>;
      try {
        updated = await updateFranchise({
          data: { franchiseId, name: checked.value, city: frCity },
        });
      } catch {
        setBusy(false);
        setFrError("Could not save the name. Check your connection and try again.");
        return;
      }
      setBusy(false);
      if (!updated.ok) {
        if ("unavailable" in updated && updated.unavailable) {
          setFrUnavailable(true);
          return;
        }
        setFrError(
          "error" in updated ? updated.error : "Could not save the name. Please try again.",
        );
        return;
      }
      await supabase.from("profiles").update({ display_name: checked.value }).eq("id", acc.user.id);
      qc.invalidateQueries({ queryKey: ["account"] });
      setFrJustSaved(true);
      setStep(11);
      return;
    }
    let result: Awaited<ReturnType<typeof createFranchise>>;
    try {
      result = await createFranchise({ data: { name: checked.value, city: frCity } });
    } catch {
      setBusy(false);
      setFrError("Could not create the franchise. Check your connection and try again.");
      return;
    }
    setBusy(false);
    if (!result.ok) {
      if ("unavailable" in result && result.unavailable) {
        setFrUnavailable(true);
        toast.error("Multiple restaurants could not be set up. Please try again, or start with a single restaurant and add outlets later.");
        return;
      }
      // Resuming after an abandoned attempt: the franchise already
      // exists on this account — pick it up, with the outlets and
      // dishes already added, and carry on. If the pick-up load
      // fails, the screen says so in plain words and the owner
      // taps Continue again to retry it — the name step is never
      // a dead end.
      if ("error" in result && /already have a franchise/.test(result.error)) {
        if (await restoreSavedFranchise()) return;
        setFrError(
          "You already have a franchise on this account, but it could not be loaded. Tap Continue again to pick it up.",
        );
        return;
      }
      setFrError(
        "error" in result ? result.error : "Could not create the franchise. Please try again.",
      );
      return;
    }
    // The franchise name is also the head-office business name.
    await supabase.from("profiles").update({ display_name: checked.value }).eq("id", acc.user.id);
    qc.invalidateQueries({ queryKey: ["account"] });
    // The create call returns the new id, so the screen advances
    // on that alone — no second dashboard load in between. That
    // load was the failure: when it failed, the franchise was
    // created but the screen never advanced.
    setFranchiseId(result.franchiseId);
    setFrJustSaved(true);
    setStep(11);
  }

  /**
   * CREATE an outlet right here — the outlet does not need its
   * own Izzy account first. Izzy makes its menu page and QR on
   * the spot (managed by this franchise, no separate outlet
   * login in v1) and puts the master menu on it at once.
   */
  async function createOutlet(e: React.FormEvent) {
    e.preventDefault();
    if (outName.trim().length < 2) {
      setOutError("Give this outlet a name, e.g. Shivaji Nagar.");
      return;
    }
    const username = parseOutletUsername(outUsername);
    if (!username) {
      setOutError(
        describeOutletUsernameProblem(outUsername) ??
          "Enter a page name for the outlet, e.g. shivaji_nagar.",
      );
      return;
    }
    if (!franchiseId) {
      setOutError("The franchise could not be loaded. Please go back and try again.");
      return;
    }
    setOutError(null);
    setBusy(true);
    let result: Awaited<ReturnType<typeof createFranchiseOutlet>>;
    try {
      result = await createFranchiseOutlet({
        data: { franchiseId, username, name: outName.trim(), area: outArea.trim(), landmark: "" },
      });
    } catch {
      setBusy(false);
      setOutError("Could not create the outlet. Check your connection and try again.");
      return;
    }
    setBusy(false);
    if (!result.ok) {
      if ("unavailable" in result && result.unavailable) {
        toast.error("Multiple restaurants could not be set up. Please try again, or start with a single restaurant and add outlets later.");
        return;
      }
      setOutError(
        "error" in result ? result.error : "Could not create the outlet. Please try again.",
      );
      return;
    }
    setAddedOutlets((prev) => [
      ...prev,
      {
        username,
        name: outName.trim(),
        created: true,
        outletUserId: result.outletUserId,
      },
    ]);
    setOutUsername("");
    setOutName("");
    setOutArea("");
    setOutUsernameTouched(false);
    toast.success(
      result.menuPublished === false
        ? `@${username} created — its menu page and QR are ready. The master menu didn't publish yet — publish it from your home page.`
        : `@${username} created — its menu page and QR are ready.`,
    );
  }

  /** Typing the outlet name suggests its page name, until the owner edits it by hand. */
  function onOutletNameChange(value: string) {
    setOutName(value);
    // A stale error (e.g. "already taken") must not sit under the
    // form while the owner is fixing the name that caused it.
    setOutError(null);
    if (!outUsernameTouched) {
      setOutUsername(suggestOutletUsername(value));
    }
  }

  /**
   * Save a dish from the "Add Dish" pop-up — the same form a
   * single-restaurant owner uses. The pop-up already enforces
   * a name and sanitises the option; the server normalises the
   * price (₹229) and stores the photos + option. A price left
   * behind is impossible: the pop-up opens fresh every time.
   */
  async function savePopupDish(data: ProductFormData, dishId?: string | null) {
    if (!franchiseId) {
      toast.error("The franchise could not be loaded. Please go back and try again.");
      return;
    }
    let result: Awaited<ReturnType<typeof saveFranchiseDish>>;
    try {
      result = await saveFranchiseDish({
        data: {
          franchiseId,
          ...(dishId ? { dishId } : {}),
          name: data.title,
          description: data.description ?? "",
          price: data.price ?? "",
          image: data.image_urls[0] ?? "",
          imageUrls: data.image_urls,
          category: data.category ?? "",
          optionLabel: data.option_label,
          options: data.options,
          optionPrices: data.option_prices,
        },
      });
    } catch {
      toast.error("Could not add the dish. Check your connection and try again.");
      return;
    }
    if (!result.ok) {
      if ("unavailable" in result && result.unavailable) {
        toast.error("Multiple restaurants could not be set up. Please try again, or start with a single restaurant and add outlets later.");
        return;
      }
      toast.error("error" in result ? result.error : "Could not add the dish. Please try again.");
      return;
    }
    const saved: AddedDish = {
      id: dishId ?? result.dishId ?? `local-${Date.now()}`,
      name: data.title.trim(),
      price: normalizeDishPrice(data.price) ?? data.price?.trim() ?? "",
      category: data.category ?? "",
      description: data.description ?? "",
      image: data.image_urls[0] ?? "",
      imageUrls: data.image_urls,
      optionLabel: data.option_label ?? null,
      options: data.options,
      optionPrices: data.option_prices,
    };
    if (dishId) {
      setAddedDishes((prev) => prev.map((d) => (d.id === dishId ? saved : d)));
      toast.success("Dish updated.");
    } else {
      setAddedDishes((prev) => [...prev, saved]);
    }
    if (result.degraded) {
      toast.success(
        "Dish saved. Its options and extra photos could not be added just now — edit the dish again later to add them.",
      );
    }
  }

  async function removeDish(dishId: string) {
    if (!franchiseId) return;
    setAddedDishes((prev) => prev.filter((d) => d.id !== dishId));
    setDishPopup((cur) => (cur && cur !== "new" && cur.id === dishId ? null : cur));
    try {
      const result = await deleteFranchiseDish({ data: { franchiseId, dishId } });
      if (!result.ok && "error" in result) toast.error(result.error);
    } catch {
      toast.error("Could not remove the dish. Please try again.");
    }
  }

  async function removeOutlet(outlet: { username: string; outletUserId?: string }) {
    if (!franchiseId || !outlet.outletUserId) {
      toast.error("That outlet can be removed from your home page.");
      return;
    }
    setAddedOutlets((prev) => prev.filter((o) => o.username !== outlet.username));
    try {
      const result = await removeFranchiseOutlet({
        data: { franchiseId, outletUserId: outlet.outletUserId },
      });
      if (!result.ok && "error" in result) toast.error(result.error);
    } catch {
      toast.error("Could not remove the outlet. Please try again.");
    }
  }

  /**
   * Save one outlet's arranged menu to the server. Saves are
   * chained per outlet, so rapid taps (up, up, remove) apply in
   * the order the owner tapped them — a later save never lands
   * before an earlier one and clobbers it.
   */
  function saveOutletMenu(outletUserId: string, items: OutletMenuItemState[]) {
    const prev = outletMenuSaveChains.current[outletUserId] ?? Promise.resolve();
    const next = prev.then(async () => {
      if (!franchiseId) return;
      try {
        const result = await setFranchiseOutletMenu({
          data: {
            franchiseId,
            outletUserId,
            items: items.map((it) => ({ dishId: it.dishId, hidden: it.hidden })),
          },
        });
        if (!result.ok) {
          if ("unavailable" in result && result.unavailable) {
            toast.error("Multiple restaurants could not be set up. Please try again, or start with a single restaurant and add outlets later.");
          } else if ("error" in result) {
            toast.error(result.error);
          }
        }
      } catch {
        toast.error("Could not save that outlet's menu. Please try again.");
      }
    });
    outletMenuSaveChains.current[outletUserId] = next.catch(() => {});
  }

  /** Apply a change to one outlet's menu list, on screen and on the server. */
  function updateOutletMenu(
    outletUserId: string,
    update: (items: OutletMenuItemState[]) => OutletMenuItemState[],
  ) {
    const current =
      outletMenus[outletUserId] ?? addedDishes.map((d) => ({ dishId: d.id, hidden: false }));
    const nextItems = update(current);
    setOutletMenus((prev) => ({ ...prev, [outletUserId]: nextItems }));
    saveOutletMenu(outletUserId, nextItems);
  }

  /** Move a dish one step up or down within its outlet's visible menu. */
  function moveOutletDish(outletUserId: string, dishId: string, direction: -1 | 1) {
    updateOutletMenu(outletUserId, (items) => {
      const visible = items.filter((it) => !it.hidden);
      const at = visible.findIndex((it) => it.dishId === dishId);
      const swapWith = visible[at + direction];
      if (at < 0 || !swapWith) return items;
      // Swap the two visible dishes' places in the full list —
      // hidden dishes stay exactly where they are.
      const next = [...items];
      const a = next.findIndex((it) => it.dishId === dishId);
      const b = next.findIndex((it) => it.dishId === swapWith.dishId);
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
  }

  /** Remove a dish from one outlet's menu (or add it back). The master menu keeps it. */
  function setOutletDishHidden(outletUserId: string, dishId: string, hidden: boolean) {
    updateOutletMenu(outletUserId, (items) =>
      items.map((it) => (it.dishId === dishId ? { ...it, hidden } : it)),
    );
  }

  /**
   * Save every outlet's arranged menu once more, then continue
   * to the menu link. A failed save keeps the owner on this
   * step with the error in plain words — continuing would
   * silently drop the arrangement they just made.
   */
  async function saveOutletMenusAndContinue() {
    if (!franchiseId) {
      setStep(3);
      return;
    }
    setBusy(true);
    try {
      await Promise.all(Object.values(outletMenuSaveChains.current));
      for (const outlet of addedOutlets) {
        if (!outlet.outletUserId) continue;
        const items =
          outletMenus[outlet.outletUserId] ??
          addedDishes.map((d) => ({ dishId: d.id, hidden: false }));
        try {
          const result = await setFranchiseOutletMenu({
            data: {
              franchiseId,
              outletUserId: outlet.outletUserId,
              items: items.map((it) => ({ dishId: it.dishId, hidden: it.hidden })),
            },
          });
          if (!result.ok) {
            if ("unavailable" in result && result.unavailable) {
              toast.error(
                "Multiple restaurants could not be set up. Please try again, or start with a single restaurant and add outlets later.",
              );
            } else if ("error" in result) {
              toast.error(result.error);
            }
            return;
          }
        } catch {
          toast.error("Could not save that outlet's menu. Please try again.");
          return;
        }
      }
    } finally {
      setBusy(false);
    }
    setStep(3);
  }

  async function publishMenuAndContinue() {
    // Publish whenever there are dishes — even with no outlets
    // yet. The publish also puts the menu on the franchise's
    // own menu link page, so the link is never empty after
    // onboarding claimed success. Then the owner arranges each
    // outlet's menu from this shared menu (step 13).
    if (franchiseId && addedDishes.length > 0) {
      setBusy(true);
      try {
        const result = await publishFranchiseMenu({ data: { franchiseId } });
        if (result.ok) {
          toast.success(
            result.outlets > 0
              ? `Menu published to ${result.outlets} outlet${result.outlets === 1 ? "" : "s"}.`
              : "Menu published to your menu link.",
          );
        } else if ("unavailable" in result && result.unavailable) {
          toast.error("Multiple restaurants could not be set up. Please try again, or start with a single restaurant and add outlets later.");
        } else if ("error" in result) {
          toast.error(result.error);
        }
      } catch {
        toast.error("Could not publish the menu yet — you can publish it from your home page.");
      } finally {
        setBusy(false);
      }
    }
    setStep(13);
  }

  async function saveBusiness(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setNameError(
        `Give your business a name — this is what customers see at the top of your ${words.place}.`,
      );
      return;
    }
    setNameError(null);
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: name.trim().slice(0, 60),
        bio: bio.slice(0, 160),
        category: category || null,
      })
      .eq("id", acc.user.id);
    setBusy(false);
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["account"] });
    void maybeClaimReferral();
    void maybeClaimPartner();
    // Menu flow has no WhatsApp-ordering step — straight to the link.
    setStep(isMenuFlow ? 3 : 2);
  }

  async function saveWhatsapp(e: React.FormEvent) {
    e.preventDefault();
    const built = buildWhatsapp(cc, national);
    if ("error" in built) {
      setWaError(built.error);
      return;
    }
    setWaError(null);
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ whatsapp: built.value })
      .eq("id", acc.user.id);
    setBusy(false);
    if (error) return void toast.error(error.message);
    setSavedWhatsapp(built.value);
    qc.invalidateQueries({ queryKey: ["account"] });
    setStep(3);
  }

  async function saveUsername(e: React.FormEvent) {
    e.preventDefault();
    if (validateUsername(u) || availability !== "available") return;
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ username: u }).eq("id", acc.user.id);
    setBusy(false);
    if (error)
      return void toast.error(error.code === "23505" ? "That username is taken" : error.message);
    setSavedUsername(u);
    qc.invalidateQueries({ queryKey: ["account"] });
    setStep(4);
  }

  /**
   * Skip inventing a link: take the handle suggested from the
   * name already typed (then numbered variants if it is taken).
   * The owner still ends up with a real link — the dashboard
   * needs one — but never has to invent it on the spot.
   */
  async function skipWithSuggestion() {
    const suggestion = suggestLinkHandle(isMulti ? frName : name);
    if (!suggestion) {
      setSkipLinkError("Type a link above — there is nothing to suggest from your name yet.");
      return;
    }
    setSkipLinkError(null);
    setBusy(true);
    let chosen = "";
    for (const candidate of [suggestion, `${suggestion}1`, `${suggestion}2`, `${suggestion}3`]) {
      if (candidate.length > 30 || validateUsername(candidate)) continue;
      const { data: existing } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", candidate)
        .maybeSingle();
      if (!existing) {
        chosen = candidate;
        break;
      }
    }
    if (!chosen) {
      setBusy(false);
      setSkipLinkError(`@${suggestion} is taken — type your own link above.`);
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ username: chosen })
      .eq("id", acc.user.id);
    setBusy(false);
    if (error) {
      setSkipLinkError(
        error.code === "23505" ? "That link was just taken — type your own above." : error.message,
      );
      return;
    }
    setSavedUsername(chosen);
    qc.invalidateQueries({ queryKey: ["account"] });
    setStep(4);
  }

  async function copyMenuLink() {
    const link = `https://${origin || "izzytag.shop"}/${savedUsername}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Menu link copied.");
    } catch {
      toast.error("Could not copy the link — long-press it to copy.");
    }
  }

  const selectClass =
    "h-[52px] w-full appearance-none rounded-lg border border-input bg-card px-3 pr-9 text-base text-foreground";

  return (
    <div className="min-h-dvh bg-background px-4 py-6">
      <div className="mx-auto flex w-full max-w-xl items-center justify-between">
        <Logo />
        <Button variant="ghost" size="sm" onClick={signOut}>
          <LogOut className="h-4 w-4" /> Log out
        </Button>
      </div>

      <div className="mx-auto mt-8 w-full max-w-xl">
        {/* Progress indicator */}
        <p className="text-sm font-medium text-muted-foreground">
          Step {displayStep + 1} of {stepLabels.length} — {stepLabels[displayStep]}
        </p>
        <div className="mt-2 flex gap-1.5" aria-hidden="true">
          {stepLabels.map((label, i) => (
            <span
              key={label}
              className={`h-1.5 flex-1 rounded-full ${i <= displayStep ? "bg-primary" : "bg-muted"}`}
            />
          ))}
        </div>

        <div className="mt-6 rounded-xl border bg-card p-6 shadow-soft sm:p-8">
          {step === 0 && (
            <div>
              <h1 className="text-2xl font-bold">What are you creating?</h1>
              <p className="mt-1 text-base text-muted-foreground">
                Pick one to continue — this decides how your page works. You can change everything
                else later.
              </p>
              <div className="mt-6 grid gap-3" role="group" aria-label="Page type">
                <button
                  type="button"
                  aria-pressed={pageType === "menu"}
                  onClick={() => setPageType("menu")}
                  className={`min-h-[44px] rounded-xl border-2 p-4 text-left transition ${pageType === "menu" ? "border-primary bg-primary-soft" : "hover:bg-muted/60"}`}
                >
                  <span className="block text-lg font-bold">Menu</span>
                  <span className="mt-1 block text-base leading-relaxed text-muted-foreground">
                    For restaurants that want a visual online menu. Prices show on dishes; customers
                    save their order and show it at the counter.
                  </span>
                  <span className="mt-2 block text-sm font-semibold text-primary">
                    Free: customers see first 5 dishes · Pro ₹99/month per outlet shows every dish
                  </span>
                  {/* Mini menu layout preview (decorative) */}
                  <span
                    aria-hidden="true"
                    data-testid="menu-layout-preview"
                    className="mt-4 block rounded-lg border bg-background p-3"
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-5 w-5 shrink-0 rounded-full bg-primary" />
                      <span className="h-2.5 w-24 rounded-full bg-foreground/70" />
                    </span>
                    <span className="mt-3 block h-2 w-16 rounded-full bg-primary/70" />
                    {[0, 1].map((i) => (
                      <span key={i} className="mt-2 flex items-center gap-2">
                        <span className="h-2 w-3/5 rounded-full bg-foreground/60" />
                        <span className="h-px flex-1 bg-border" />
                        <span className="h-2 w-8 rounded-full bg-foreground/40" />
                      </span>
                    ))}
                    <span className="mt-3 block h-2 w-20 rounded-full bg-primary/70" />
                    {[0, 1].map((i) => (
                      <span key={i} className="mt-2 flex items-center gap-2">
                        <span className="h-2 w-2/5 rounded-full bg-foreground/60" />
                        <span className="h-px flex-1 bg-border" />
                        <span className="h-2 w-8 rounded-full bg-foreground/40" />
                      </span>
                    ))}
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={pageType === "shop"}
                  onClick={() => setPageType("shop")}
                  className={`min-h-[44px] rounded-xl border-2 p-4 text-left transition ${pageType === "shop" ? "border-primary bg-primary-soft" : "hover:bg-muted/60"}`}
                >
                  <span className="block text-lg font-bold">Shop</span>
                  <span className="mt-1 block text-base leading-relaxed text-muted-foreground">
                    For sellers who want to create and share a product catalogue. Customers browse
                    your products and order on WhatsApp, with prices and totals.
                  </span>
                  <span className="mt-2 block text-sm font-semibold text-primary">
                    Free: customers see first 5 products · Pro ₹99/month shows every product
                  </span>
                  {/* Mini storefront layout preview (decorative) */}
                  <span
                    aria-hidden="true"
                    data-testid="shop-layout-preview"
                    className="mt-4 block rounded-lg border bg-background p-3"
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-5 w-5 shrink-0 rounded-full bg-primary" />
                      <span className="h-2.5 w-24 rounded-full bg-foreground/70" />
                      <span className="ml-auto h-2.5 w-10 rounded-full bg-muted" />
                    </span>
                    <span className="mt-3 grid grid-cols-2 gap-2">
                      {[0, 1].map((i) => (
                        <span key={i} className="block rounded-md border bg-card p-2">
                          <span className="block h-10 rounded bg-muted" />
                          <span className="mt-2 block h-2 w-4/5 rounded-full bg-foreground/60" />
                          <span className="mt-1.5 block h-2 w-2/5 rounded-full bg-foreground/40" />
                          <span className="mt-2 block h-5 rounded-full bg-primary" />
                        </span>
                      ))}
                    </span>
                  </span>
                </button>
              </div>
              <Button
                onClick={() => void saveType()}
                disabled={busy || !pageType}
                className="mt-8 min-h-[52px] w-full text-lg"
              >
                {busy ? "Saving…" : "Continue"}
              </Button>
            </div>
          )}

          {step === 1 && showCountQuestion && (
            <div>
              <h1 className="text-2xl font-bold">How many restaurants do you run?</h1>
              <p className="mt-1 text-base text-muted-foreground">
                One menu for one restaurant, or one brand with many outlets — pick the setup that
                fits you.
              </p>
              <div className="mt-6 grid gap-3" role="group" aria-label="Number of restaurants">
                <button
                  type="button"
                  aria-pressed={countSelection === "single"}
                  onClick={() => setCountSelection("single")}
                  className={`min-h-[44px] rounded-xl border-2 p-4 text-left transition ${countSelection === "single" ? "border-primary bg-primary-soft" : "hover:bg-muted/60"}`}
                >
                  <span className="block text-lg font-bold">Single Restaurant</span>
                  <span className="mt-1 inline-flex rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                    Most common
                  </span>
                  <span className="mt-1 block text-base leading-relaxed text-muted-foreground">
                    One visual menu, one QR code. Free shows your first 5 dishes to customers, Pro ₹99/month shows every dish. 5 short steps.
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={countSelection === "multi"}
                  onClick={() => setCountSelection("multi")}
                  className={`min-h-[44px] rounded-xl border-2 p-4 text-left transition ${countSelection === "multi" ? "border-primary bg-primary-soft" : "hover:bg-muted/60"}`}
                >
                  <span className="block text-lg font-bold">Multiple Restaurants</span>
                  <span className="mt-1 block text-base leading-relaxed text-muted-foreground">
                    One brand, many outlets. One shared menu you manage per outlet, one bill —
                    ₹99/month per outlet. 8 short steps.
                  </span>
                </button>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Next: Single Restaurant → your business details, then your menu link. Multiple
                Restaurants → your main brand name, your first outlet, more outlets, one shared
                menu, then each outlet&apos;s own menu.
              </p>
              <Button
                onClick={() => {
                  if (countSelection === "single") chooseSingleRestaurant();
                  else if (countSelection === "multi") chooseMultipleRestaurants();
                }}
                disabled={!countSelection}
                className="mt-8 min-h-[52px] w-full text-lg"
              >
                Continue
              </Button>
              <button
                type="button"
                onClick={() => setStep(0)}
                className="mt-3 min-h-[44px] w-full text-base font-medium text-muted-foreground"
              >
                Back
              </button>
            </div>
          )}

          {step === 1 && !showCountQuestion && (
            <form onSubmit={saveBusiness}>
              <h1 className="text-2xl font-bold">About your business</h1>
              <p className="mt-1 text-base text-muted-foreground">
                This is what customers see at the top of your {words.place}. You can change
                everything later.
              </p>

              <div className="mt-6 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-muted"
                  aria-label="Upload business logo"
                >
                  {avatar ? (
                    <img src={avatar} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-2xl font-bold text-muted-foreground">
                      {(name || "?")[0]}
                    </span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 flex justify-center bg-foreground/60 py-1 text-background">
                    <Camera className="h-4 w-4" />
                  </span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) uploadLogo(f); }}
                />
                <div>
                  <p className="text-base font-medium">Business logo</p>
                  <p className="text-sm text-muted-foreground">
                    Optional — if you skip it, we show your business initial instead.
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ob-name" className="text-base font-medium">
                    Business name
                  </Label>
                  <Input
                    id="ob-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isMenuFlow ? "e.g. Spice Route" : "e.g. Priya's Kitchen"}
                    maxLength={60}
                    autoCapitalize="words"
                    enterKeyHint="next"
                    className="min-h-[52px] text-base"
                    autoFocus
                  />
                  {nameError && <p className="text-sm font-medium text-destructive">{nameError}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-category" className="text-base font-medium">
                    Business category{" "}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <div className="relative">
                    <select
                      id="ob-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Choose a category…</option>
                      {businessCategoriesFor(pageType ?? "shop").map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      ▾
                    </span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-bio" className="text-base font-medium">
                    Short description{" "}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Textarea
                    id="ob-bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder={
                      isMenuFlow
                        ? "What do you serve? e.g. North Indian dishes, made fresh in Bandra."
                        : "What do you sell? e.g. Eggless cakes and bakes, made fresh in Pune."
                    }
                    maxLength={160}
                    rows={3}
                    autoCapitalize="sentences"
                    className="text-base"
                  />
                  <p className="text-sm text-muted-foreground">
                    Up to 160 characters, shown under your business name.
                  </p>
                </div>
              </div>

              <Button type="submit" disabled={busy} className="mt-8 min-h-[52px] w-full text-lg">
                {busy ? "Saving…" : "Continue"}
              </Button>
            </form>
          )}

          {step === 10 && (
            <form onSubmit={saveFranchiseDetails}>
              <h1 className="text-2xl font-bold">What&apos;s your main brand name?</h1>
              <p className="mt-1 text-base leading-relaxed text-muted-foreground">
                First your main brand name and city, then your first outlet — and as many more
                outlets as you need, all under the same brand. You can add new outlets anytime from
                your home page, and set a different price per outlet later.
              </p>
              <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base font-semibold text-primary">
                Your menu is free until you start the bill. When you do, it&apos;s ₹99/month per
                outlet — one combined bill for the whole brand.
              </p>
              <div className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ob-fr-name" className="text-base font-medium">
                    Main brand name
                  </Label>
                  <Input
                    id="ob-fr-name"
                    value={frName}
                    onChange={(e) => setFrName(e.target.value)}
                    placeholder="Sunrise Foods"
                    maxLength={80}
                    className="min-h-[52px] text-base"
                    autoComplete="off"
                    autoFocus
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-fr-city" className="text-base font-medium">
                    City
                  </Label>
                  <Input
                    id="ob-fr-city"
                    value={frCity}
                    onChange={(e) => setFrCity(e.target.value)}
                    placeholder="e.g. Mumbai"
                    maxLength={80}
                    className="min-h-[52px] text-base"
                    autoComplete="off"
                    autoCapitalize="words"
                  />
                </div>
                {frError && <p className="text-sm font-medium text-destructive">{frError}</p>}
                {frUnavailable && (
                  <div className="rounded-xl bg-muted p-4">
                    <p className="text-base font-medium">
                      Multiple-restaurant setup is not open yet on this site.
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      You can set up one restaurant now
                      and add the rest later from the dashboard.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setCountChoice("single");
                        setFrUnavailable(false);
                        setStep(1);
                      }}
                      className="mt-3 min-h-[44px] w-full rounded-full bg-primary px-5 text-base font-semibold text-primary-foreground"
                    >
                      Continue with one restaurant for now
                    </button>
                  </div>
                )}
              </div>
              <Button type="submit" disabled={busy} className="mt-8 min-h-[52px] w-full text-lg">
                {busy ? "Saving…" : "Continue"}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setCountChoice(null);
                  setStep(1);
                }}
                className="mt-3 min-h-[44px] w-full text-base font-medium text-muted-foreground"
              >
                Back
              </button>
            </form>
          )}

          {step === 11 && (
            <div>
              <h1 className="text-2xl font-bold">
                {addedOutlets.length === 0
                  ? frName.trim()
                    ? `Add your first outlet to ${frName.trim()}`
                    : "Add your first outlet"
                  : frName.trim()
                    ? `Add another outlet to ${frName.trim()}`
                    : "Add another outlet"}
              </h1>
              {frName.trim() ? (
                <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base font-semibold text-primary">
                  {frJustSaved
                    ? `${frName.trim()} is ready — now add your outlets.`
                    : `Outlets inside ${frName.trim()}.`}
                </p>
              ) : null}
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                Add your first outlet below, then add more outlets under the same brand. Izzy makes
                each outlet&apos;s menu page and QR for you. Each outlet gets its own page (its page
                name below); your brand also has one menu link, chosen later, that shows the shared
                menu. You can add new outlets anytime from your home page.
              </p>
              {addedOutlets.length > 0 ? (
                <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base font-semibold text-primary">
                  Your bill so far: {franchiseBillLine(addedOutlets.length)} — one payment for the
                  whole brand, when you start the bill. Your menu stays live and free until then.
                </p>
              ) : (
                <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base font-semibold text-primary">
                  Free until you start the bill — then ₹99/month per outlet, one combined payment
                  for the whole brand.
                </p>
              )}
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Next: add your first dishes to the shared menu.
              </p>
              {/* Continue sits above the form so it is visible
                  without scrolling on a phone. */}
              {addedOutlets.length > 0 ? (
                <Button onClick={() => setStep(12)} className="mt-4 min-h-[52px] w-full text-lg">
                  Continue to the menu
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep(12)}
                  className="mt-4 min-h-[44px] w-full text-base font-medium text-muted-foreground"
                >
                  Add outlets later from your home page
                </button>
              )}
              {addedOutlets.length > 0 && (
                <ul className="mt-6 space-y-2">
                  {addedOutlets.map((o) => (
                    <li
                      key={o.username}
                      className="flex items-center justify-between gap-2 rounded-xl bg-muted px-4 py-3"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 break-words text-base font-semibold">{o.name}</span>
                        <span className="block break-all text-sm text-muted-foreground">
                          {o.created ? "New · " : ""}@{o.username}
                        </span>
                      </span>
                      <a
                        href={`/${o.username}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 py-2 text-sm font-semibold text-primary"
                      >
                        View
                      </a>
                      <button
                        type="button"
                        onClick={() => void removeOutlet(o)}
                        disabled={!o.outletUserId}
                        className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 py-2 text-sm font-semibold text-destructive disabled:opacity-40"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={createOutlet} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ob-out-name" className="text-base font-medium">
                    Outlet name
                  </Label>
                  <Input
                    id="ob-out-name"
                    value={outName}
                    onChange={(e) => onOutletNameChange(e.target.value)}
                    placeholder="e.g. Shivaji Nagar"
                    maxLength={80}
                    className="min-h-[52px] text-base"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-out-username" className="text-base font-medium">
                    Page name
                  </Label>
                  <Input
                    id="ob-out-username"
                    value={outUsername}
                    onChange={(e) => {
                      setOutUsernameTouched(true);
                      setOutUsername(e.target.value);
                      // Clear a stale "already taken" error as soon
                      // as the page name changes — it is re-checked
                      // on the next submit.
                      setOutError(null);
                    }}
                    placeholder="e.g. shivaji_nagar"
                    maxLength={30}
                    className="min-h-[52px] text-base"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                  <p className="text-sm text-muted-foreground">
                    Suggested from the outlet name — you can change it. The page name is this
                    outlet&apos;s own public link: izzytag.shop/
                    {outUsername.trim() || "shivaji_nagar"}. It is different from your brand menu
                    link, which shows the shared menu. The outlet is managed by your brand — it has
                    no separate login.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-out-area" className="text-base font-medium">
                    Area <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="ob-out-area"
                    value={outArea}
                    onChange={(e) => setOutArea(e.target.value)}
                    placeholder="e.g. Linking Road"
                    maxLength={80}
                    className="min-h-[52px] text-base"
                    autoComplete="off"
                    autoCapitalize="words"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-out-city" className="text-base font-medium">
                    City
                  </Label>
                  <Input
                    id="ob-out-city"
                    value={frCity}
                    disabled
                    className="min-h-[52px] text-base"
                    autoComplete="off"
                  />
                  <p className="text-sm text-muted-foreground">
                    {`All outlets are in ${frCity.trim() || "your brand city"} — set on the previous step.`}
                  </p>
                </div>
                {outError && <p className="text-sm font-medium text-destructive">{outError}</p>}
                {/* The create button stays pinned to the bottom
                    of the screen while the owner scrolls the
                    outlet form on a phone — the form runs past
                    the fold (Area is already below it), and the
                    primary action must be reachable without a
                    full-page scroll. Still the form's own submit
                    button, so Enter and validation behave as
                    before. */}
                <div
                  data-testid="outlet-sticky-actions"
                  className="sticky bottom-0 -mx-6 border-t border-border bg-card px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:-mx-8 sm:px-8"
                >
                  <Button
                    type="submit"
                    disabled={busy}
                    variant="outline"
                    className="min-h-[52px] w-full text-lg"
                  >
                    {busy
                      ? "Creating…"
                      : addedOutlets.length === 0
                        ? "Create my first outlet"
                        : "Create this outlet"}
                  </Button>
                </div>
              </form>
              <button
                type="button"
                onClick={() => {
                  setFrJustSaved(false);
                  setStep(10);
                }}
                className="mt-3 min-h-[44px] w-full text-base font-medium text-muted-foreground"
              >
                Back
              </button>
            </div>
          )}

          {step === 12 && (
            <div>
              <h1 className="text-2xl font-bold">Your shared menu</h1>
              {frName.trim() ? (
                <p className="mt-1 text-base leading-relaxed text-muted-foreground">
                  One shared menu for every outlet in {frName.trim()} — you can set a different
                  price per outlet later.
                </p>
              ) : null}
              <p className="mt-1 text-base leading-relaxed text-muted-foreground">
                Add the dishes every outlet serves. When you continue, the menu is published to all
                your outlets and to your menu link at once — change it once, and every outlet
                updates. You can add more dishes and set a different price per outlet later.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Next: each outlet&apos;s menu, then your menu link.
              </p>
              {addedOutlets.length > 0 ? (
                <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base font-semibold text-primary">
                  Your bill so far: {franchiseBillLine(addedOutlets.length)} — one payment for the
                  whole brand, when you start the bill. Your menu stays live and free until then.
                </p>
              ) : (
                <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base font-semibold text-primary">
                  Free until you start the bill — then ₹99/month per outlet, one combined payment
                  for the whole brand.
                </p>
              )}
              {/* Dishes are added with the SAME "Add Dish" pop-up a
                  single-restaurant owner uses — photos, name, price,
                  category + one option, description. */}
              <Button
                onClick={() => setDishPopup("new")}
                variant="outline"
                className="mt-6 min-h-[52px] w-full text-lg"
              >
                Add Dish
              </Button>
              <Button
                onClick={() => setBulkOpen(true)}
                variant="outline"
                aria-haspopup="dialog"
                className="mt-3 min-h-[52px] w-full text-lg"
              >
                Upload photos in bulk
              </Button>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Upload up to 20 dish photos at once and let AI draft the dishes — check each one,
                add prices, then publish to every outlet.
              </p>
              {addedDishes.length > 0 && (
                <ul className="mt-6 space-y-2">
                  {addedDishes.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-muted px-4 py-3"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block break-words text-base font-semibold">
                          {d.name}
                          {d.price ? ` · ${d.price}` : ""}
                        </span>
                        <span className="line-clamp-2 block break-words text-sm text-muted-foreground">
                          {d.category}
                          {d.description ? ` · ${d.description}` : ""}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setDishPopup(d)}
                        className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 py-2 text-sm font-semibold text-primary"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeDish(d.id)}
                        aria-label={`Delete ${d.name}`}
                        className="min-h-[44px] shrink-0 rounded-full px-3 py-2 text-sm font-semibold text-destructive"
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <ProductFormPopup
                menuMode
                open={dishPopup !== null}
                onOpenChange={(o) => {
                  if (!o) setDishPopup(null);
                }}
                userId={acc.user.id}
                link={dishPopup && dishPopup !== "new" ? franchiseDishToLinkRow(dishPopup) : null}
                onSaveNew={(data) => void savePopupDish(data)}
                onSaveEdit={(id, data) => void savePopupDish(data, id)}
                onDelete={(id) => void removeDish(id)}
              />
              {franchiseId && (
                <FranchiseBulkMenuPopup
                  open={bulkOpen}
                  onOpenChange={setBulkOpen}
                  franchiseId={franchiseId}
                  userId={acc.user.id}
                  existingTitles={addedDishes.map((d) => d.name)}
                  onDishesAdded={(dishes) =>
                    setAddedDishes((prev) => [
                      ...prev,
                      ...dishes.filter((d) => !prev.some((existing) => existing.id === d.id)),
                    ])
                  }
                />
              )}
              {/* Preview first, publish second: the owner checks the
                  menu exactly as customers will see it before the
                  publish button below it. */}
              <div className="mt-6">
                <FranchiseMenuPreview
                  heading="Preview before you publish"
                  franchiseName={frName.trim() || "Your restaurant"}
                  dishes={menuPreviewDishes}
                />
              </div>
              <Button
                onClick={() => void publishMenuAndContinue()}
                disabled={busy}
                className="mt-6 min-h-[52px] w-full text-lg"
              >
                {busy
                  ? "Publishing…"
                  : addedDishes.length > 0
                    ? "Publish menu & continue"
                    : "Continue without dishes — add them later"}
              </Button>
              {addedDishes.length === 0 && (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Skipping means your menu starts empty — you can add dishes any time in Menu items.
                </p>
              )}
              <button
                type="button"
                onClick={() => setStep(11)}
                className="mt-3 min-h-[44px] w-full text-base font-medium text-muted-foreground"
              >
                Back
              </button>
            </div>
          )}

          {step === 13 && (
            <div>
              <h1 className="text-2xl font-bold">Each outlet&apos;s menu</h1>
              <p className="mt-1 text-base leading-relaxed text-muted-foreground">
                Every outlet starts with the full shared menu. Remove dishes an outlet doesn&apos;t
                serve, and move dishes up or down to set the order customers see. The shared menu
                itself stays the same.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Next: your menu link, then you&apos;re done.
              </p>
              {addedOutlets.length > 0 && (
                <p className="mt-3 rounded-xl bg-primary-soft px-4 py-3 text-base font-semibold text-primary">
                  Your bill so far: {franchiseBillLine(addedOutlets.length)} — one payment for the
                  whole brand, when you start the bill. Your menu stays live and free until then.
                </p>
              )}
              {outletMenusLoading ? (
                <p className="mt-6 text-base text-muted-foreground">
                  Loading each outlet&apos;s menu…
                </p>
              ) : addedOutlets.length === 0 ? (
                <div className="mt-6 rounded-xl bg-muted p-4">
                  <p className="text-base font-medium">No outlets yet.</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Add outlets from your home page later — each one starts with the full shared
                    menu when you add it.
                  </p>
                </div>
              ) : addedDishes.length === 0 ? (
                <div className="mt-6 rounded-xl bg-muted p-4">
                  <p className="text-base font-medium">No dishes in the shared menu yet.</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Go back and add your first dishes — then each outlet&apos;s menu starts with all
                    of them.
                  </p>
                </div>
              ) : (
                addedOutlets.map((outlet) => {
                  if (!outlet.outletUserId) return null;
                  const rows = outletMenuRows(outlet.outletUserId);
                  const visible = rows.filter((r) => !r.hidden);
                  const removed = rows.filter((r) => r.hidden);
                  return (
                    <section
                      key={outlet.username}
                      data-testid={`outlet-menu-${outlet.username}`}
                      aria-label={`${outlet.name} menu`}
                      className="mt-6"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-lg font-bold">{outlet.name}</h2>
                        <a
                          href={`/${outlet.username}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 py-2 text-sm font-semibold text-primary"
                        >
                          View
                        </a>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {`@${outlet.username} · ${frCity.trim() || "your brand city"}`}
                      </p>
                      <ul className="mt-3 space-y-2">
                        {visible.map((row, i) => (
                          <li
                            key={row.dish.id}
                            className="flex items-center gap-2 rounded-xl bg-muted px-4 py-3"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block line-clamp-2 break-words text-base font-semibold">
                                {`${row.dish.name} · ${row.dish.price}`}
                              </span>
                              <span className="block line-clamp-2 break-words text-sm text-muted-foreground">
                                {row.dish.category}
                              </span>
                            </span>
                            <span className="flex shrink-0 flex-col">
                              <button
                                type="button"
                                aria-label={`Move ${row.dish.name} up`}
                                disabled={i === 0}
                                onClick={() =>
                                  moveOutletDish(outlet.outletUserId!, row.dish.id, -1)
                                }
                                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 text-muted-foreground hover:text-foreground disabled:opacity-30"
                              >
                                <ChevronUp className="h-5 w-5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Move ${row.dish.name} down`}
                                disabled={i === visible.length - 1}
                                onClick={() => moveOutletDish(outlet.outletUserId!, row.dish.id, 1)}
                                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 text-muted-foreground hover:text-foreground disabled:opacity-30"
                              >
                                <ChevronDown className="h-5 w-5" />
                              </button>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setOutletDishHidden(outlet.outletUserId!, row.dish.id, true)
                              }
                              className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 py-2 text-sm font-semibold text-destructive"
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                      {removed.length > 0 && (
                        <div className="mt-3">
                          <p className="text-sm font-medium text-muted-foreground">
                            {`Not served at ${outlet.name}:`}
                          </p>
                          <ul className="mt-2 space-y-2">
                            {removed.map((row) => (
                              <li
                                key={row.dish.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-dashed px-4 py-3"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block line-clamp-2 break-words text-base text-muted-foreground">
                                    {`${row.dish.name} · ${row.dish.price}`}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOutletDishHidden(outlet.outletUserId!, row.dish.id, false)
                                  }
                                  className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 py-2 text-sm font-semibold text-primary"
                                >
                                  Add back
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  );
                })
              )}
              <Button
                onClick={() => void saveOutletMenusAndContinue()}
                disabled={busy}
                className="mt-6 min-h-[52px] w-full text-lg"
              >
                {busy ? "Saving…" : "Continue to menu link"}
              </Button>
              <button
                type="button"
                onClick={() => setStep(12)}
                className="mt-3 min-h-[44px] w-full text-base font-medium text-muted-foreground"
              >
                Back
              </button>
            </div>
          )}

          {step === 2 && (
            <form onSubmit={saveWhatsapp}>
              <h1 className="text-2xl font-bold">Where should your customers contact you?</h1>
              <p className="mt-1 text-base leading-relaxed text-muted-foreground">
                When a customer taps Order on one of your products, WhatsApp opens a conversation
                with this number — with the product already in the message. You chat and arrange
                payment and delivery directly.
              </p>

              <div className="mt-6 space-y-1.5">
                <Label htmlFor="ob-wa" className="text-base font-medium">
                  WhatsApp number
                </Label>
                <div className="flex gap-2">
                  <div className="relative w-[7.5rem] shrink-0">
                    <select
                      aria-label="Country code"
                      value={cc}
                      onChange={(e) => setCc(e.target.value)}
                      className={selectClass}
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.name} value={c.code}>
                          +{c.code} {c.name}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">
                      ▾
                    </span>
                  </div>
                  <Input
                    id="ob-wa"
                    value={national}
                    onChange={(e) => setNational(e.target.value)}
                    placeholder="98765 43210"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    enterKeyHint="go"
                    className="min-h-[52px] flex-1 text-base"
                    autoFocus
                  />
                </div>
                {waError && <p className="text-sm font-medium text-destructive">{waError}</p>}
                <p className="text-sm text-muted-foreground">
                  Use the number on the phone where you reply to customers. You can change it later
                  in My Shop.
                </p>
              </div>

              {/* Example of what the customer sees */}
              <div
                className="mt-6 rounded-xl border bg-background p-4"
                aria-label="Example WhatsApp conversation"
              >
                <div className="flex items-center gap-3 border-b pb-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-whatsapp text-sm font-bold text-whatsapp-foreground">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-base font-semibold leading-tight">
                      {name.trim() || "Your business"}
                    </p>
                    <p className="text-sm text-muted-foreground">WhatsApp</p>
                  </div>
                </div>
                <p className="mt-3 max-w-[85%] rounded-xl rounded-tl-sm bg-card p-3 leading-relaxed">
                  Hi! I&apos;m interested in &quot;Chocolate cake&quot; (₹499) listed on{" "}
                  {name.trim() || "Your business"}&apos;s izzy shop. Could you please share more
                  details?
                  <span className="mt-1 block text-sm text-muted-foreground">
                    This message is written for the customer — they just tap send.
                  </span>
                </p>
                <p className="mt-3 text-center text-sm text-muted-foreground">
                  An example — the chat opens on your number.
                </p>
              </div>

              <Button type="submit" disabled={busy} className="mt-8 min-h-[52px] w-full text-lg">
                {busy ? "Saving…" : "Continue"}
              </Button>
              {/* Skippable: the storefront degrades gracefully without a
                  number, and the seller is reminded in My Shop and on
                  the Products page. A number that IS entered is still
                  fully validated by saveWhatsapp above. */}
              <button
                type="button"
                onClick={() => setStep(3)}
                className="mt-3 min-h-[44px] w-full text-base font-medium text-primary"
              >
                Skip for now
              </button>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="mt-1 min-h-[44px] w-full text-base font-medium text-muted-foreground"
              >
                Back
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={saveUsername}>
              <h1 className="text-2xl font-bold">Create your {words.place} link</h1>
              <p className="mt-1 text-base leading-relaxed text-muted-foreground">
                {isMenuFlow
                  ? "This is the link you share with customers — on your tables, in your Instagram bio, anywhere. Choose something short that matches your business name."
                  : "This is the link you share with customers — in your Instagram bio, on WhatsApp, anywhere. Choose something short that matches your business name."}
              </p>
              <p className="mt-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                3–30 lowercase letters, numbers or _ only. Hyphens and spaces are removed.
              </p>
              <div className="mt-4 flex items-center rounded-lg border bg-background pl-3 focus-within:ring-2 focus-within:ring-ring">
                <span className="max-w-[46%] shrink-0 truncate text-sm text-muted-foreground">
                  {origin || "izzytag.shop"}/
                </span>
                <Input
                  autoFocus
                  value={raw}
                  onChange={(e) => {
                    setRaw(e.target.value);
                    // A stale "taken" error from a failed Skip must
                    // not sit under the field while the owner types
                    // a new link of their own.
                    setSkipLinkError(null);
                  }}
                  className="h-[52px] min-w-0 flex-1 border-0 pl-1 text-base shadow-none focus-visible:ring-0"
                  placeholder="yourbusiness"
                  maxLength={30}
                  aria-label={`${isMenuFlow ? "Menu" : "Shop"} username`}
                />
              </div>
              {linkSuggestion && linkSuggestion !== u && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Suggested from your name:{" "}
                  <button
                    type="button"
                    onClick={() => setRaw(linkSuggestion)}
                    className="inline-flex min-h-[44px] items-center font-semibold text-primary"
                  >
                    @{linkSuggestion}
                  </button>
                </p>
              )}
              {raw && u !== raw && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Your {words.place} link will be:{" "}
                  <span className="font-semibold text-foreground">
                    {origin || "izzytag.shop"}/{u || "…"}
                  </span>
                </p>
              )}
              {uErr && u && <p className="mt-2 text-sm font-medium text-destructive">{uErr}</p>}
              {!uErr && availability === "checking" && (
                <p className="mt-2 text-sm text-muted-foreground">Checking…</p>
              )}
              {!uErr && availability === "available" && (
                <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-green-600">
                  <Check className="h-4 w-4" /> Available
                </p>
              )}
              {!uErr && availability === "taken" && (
                <p className="mt-2 text-sm font-medium text-destructive">
                  That username is taken — try another.
                </p>
              )}
              <Button
                type="submit"
                disabled={!u || !!uErr || availability !== "available" || busy}
                className="mt-6 min-h-[52px] w-full text-lg"
              >
                {busy ? "Creating…" : `Confirm my ${words.place} link`}
              </Button>
              <button
                type="button"
                onClick={() => void skipWithSuggestion()}
                disabled={busy}
                className="mt-3 min-h-[44px] w-full text-base font-medium text-primary"
              >
                {busy
                  ? "Setting up…"
                  : linkSuggestion
                    ? `Skip — use @${linkSuggestion}`
                    : "Skip for now"}
              </button>
              {skipLinkError && (
                <p className="mt-2 text-sm font-medium text-destructive">{skipLinkError}</p>
              )}
              <button
                type="button"
                onClick={() => setStep(isMulti ? 13 : isMenuFlow ? 1 : 2)}
                className="mt-3 min-h-[44px] w-full text-base font-medium text-muted-foreground"
              >
                Back
              </button>
            </form>
          )}

          {step === 4 && (
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
                <PartyPopper className="h-7 w-7" />
              </span>
              <h1 className="mt-4 text-3xl font-bold">Your business is ready to get started!</h1>
              <p className="mt-2 text-base leading-relaxed text-muted-foreground">
                {isMulti
                  ? `Your brand ${frName.trim() || "is ready"}. ${addedOutlets.length > 0 ? `${addedOutlets.length} outlet${addedOutlets.length === 1 ? "" : "s"} linked` : "Add outlets from your home page"}, and your menu is shared across them — each outlet shows the menu you chose for it. Your menu is live now — the bill starts only when you start it from your home page.`
                  : `Your ${words.place} is live at its link. Add your first ${words.item} from the dashboard and it will appear there straight away.`}
                {isMenuFlow && !isMulti && <> Group dishes under {MENU_CATEGORIES.join(", ")}.</>}
              </p>
              <p className="mt-4 rounded-xl bg-primary-soft px-4 py-3 text-left text-base leading-relaxed text-primary">
                {isMulti
                  ? "From one dashboard: add new outlets anytime, create and upload dishes to the shared menu, edit or delete dishes, manage each outlet's menu separately, customise colours and style, and preview before you publish."
                  : isMenuFlow
                    ? "From your dashboard: create and upload dishes, edit or delete them, customise your menu colours and style, and preview your menu before customers see it."
                    : "From your dashboard: create and upload products, edit or delete them, customise your shop colours and style, and preview your catalogue before customers see it."}
              </p>
              <dl className="mt-6 space-y-3 rounded-xl bg-muted p-4 text-left">
                <div>
                  <dt className="text-sm text-muted-foreground">Business</dt>
                  <dd className="text-base font-semibold">
                    {isMulti
                      ? frName.trim() || savedUsername
                      : name.trim() || acc.profile.display_name || savedUsername}
                  </dd>
                </div>
                {isMulti && (
                  <div>
                    <dt className="text-sm text-muted-foreground">Brand bill</dt>
                    <dd className="text-base font-semibold">
                      {addedOutlets.length > 0
                        ? `${franchiseBillLine(addedOutlets.length)} — start it from your home page`
                        : "₹99/month per outlet — add outlets to see your bill"}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-sm text-muted-foreground">
                    {isMenuFlow ? "Menu link" : "Shop link"}
                  </dt>
                  <dd className="break-all text-base font-semibold text-primary">
                    {origin || "izzytag.shop"}/{savedUsername}
                  </dd>
                  <button
                    type="button"
                    onClick={() => void copyMenuLink()}
                    className="mt-2 min-h-[44px] w-full rounded-full border text-base font-semibold"
                  >
                    Copy {isMenuFlow ? "menu" : "shop"} link
                  </button>
                </div>
                {isMenuFlow ? (
                  <div>
                    <dt className="text-sm text-muted-foreground">Table QR</dt>
                    <dd className="text-base font-semibold">Print it from your dashboard</dd>
                  </div>
                ) : (
                  <div>
                    <dt className="text-sm text-muted-foreground">WhatsApp for orders</dt>
                    <dd className="text-base font-semibold">
                      {savedWhatsapp ? maskWhatsapp(savedWhatsapp) : "Not added yet"}
                    </dd>
                  </div>
                )}
              </dl>
              <Button
                onClick={() => navigate({ to: isMulti ? "/dashboard/franchise" : "/dashboard" })}
                className="mt-8 min-h-[52px] w-full text-lg"
              >
                {isMulti ? "Go to your home page" : "Go to dashboard"}
              </Button>
              <Button variant="outline" asChild className="mt-3 min-h-[52px] w-full text-lg">
                <a href={`/${savedUsername}`} target="_blank" rel="noreferrer">
                  Preview my {words.place}
                </a>
              </Button>
            </div>
          )}
        </div>

        {step < 4 && (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Your answers save as you go — you can leave and pick up where you left off.
          </p>
        )}
      </div>
    </div>
  );
}
