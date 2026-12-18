import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  describeOutletUsernameProblem,
  franchiseMonthlyBill,
  isMissingFranchiseDishColumnError,
  isMissingFranchiseTableError,
  isValidOutletUsername,
  normalizeDishPrice,
  normalizeFranchiseDishRow,
  outletMenuItems,
  parseOutletUsername,
  publishRowsForOutlet,
  supabaseStorageObjectPath,
  validateBulkFranchiseDishes,
  validateFranchiseDish,
  validateFranchiseName,
  type FranchiseMasterDish,
} from "./franchise";
import { THEMES } from "./themes";
import {
  isMissingBrandColorColumnError,
  parseBrandColors,
  serializeBrandColors,
} from "./brand-color";

/**
 * Real franchise feature server functions (migration 0019).
 *
 * Security shape (mirrors partners.functions.ts):
 * - The head-office owner signs in first, then creates a franchise
 *   and manages it from the signed-in dashboard. Every write goes
 *   through these server functions with validation — never a direct
 *   browser insert. The franchise tables have no anon/authenticated
 *   write policies (migration 0019); everything writes as service
 *   role, always scoped to the caller's franchise.
 * - Outlets are CREATED in place, or re-linked by username only
 *   when the page is one this owner already created as a managed
 *   outlet (see addFranchiseOutletCore — linking an arbitrary
 *   existing page by its public username would hand a stranger
 *   control of that page, so it is refused):
 *   createFranchiseOutlet makes a real menu-mode auth user +
 *   profile for the outlet (email is a managed placeholder,
 *   password random and never shown — no separate outlet login
 *   in v1; the head office manages the outlet from its own
 *   dashboard). A created outlet gets the master menu published
 *   to it at once. The server looks the profile up, requires
 *   menu mode, and refuses an outlet already linked to another
 *   franchise. The head office never writes to an outlet's own
 *   dishes — publish only replaces rows marked with
 *   links.franchise_dish_id.
 * - Billing: one Razorpay subscription, quantity = outlet count,
 *   on the existing ₹99/month INR plan. Activation happens only
 *   after the server re-fetches the subscription from Razorpay,
 *   checks notes.franchise_id + notes.user_id, and verifies the
 *   HMAC signature. Renewals and cancellation arrive via the
 *   webhook (razorpay-webhook.server.ts, franchise branch).
 * - Outlet Pro is a mirror of the franchise bill (see
 *   activateFranchiseSubscription): an outlet that already pays
 *   Pro individually is never overwritten.
 *
 * Graceful degradation: until migration 0019 is applied, the
 * franchise tables do not exist. Every function detects that
 * error and reports the feature as unavailable instead of failing.
 */

async function loadAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

type AdminClient = Awaited<ReturnType<typeof loadAdmin>>;

/**
 * Fresh signed URLs for stored dish photos. Photos live in the
 * private catalogue bucket; the stored signed URL can stop
 * loading if its token was damaged when saved (the old
 * 500-char cap truncated long signed URLs — broken-image icon
 * on the Menu card, Mukesh 2026-12-13). The bucket + path in
 * the stored URL still identify the photo, so mint a fresh
 * signed URL on read: existing dishes show their photo again
 * with no re-upload. Non-storage URLs pass through untouched,
 * and any signing failure keeps the stored URL.
 */
async function refreshPhotoUrls(
  admin: AdminClient,
  urls: string[],
  allowedOwnerIds: ReadonlySet<string>,
): Promise<string[]> {
  const cache = new Map<string, string>();
  const out: string[] = [];
  for (const url of urls) {
    const object = supabaseStorageObjectPath(url);
    // Security (backend audit 2026-12-18): only re-sign photos
    // owned by this franchise/outlet. A stored URL naming
    // another user's object path must never mint a fresh
    // signed URL for it. Host must be our Supabase origin too.
    const ownerSegment = object?.path.split("/")[0] ?? "";
    let hostOk = false;
    try {
      const expected = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
      hostOk = !!expected && new URL(url).origin === new URL(expected).origin;
    } catch { hostOk = false; }
    if (!object || object.bucket !== "catalogue" || !hostOk || !allowedOwnerIds.has(ownerSegment)) {
      out.push(url);
      continue;
    }
    const key = `${object.bucket}/${object.path}`;
    let fresh = cache.get(key);
    if (!fresh) {
      try {
        const { data, error } = await admin.storage
          .from(object.bucket)
          .createSignedUrl(object.path, 60 * 60 * 24 * 365 * 10);
        fresh = !error && data?.signedUrl ? data.signedUrl : url;
      } catch {
        fresh = url;
      }
      cache.set(key, fresh);
    }
    out.push(fresh);
  }
  return out;
}

async function refreshDishPhotos<T extends { image: string | null; imageUrls: string[] }>(
  admin: AdminClient,
  dishes: T[],
  allowedOwnerIds: ReadonlySet<string>,
): Promise<T[]> {
  return Promise.all(
    dishes.map(async (dish) => {
      if (dish.imageUrls.length === 0) return dish;
      const imageUrls = await refreshPhotoUrls(admin, dish.imageUrls, allowedOwnerIds);
      return { ...dish, imageUrls, image: imageUrls[0] ?? dish.image };
    }),
  );
}

type FranchiseRow = {
  id: string;
  owner_user_id: string;
  name: string;
  city: string | null;
  created_at: string | null;
};

async function loadOwnedFranchise(
  admin: AdminClient,
  userId: string,
): Promise<{ franchise: FranchiseRow | null; unavailable: boolean }> {
  const { data, error } = await admin
    .from("franchises")
    .select("id, owner_user_id, name, city, created_at")
    .eq("owner_user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) {
    if (isMissingFranchiseTableError(error)) return { franchise: null, unavailable: true };
    throw new Error("Could not load your franchise. Please try again.");
  }
  return { franchise: (data as FranchiseRow | null) ?? null, unavailable: false };
}

async function requireOwnedFranchise(
  admin: AdminClient,
  userId: string,
  franchiseId: string,
): Promise<FranchiseRow> {
  const { data, error } = await admin
    .from("franchises")
    .select("id, owner_user_id, name, city, created_at")
    .eq("id", franchiseId)
    .eq("owner_user_id", userId)
    .maybeSingle();
  if (error) {
    if (isMissingFranchiseTableError(error)) throw new Error("Franchise is not set up yet.");
    throw new Error("Could not load your franchise. Please try again.");
  }
  if (!data) throw new Error("That franchise was not found on your account.");
  return data as FranchiseRow;
}

type FranchiseOutletRow = {
  outlet_user_id: string;
  outlet_username: string;
  name: string;
  area: string | null;
  landmark: string | null;
};

/** The outlet row, or null when it is not part of this franchise. */
async function loadFranchiseOutlet(
  admin: AdminClient,
  franchiseId: string,
  outletUserId: string,
): Promise<FranchiseOutletRow | null> {
  const { data, error } = await admin
    .from("franchise_outlets")
    .select("outlet_user_id, outlet_username, name, area, landmark")
    .eq("franchise_id", franchiseId)
    .eq("outlet_user_id", outletUserId)
    .maybeSingle();
  if (error) {
    if (isMissingFranchiseTableError(error)) throw new Error("Franchise is not set up yet.");
    throw new Error("Could not load that outlet. Please try again.");
  }
  return (data as FranchiseOutletRow | null) ?? null;
}

export type FranchiseOutletView = {
  outletUserId: string;
  outletUsername: string;
  name: string;
  area: string;
  landmark: string;
  liveDishCount: number;
  coveredByFranchiseBill: boolean;
  /** Live toggle (Mukesh 2026-12-13): outlet profile's
      whatsapp_orders_enabled — false pauses ordering/saved
      order on that outlet's page. Absent = live. */
  live?: boolean;
  /** Subscription gating (2026-12-16): outlet has active Pro. */
  pro?: boolean;
  /** Public link live: first outlet always, later outlets only when Pro. */
  publicLive?: boolean;
};

export type FranchiseDishView = {
  id: string;
  name: string;
  description: string;
  price: string;
  image: string | null;
  /** All photos (migration 0020); [image] before it is applied. */
  imageUrls: string[];
  category: string;
  /** One option, as the "Add Dish" form saves it (migration 0020). */
  optionLabel: string | null;
  options: string[];
  optionPrices: string[];
  position: number;
};

/**
 * Read the master dishes with the migration-0020 columns when
 * they exist, and without them when the update has not been
 * applied yet — the old columns are the fallback, so the menu
 * keeps working either way. Returns the rows normalised to
 * the full dish shape, or the raw error when even the old
 * columns cannot be read (e.g. the franchise tables are
 * missing entirely).
 */
async function selectFranchiseDishes(
  admin: AdminClient,
  franchiseId: string,
): Promise<
  | { data: FranchiseMasterDish[]; error: null }
  | { data: null; error: { code?: string; message?: string } }
> {
  const { data: ownerRow } = await admin
    .from("franchises")
    .select("owner_user_id")
    .eq("id", franchiseId)
    .maybeSingle();
  const allowedOwners = new Set<string>(
    ownerRow?.owner_user_id ? [ownerRow.owner_user_id as string] : [],
  );
  const full = await admin
    .from("franchise_dishes")
    .select(
      "id, name, description, price, image, image_urls, category, option_label, options, option_prices, position",
    )
    .eq("franchise_id", franchiseId)
    .order("position", { ascending: true });
  if (!full.error) {
    const rows = ((full.data ?? []) as Record<string, unknown>[]).map((r) => ({
      ...(r as unknown as FranchiseMasterDish),
      ...normalizeFranchiseDishRow({
        image: (r as { image?: string | null }).image ?? null,
        image_urls: (r as { image_urls?: string[] | null }).image_urls ?? null,
        option_label: (r as { option_label?: string | null }).option_label ?? null,
        options: (r as { options?: string[] | null }).options ?? null,
        option_prices: (r as { option_prices?: string[] | null }).option_prices ?? null,
      }),
    }));
    return { data: await refreshDishPhotos(admin, rows, allowedOwners), error: null };
  }
  if (!isMissingFranchiseDishColumnError(full.error)) {
    return { data: null, error: full.error };
  }
  const legacy = await admin
    .from("franchise_dishes")
    .select("id, name, description, price, image, category, position")
    .eq("franchise_id", franchiseId)
    .order("position", { ascending: true });
  if (legacy.error) return { data: null, error: legacy.error };
  const rows = ((legacy.data ?? []) as Record<string, unknown>[]).map((r) => ({
    ...(r as unknown as FranchiseMasterDish),
    ...normalizeFranchiseDishRow({
      image: (r as { image?: string | null }).image ?? null,
    }),
  }));
  return { data: await refreshDishPhotos(admin, rows, allowedOwners), error: null };
}

export type FranchiseDashboardData =
  | { available: false }
  | {
      available: true;
      franchise: null;
      prefill: { name: string; city: string };
    }
  | {
      available: true;
      franchise: {
        id: string;
        name: string;
        city: string;
        createdAt: string | null;
        outlets: FranchiseOutletView[];
        dishes: FranchiseDishView[];
        overrides: { dishId: string; outletUserId: string; price: string }[];
        billing: {
          status: "none" | "active" | "cancelled";
          outletCount: number;
          amountInr: number;
          periodEnd: string | null;
          razorpaySubscriptionId: string | null;
        };
      };
    };

export const franchiseDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FranchiseDashboardData> => {
    const admin = await loadAdmin();
    const { franchise, unavailable } = await loadOwnedFranchise(admin, context.userId);
    if (unavailable) return { available: false };
    if (!franchise) {
      const { data: profile } = await admin
        .from("profiles")
        .select("display_name, bio")
        .eq("id", context.userId)
        .maybeSingle();
      // Pre-fill the franchise name ONLY from a business name
      // the owner actually saved: a fresh profile's display_name
      // is pre-filled by the signup trigger from the email
      // address, and that must never become the restaurant's
      // name. The business step always writes bio (empty string
      // when left blank), while a fresh profile's bio is null —
      // so bio === null means "never typed a name", and the
      // field starts empty.
      const savedName =
        (profile as { display_name?: string | null; bio?: string | null } | null)?.bio !== null
          ? ((profile as { display_name?: string | null } | null)?.display_name ?? "")
          : "";
      return {
        available: true,
        franchise: null,
        prefill: {
          name: savedName,
          city: "",
        },
      };
    }

    const [outletsRes, dishesRes, overridesRes, subRes] = await Promise.all([
      admin
        .from("franchise_outlets")
        .select("outlet_user_id, outlet_username, name, area, landmark")
        .eq("franchise_id", franchise.id)
        .order("created_at", { ascending: true }),
      selectFranchiseDishes(admin, franchise.id),
      admin
        .from("franchise_price_overrides")
        .select("dish_id, outlet_user_id, price")
        .eq("franchise_id", franchise.id),
      admin
        .from("franchise_subscriptions")
        .select("status, outlet_count, current_period_end, razorpay_subscription_id, updated_at")
        .eq("franchise_id", franchise.id)
        .maybeSingle(),
    ]);
    for (const res of [outletsRes, dishesRes, overridesRes, subRes]) {
      if (res.error) {
        if (isMissingFranchiseTableError(res.error)) return { available: false };
        throw new Error("Could not load your franchise. Please try again.");
      }
    }

    const outlets = (outletsRes.data ?? []) as {
      outlet_user_id: string;
      outlet_username: string;
      name: string;
      area: string | null;
      landmark: string | null;
    }[];
    const dishes = (dishesRes.data ?? []) as FranchiseDishView[];
    const overrides = (
      (overridesRes.data ?? []) as { dish_id: string; outlet_user_id: string; price: string }[]
    ).map((o) => ({ dishId: o.dish_id, outletUserId: o.outlet_user_id, price: o.price }));
    const sub = subRes.data as {
      status?: string | null;
      outlet_count?: number | null;
      current_period_end?: string | null;
      razorpay_subscription_id?: string | null;
      updated_at?: string | null;
    } | null;
    const billingActive = sub?.status === "active";
    const billAmount = franchiseMonthlyBill(outlets.length);

    // Per-outlet live dish count (franchise-published dishes only)
    // and whether the outlet is covered by the active franchise bill.
    const dishIds = dishes.map((d) => d.id);
    const outletViews: FranchiseOutletView[] = [];
    for (const [outletIndex, outlet] of outlets.entries()) {
      let outletTheme = "light";
      let outletLive = true;
      let outletBrandColor: string | null = null;
      {
        const full = await admin
          .from("profiles")
          .select("theme, brand_color, whatsapp_orders_enabled")
          .eq("id", outlet.outlet_user_id)
          .maybeSingle();
        if (!full.error && full.data) {
          const row = full.data as {
            theme?: string | null;
            brand_color?: string | null;
            whatsapp_orders_enabled?: boolean | null;
          };
          outletTheme = row.theme ?? "light";
          outletBrandColor = row.brand_color ?? null;
          outletLive = row.whatsapp_orders_enabled !== false;
        } else if (full.error && isMissingBrandColorColumnError(full.error)) {
          const legacy = await admin
            .from("profiles")
            .select("theme")
            .eq("id", outlet.outlet_user_id)
            .maybeSingle();
          if (!legacy.error && legacy.data) {
            outletTheme = (legacy.data as { theme?: string | null }).theme ?? "light";
          }
        }
      }

      let liveDishCount = 0;
      if (dishIds.length > 0) {
        const { count } = await admin
          .from("links")
          .select("id", { count: "exact", head: true })
          .eq("user_id", outlet.outlet_user_id)
          .eq("kind", "product")
          .eq("enabled", true)
          .in("franchise_dish_id", dishIds);
        liveDishCount = count ?? 0;
      }
      let covered = false;
      let outletPro = false;
      {
        const { data: outletSub } = await admin
          .from("subscriptions")
          .select("plan, status, razorpay_subscription_id, current_period_end")
          .eq("user_id", outlet.outlet_user_id)
          .maybeSingle();
        const row = outletSub as {
          plan?: string; status?: string;
          razorpay_subscription_id?: string | null;
          current_period_end?: string | null;
        } | null;
        outletPro =
          row?.plan === "pro" &&
          row?.status === "active" &&
          (!row.current_period_end || new Date(row.current_period_end) > new Date());
        covered =
          billingActive &&
          outletPro &&
          !!sub?.razorpay_subscription_id &&
          row?.razorpay_subscription_id === sub.razorpay_subscription_id;
      }
      outletViews.push({
        outletUserId: outlet.outlet_user_id,
        outletUsername: outlet.outlet_username,
        name: outlet.name,
        area: outlet.area ?? "",
        landmark: outlet.landmark ?? "",
        liveDishCount,
        coveredByFranchiseBill: covered,
        live: outletLive,
        pro: outletPro,
        publicLive: outletIndex === 0 || outletPro,
      });
    }

    return {
      available: true,
      franchise: {
        id: franchise.id,
        name: franchise.name,
        city: franchise.city ?? "",
        createdAt: franchise.created_at ?? null,
        outlets: outletViews,
        dishes,
        overrides,
        billing: {
          status: billingActive ? "active" : sub?.status === "cancelled" ? "cancelled" : "none",
          outletCount: outlets.length,
          amountInr: billAmount,
          periodEnd: sub?.current_period_end ?? null,
          razorpaySubscriptionId: sub?.razorpay_subscription_id ?? null,
        },
      },
    };
  });

export type FranchiseMutationOutcome =
  { ok: true } | { ok: false; error: string } | { ok: false; unavailable: true };

function mutationError(error: unknown): FranchiseMutationOutcome {
  if (isMissingFranchiseTableError(error as { code?: string; message?: string }))
    return { ok: false, unavailable: true };
  return {
    ok: false,
    error: error instanceof Error ? error.message : "Something went wrong. Please try again.",
  };
}

export type CreateFranchiseOutcome =
  | { ok: true; franchiseId: string }
  | { ok: false; error: string }
  | { ok: false; unavailable: true };

export const createFranchise = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { name: string; city: string }) => ({
    name: String(d.name ?? ""),
    city: String(d.city ?? ""),
  }))
  .handler(async ({ context, data }): Promise<CreateFranchiseOutcome> => {
    const name = validateFranchiseName(data.name);
    if (!name.ok) return { ok: false, error: name.error };
    const city = data.city.trim().slice(0, 80);
    try {
      const admin = await loadAdmin();
      const existing = await loadOwnedFranchise(admin, context.userId);
      if (existing.unavailable) return { ok: false, unavailable: true };
      if (existing.franchise)
        return {
          ok: false,
          error: "You already have a franchise. One head-office account runs one franchise.",
        };
      // Return the new id with the create: the caller advances on
      // this alone. It used to return only { ok: true } and the
      // caller had to load the dashboard a second time to learn
      // the id — when that load failed, the franchise was created
      // but the screen never advanced.
      const { data: inserted, error } = await admin
        .from("franchises")
        .insert({
          owner_user_id: context.userId,
          name: name.value,
          city,
        })
        .select("id")
        .single();
      if (error) {
        if (isMissingFranchiseTableError(error)) return { ok: false, unavailable: true };
        return {
          ok: false,
          error: error.message ?? "Could not create the franchise. Please try again.",
        };
      }
      const franchiseId = (inserted as { id?: string } | null)?.id;
      if (!franchiseId)
        return { ok: false, error: "Could not create the franchise. Please try again." };
      return { ok: true, franchiseId };
    } catch (e) {
      const outcome = mutationError(e);
      return outcome.ok
        ? { ok: false, error: "Could not create the franchise. Please try again." }
        : outcome;
    }
  });

export const updateFranchise = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string; name: string; city: string }) => ({
    franchiseId: String(d.franchiseId ?? ""),
    name: String(d.name ?? ""),
    city: String(d.city ?? ""),
  }))
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    const name = validateFranchiseName(data.name);
    if (!name.ok) return { ok: false, error: name.error };
    const city = data.city.trim().slice(0, 80);
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const { error } = await admin
        .from("franchises")
        .update({ name: name.value, city, updated_at: new Date().toISOString() })
        .eq("id", franchise.id);
      if (error) return mutationError(error);
      return { ok: true };
    } catch (e) {
      return mutationError(e);
    }
  });

export type AddFranchiseOutletInput = {
  franchiseId: string;
  username: string;
  name: string;
  area: string;
  landmark: string;
};

/**
 * Is this auth user an outlet page created and managed by
 * `ownerId`? Created outlets carry franchise_managed +
 * managed_by in their auth metadata. app_metadata is the
 * tamper-proof copy (only the service role can write it);
 * user_metadata is accepted as a fallback for outlets created
 * before app_metadata was set — a page owner editing their own
 * user_metadata can only point it at a franchise themselves,
 * never the other way round. When app_metadata names a
 * manager, it wins and user_metadata is ignored.
 */
export function isManagedOutletOf(
  authUser: {
    app_metadata?: Record<string, unknown> | null;
    user_metadata?: Record<string, unknown> | null;
  } | null | undefined,
  ownerId: string,
): boolean {
  if (!authUser || !ownerId) return false;
  const app = authUser.app_metadata ?? {};
  if (app["managed_by"] != null || app["franchise_managed"] != null) {
    return app["franchise_managed"] === true && app["managed_by"] === ownerId;
  }
  const user = authUser.user_metadata ?? {};
  return user["franchise_managed"] === true && user["managed_by"] === ownerId;
}

/**
 * Re-link an existing outlet page, separated from the server-fn
 * handler so it can be unit-tested with a fake admin client.
 *
 * Only a page this owner already created as a managed outlet
 * may be linked. A username is public, so linking any existing
 * menu page by name alone would let any franchise owner claim
 * another business's page — publish dishes onto it, pause its
 * ordering, and lock it out of its real franchise — with no
 * consent from that page's owner. Until a consent/invite flow
 * exists, every other existing page is refused.
 */
export async function addFranchiseOutletCore(
  admin: AdminClient,
  userId: string,
  data: AddFranchiseOutletInput,
): Promise<FranchiseMutationOutcome> {
  const username = parseOutletUsername(data.username);
  if (!username)
    return {
      ok: false,
      error:
        describeOutletUsernameProblem(data.username) ??
        "Please enter the outlet's Izzy username.",
    };
  const name = data.name.trim().replace(/\s+/g, " ").slice(0, 80);
  if (name.length < 2) return { ok: false, error: "Please enter the outlet name." };
  try {
    const franchise = await requireOwnedFranchise(admin, userId, data.franchiseId);
    // The outlet must be a real Izzy account in menu mode.
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, username, shop_type")
      .eq("username", username)
      .maybeSingle();
    if (profileError) return mutationError(profileError);
    if (!profile)
      return {
        ok: false,
        error: `No Izzy page found for @${username}. The outlet needs its own Izzy menu page first.`,
      };
    const shopType = (profile as { shop_type?: string | null }).shop_type ?? "shop";
    if (shopType !== "menu") {
      return {
        ok: false,
        error: `@${username} is set up as a shop page, not a menu page. Outlets must be menu pages — the outlet owner can create a new menu card account for that outlet, or ask Izzy support to switch it.`,
      };
    }
    const outletUserId = (profile as { id: string }).id;
    if (outletUserId === userId) {
      return { ok: false, error: "Your own account cannot be an outlet of your franchise." };
    }
    // Ownership proof: the page must be a managed outlet this
    // owner created. Anything else — another business's page,
    // or an outlet managed by someone else — is refused, and
    // nothing is inserted.
    const { data: authData, error: authError } =
      await admin.auth.admin.getUserById(outletUserId);
    if (authError || !isManagedOutletOf(authData?.user, userId)) {
      return {
        ok: false,
        error: `@${username} cannot be linked. Only an outlet page created by your franchise can be linked here — a page owned by someone else cannot be added. Create a new outlet page instead.`,
      };
    }
    // One franchise per outlet, forever (first link wins).
    const { data: linked } = await admin
      .from("franchise_outlets")
      .select("franchise_id")
      .eq("outlet_user_id", outletUserId)
      .maybeSingle();
    if (linked) {
      if ((linked as { franchise_id: string }).franchise_id === franchise.id) {
        return { ok: false, error: `@${username} is already an outlet of this franchise.` };
      }
      return { ok: false, error: `@${username} already belongs to another franchise.` };
    }
    const { error } = await admin.from("franchise_outlets").insert({
      franchise_id: franchise.id,
      outlet_user_id: outletUserId,
      outlet_username: username,
      name,
      area: data.area.trim().slice(0, 80),
      landmark: data.landmark.trim().slice(0, 80),
    });
    if (error) return mutationError(error);
    return { ok: true };
  } catch (e) {
    return mutationError(e);
  }
}

export const addFranchiseOutlet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      franchiseId: string;
      username: string;
      name: string;
      area: string;
      landmark: string;
    }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      username: String(d.username ?? ""),
      name: String(d.name ?? ""),
      area: String(d.area ?? ""),
      landmark: String(d.landmark ?? ""),
    }),
  )
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    const admin = await loadAdmin();
    return addFranchiseOutletCore(admin, context.userId, data);
  });

export type CreateFranchiseOutletOutcome =
  | {
      ok: true;
      username: string;
      outletUserId: string;
      menuPublished?: boolean;
      publishError?: string;
    }
  | { ok: false; error: string }
  | { ok: false; unavailable: true };

export type CreateFranchiseOutletInput = {
  franchiseId: string;
  username: string;
  name: string;
  area: string;
  landmark: string;
};

/**
 * Plain-words version of an outlet-creation failure. The raw
 * Supabase/GoTrue message is kept when it names the problem
 * (e.g. a database error); auth failures get a plain
 * explanation instead of a status code. Never returns the old
 * bare "Could not create the outlet page. Please try again."
 */
export function describeCreateOutletError(error: unknown): string {
  // Supabase errors arrive as Error instances (AuthError) or as
  // plain { message, code } objects (PostgREST) — read the
  // message off either shape.
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : error && typeof error === "object" && "message" in error
          ? String((error as { message: unknown }).message ?? "")
          : "";
  const message = raw.trim();
  if (!message) return "Could not create the outlet page. Please try again.";
  if (/missing supabase environment variable/i.test(message)) return message;
  if (/already registered|already exists|email_exists|user already/i.test(message))
    return "That page name is already in use as an outlet account. Try a different page name.";
  if (/database error creating new user/i.test(message))
    return "Izzy couldn't create the outlet's account — the account system reported a database error. Please try again.";
  if (/password cannot be longer than 72|password.*too long/i.test(message))
    return "Izzy couldn't create the outlet's account — the account system rejected its password. Please try again — if it keeps failing, Izzy support needs to check the outlet setup.";
  if (
    /no_authorization|requires a valid bearer|invalid jwt|service_role|unauthorized|\b401\b|\b403\b/i.test(
      message,
    )
  )
    return "Izzy couldn't reach the account system (admin sign-in failed). Please try again in a moment — if it keeps failing, Izzy support needs to check the server key.";
  return message.length > 200 ? `${message.slice(0, 200)}…` : message;
}

/**
 * Random password for a franchise-managed outlet auth user.
 * Never shown to anyone and never used to sign in — but it must
 * still pass GoTrue's rules. bcrypt caps passwords at 72 bytes,
 * so two UUIDs joined with a dash (73 chars) were rejected live
 * on 2026-12-10 with "Password cannot be longer than 72
 * characters". One UUID without dashes is 32 chars — safely
 * under the limit, with 128 bits of entropy.
 */
export function generateOutletPassword(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

/** First free `@username1`…`@username9`, or null. */
async function freeUsernameSuggestion(
  admin: AdminClient,
  username: string,
): Promise<string | null> {
  for (let n = 1; n <= 9; n++) {
    const candidate = `${username}${n}`.slice(0, 30);
    if (!isValidOutletUsername(candidate)) break;
    const { data: free } = await admin
      .from("profiles")
      .select("id")
      .eq("username", candidate)
      .maybeSingle();
    if (!free) return candidate;
  }
  return null;
}

/**
 * The create-outlet flow, separated from the server-fn handler
 * so it can be unit-tested with a fake admin client.
 *
 * Steps: franchise must belong to the caller; page name must
 * be free; the server creates a real auth user for the outlet
 * (managed placeholder email, random password never shown —
 * no separate outlet login in v1), upserts its menu-mode
 * profile, links it to the franchise, then publishes the
 * master menu to it.
 *
 * Two resilience rules, both learned from the 2026-12-10
 * failure ("Could not create the outlet page"):
 * - The auth-user step reports its real error (mapped by
 *   describeCreateOutletError) instead of a generic line.
 * - Publishing is NOT fatal: if the menu fails to publish,
 *   the outlet still exists with its page and QR, and the
 *   result says menuPublished: false so the owner can tap
 *   Publish menu to retry. Only the profile/link steps roll
 *   the outlet back (auth user deleted again).
 * The outlet password comes from generateOutletPassword:
 * GoTrue rejects anything over 72 bytes, so it is one
 * dash-free UUID (32 chars), never two joined UUIDs (73).
 */
export async function createFranchiseOutletCore(
  admin: AdminClient,
  userId: string,
  input: CreateFranchiseOutletInput,
): Promise<CreateFranchiseOutletOutcome> {
  const username = parseOutletUsername(input.username);
  if (!username) {
    return {
      ok: false,
      error:
        describeOutletUsernameProblem(input.username) ?? "Please enter a page name for the outlet.",
    };
  }
  const name = input.name.trim().replace(/\s+/g, " ").slice(0, 80);
  if (name.length < 2) return { ok: false, error: "Please enter the outlet name." };
  try {
    const franchise = await requireOwnedFranchise(admin, userId, input.franchiseId);
    // The page name must be free — a taken name gets a concrete
    // alternative, never a bare "already taken".
    const { data: taken, error: takenError } = await admin
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();
    if (takenError) return mutationError(takenError) as CreateFranchiseOutletOutcome;
    if (taken) {
      const suggestion = await freeUsernameSuggestion(admin, username);
      return {
        ok: false,
        error: suggestion
          ? `@${username} is already taken — try @${suggestion}.`
          : `@${username} is already taken — try a different page name.`,
      };
    }
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: `${username}@outlets.izzytag.shop`,
      password: generateOutletPassword(),
      email_confirm: true,
      user_metadata: {
        franchise_managed: true,
        franchise_id: franchise.id,
        managed_by: userId,
      },
      // Tamper-proof copy: only the service role can write
      // app_metadata, so the re-link ownership check
      // (isManagedOutletOf) cannot be forged by the page owner.
      app_metadata: {
        franchise_managed: true,
        franchise_id: franchise.id,
        managed_by: userId,
      },
    });
    if (createError || !created?.user?.id) {
      // Log the raw error server-side: the UI shows the plain
      // version, but the log keeps the exact GoTrue message so
      // the next failure can be diagnosed without guessing.
      console.error(
        "[franchise] createUser failed for outlet",
        username,
        createError ?? "no user returned",
      );
      if (
        createError &&
        /already registered|already exists|email_exists|user already/i.test(
          createError.message ?? "",
        )
      ) {
        // A half-created account from an earlier attempt is
        // still holding this email: offer a concrete
        // alternative instead of failing on the same name.
        const suggestion = await freeUsernameSuggestion(admin, username);
        return {
          ok: false,
          error: suggestion
            ? `@${username} is already in use — try @${suggestion}.`
            : `@${username} is already in use — try a different page name.`,
        };
      }
      return { ok: false, error: describeCreateOutletError(createError) };
    }
    const outletUserId = created.user.id;
    try {
      // The signup trigger may already have made a profile row
      // for the new auth user — upsert either way.
      const { error: profileError } = await admin.from("profiles").upsert(
        {
          id: outletUserId,
          username,
          // Brand name only at the top of the outlet menu —
          // never the outlet name (Mukesh, 2026-12-13). The
          // outlet name stays in franchise_outlets for Home/Edit.
          display_name: franchise.name,
          shop_type: "menu",
          category: "Restaurant",
        },
        { onConflict: "id" },
      );
      if (profileError) throw new Error(profileError.message);
      const { error: linkError } = await admin.from("franchise_outlets").insert({
        franchise_id: franchise.id,
        outlet_user_id: outletUserId,
        outlet_username: username,
        name,
        area: input.area.trim().slice(0, 80),
        landmark: input.landmark.trim().slice(0, 80),
      });
      if (linkError) throw new Error(linkError.message);
    } catch (e) {
      // Best-effort cleanup: remove the link row and the auth
      // user so a half-created outlet never lingers. If the
      // auth user cannot be deleted, log it: the next try with
      // this name will hit "already in use" and get a concrete
      // alternative instead of failing silently.
      await admin
        .from("franchise_outlets")
        .delete()
        .eq("franchise_id", franchise.id)
        .eq("outlet_user_id", outletUserId);
      const { error: deleteError } = await admin.auth.admin
        .deleteUser(outletUserId)
        .catch((err: unknown) => ({ error: err as Error }));
      if (deleteError) {
        console.error(
          "[franchise] cleanup deleteUser failed for outlet",
          username,
          outletUserId,
          deleteError,
        );
      }
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Could not create the outlet. Please try again.",
      };
    }
    // Publishing is not fatal: the outlet exists with its page
    // and QR either way. The caller shows a retry hint when
    // menuPublished is false.
    const published = await publishMasterMenuToOutlet(admin, franchise.id, outletUserId);
    if (!published.ok) {
      console.error("[franchise] publish to new outlet failed", username, published.error);
    }
    // Keep the head-office menu link in step too: the
    // franchise's own page (izzytag.shop/<owner username>)
    // shows the same master menu. Best-effort like the outlet
    // publish — a failure here never fails the outlet create.
    const ownerPublished = await publishMasterMenuToOutlet(admin, franchise.id, userId);
    if (!ownerPublished.ok) {
      console.error(
        "[franchise] publish to head-office page failed",
        username,
        ownerPublished.error,
      );
    }
    if (!published.ok) {
      return {
        ok: true,
        username,
        outletUserId,
        menuPublished: false,
        publishError: published.error,
      };
    }
    return { ok: true, username, outletUserId, menuPublished: true };
  } catch (e) {
    const outcome = mutationError(e);
    return outcome.ok
      ? { ok: false, error: "Could not create the outlet. Please try again." }
      : (outcome as CreateFranchiseOutletOutcome);
  }
}

/**
 * CREATE an outlet inside the franchise — thin handler over
 * createFranchiseOutletCore (see above for the flow, the
 * plain-words errors, and the publish-is-not-fatal rule).
 */
export const createFranchiseOutlet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      franchiseId: string;
      username: string;
      name: string;
      area: string;
      landmark: string;
    }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      username: String(d.username ?? ""),
      name: String(d.name ?? ""),
      area: String(d.area ?? ""),
      landmark: String(d.landmark ?? ""),
    }),
  )
  .handler(async ({ context, data }): Promise<CreateFranchiseOutletOutcome> => {
    try {
      const admin = await loadAdmin();
      return await createFranchiseOutletCore(admin, context.userId, data);
    } catch (e) {
      const outcome = mutationError(e);
      return outcome.ok
        ? { ok: false, error: "Could not create the outlet. Please try again." }
        : (outcome as CreateFranchiseOutletOutcome);
    }
  });
export const removeFranchiseOutlet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string; outletUserId: string }) => ({
    franchiseId: String(d.franchiseId ?? ""),
    outletUserId: String(d.outletUserId ?? ""),
  }))
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const outlet = await loadFranchiseOutlet(admin, franchise.id, data.outletUserId);
      if (!outlet) return { ok: false, error: "That outlet is not part of this brand." };
      // Unlinking also removes the franchise dishes from that
      // outlet's page — the outlet keeps its own dishes.
      const { data: dishes, error: dishesError } = await admin
        .from("franchise_dishes")
        .select("id")
        .eq("franchise_id", franchise.id);
      if (dishesError) return mutationError(dishesError);
      const dishIds = ((dishes ?? []) as { id: string }[]).map((d) => d.id);
      if (dishIds.length > 0) {
        const { error: linksError } = await admin
          .from("links")
          .delete()
          .eq("user_id", data.outletUserId)
          .in("franchise_dish_id", dishIds);
        if (linksError) return mutationError(linksError);
      }
      const { error: overridesError } = await admin
        .from("franchise_price_overrides")
        .delete()
        .eq("franchise_id", franchise.id)
        .eq("outlet_user_id", data.outletUserId);
      if (overridesError) return mutationError(overridesError);
      const { error } = await admin
        .from("franchise_outlets")
        .delete()
        .eq("franchise_id", franchise.id)
        .eq("outlet_user_id", data.outletUserId);
      if (error) return mutationError(error);
      return { ok: true };
    } catch (e) {
      return mutationError(e);
    }
  });

/**
 * Live toggle for one outlet (Mukesh Home spec, 2026-12-13).
 * Reuses the existing per-profile orders flag
 * (profiles.whatsapp_orders_enabled, migration 0013): off
 * pauses ordering / saved order on that outlet's page only,
 * menu stays visible. No new column, no migration.
 */
export const setFranchiseOutletLive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string; outletUserId: string; live: boolean }) => ({
    franchiseId: String(d.franchiseId ?? ""),
    outletUserId: String(d.outletUserId ?? ""),
    live: d.live === true,
  }))
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const outlet = await loadFranchiseOutlet(admin, franchise.id, data.outletUserId);
      if (!outlet) return { ok: false, error: "That outlet is not part of this brand." };
      const { error } = await admin
        .from("profiles")
        .update({ whatsapp_orders_enabled: data.live })
        .eq("id", data.outletUserId);
      if (error) return mutationError(error);
      return { ok: true };
    } catch (e) {
      return mutationError(e);
    }
  });

export type SaveFranchiseDishOutcome =
  | { ok: true; dishId?: string; degraded?: boolean; published?: boolean }
  | { ok: false; error: string }
  | { ok: false; unavailable: true };

export const saveFranchiseDish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      franchiseId: string;
      dishId?: string;
      name: string;
      description: string;
      price: string;
      image: string;
      imageUrls?: string[];
      category: string;
      optionLabel?: string | null;
      options?: string[];
      optionPrices?: string[];
    }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      dishId: d.dishId ? String(d.dishId) : null,
      name: String(d.name ?? ""),
      description: String(d.description ?? ""),
      price: String(d.price ?? ""),
      image: String(d.image ?? ""),
      imageUrls: Array.isArray(d.imageUrls) ? d.imageUrls.map((u) => String(u ?? "")) : [],
      category: String(d.category ?? ""),
      optionLabel: d.optionLabel ? String(d.optionLabel) : null,
      options: Array.isArray(d.options) ? d.options.map((o) => String(o ?? "")) : [],
      optionPrices: Array.isArray(d.optionPrices) ? d.optionPrices.map((p) => String(p ?? "")) : [],
    }),
  )
  .handler(async ({ context, data }): Promise<SaveFranchiseDishOutcome> => {
    const dish = validateFranchiseDish({
      name: data.name,
      description: data.description,
      price: data.price,
      image: data.image,
      imageUrls: data.imageUrls,
      category: data.category,
      optionLabel: data.optionLabel,
      options: data.options,
      optionPrices: data.optionPrices,
    });
    if (!dish.ok) return { ok: false, error: dish.error };
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      // The full row, as the "Add Dish" form saves it — and the
      // legacy row, without the migration-0020 columns, for when
      // the database update has not been applied yet. The new
      // fields are dropped in that case (the first photo stays as
      // `image`), and the caller is told with `degraded` so the
      // owner hears about it instead of silently losing options.
      const full = {
        name: dish.value.name,
        description: dish.value.description,
        price: dish.value.price,
        image: dish.value.image,
        image_urls: dish.value.imageUrls,
        category: dish.value.category,
        option_label: dish.value.optionLabel,
        options: dish.value.options,
        option_prices: dish.value.optionPrices,
        updated_at: new Date().toISOString(),
      };
      const legacy = {
        name: dish.value.name,
        description: dish.value.description,
        price: dish.value.price,
        image: dish.value.image,
        category: dish.value.category,
        updated_at: new Date().toISOString(),
      };
      const write = async (
        patch: typeof full | typeof legacy,
      ): Promise<{ error: { code?: string; message?: string } | null; id?: string }> => {
        if (data.dishId) {
          const { error } = await admin
            .from("franchise_dishes")
            .update(patch)
            .eq("id", data.dishId)
            .eq("franchise_id", franchise.id);
          return { error, id: data.dishId ?? undefined };
        }
        const { data: existing } = await admin
          .from("franchise_dishes")
          .select("position")
          .eq("franchise_id", franchise.id)
          .order("position", { ascending: false })
          .limit(1);
        const position = ((existing as { position?: number }[] | null)?.[0]?.position ?? -1) + 1;
        const { data: inserted, error } = await admin
          .from("franchise_dishes")
          .insert({ franchise_id: franchise.id, ...patch, position })
          .select("id")
          .single();
        return { error, id: (inserted as { id?: string } | null)?.id };
      };
      const first = await write(full);
      let saved: { id?: string; degraded?: boolean } | null = null;
      if (!first.error) {
        saved = { id: first.id };
      } else if (isMissingFranchiseDishColumnError(first.error)) {
        const retry = await write(legacy);
        if (retry.error) return mutationError(retry.error) as SaveFranchiseDishOutcome;
        saved = { id: retry.id, degraded: true };
      } else {
        return mutationError(first.error);
      }
      // Publish immediately: outlet pages read published rows,
      // so a master-only save left sizes/prices invisible to
      // customers until a separate Publish tap. A publish
      // failure does not undo the save — report it so the owner
      // can tap Publish, instead of claiming the dish is live.
      const published = await publishFranchiseMenuCore(admin, franchise.id, context.userId);
      return {
        ok: true,
        dishId: saved.id,
        ...(saved.degraded ? { degraded: true } : {}),
        published: published.ok,
      };
    } catch (e) {
      return mutationError(e) as SaveFranchiseDishOutcome;
    }
  });

export type AddFranchiseDishesBulkOutcome =
  | { ok: true; dishIds: string[]; degraded?: boolean }
  | { ok: false; error: string }
  | { ok: false; unavailable: true };

/**
 * Add a reviewed bulk-upload batch to the master menu, separated
 * from the server-fn handler so it can be unit-tested with a
 * fake admin client. This is the franchise twin of the
 * single-restaurant bulk catalogue's publish: the owner uploads
 * up to 20 photos, AI (or manual grouping) drafts the dishes,
 * the owner reviews each one and adds prices, and only the
 * Publish tap sends the batch here. Dishes land in
 * franchise_dishes after the current master menu, in batch
 * order; the caller then runs publishFranchiseMenu, whose sync
 * puts them on the head-office page and every outlet while
 * preserving each outlet's removed/reordered state. Validation
 * is all-or-nothing (validateBulkFranchiseDishes), and the
 * migration-0020 columns degrade to the legacy row exactly like
 * saveFranchiseDish.
 */
export async function addFranchiseDishesBulkCore(
  admin: AdminClient,
  franchiseId: string,
  inputs: {
    name: string;
    description: string;
    price: string;
    imageUrls: string[];
    category: string;
    optionLabel?: string;
    options?: string[];
    optionPrices?: string[];
  }[],
): Promise<AddFranchiseDishesBulkOutcome> {
  const batch = validateBulkFranchiseDishes(
    inputs.map((d) => ({
      name: d.name,
      description: d.description,
      price: d.price,
      image: d.imageUrls[0] ?? "",
      imageUrls: d.imageUrls,
      category: d.category,
      optionLabel: d.optionLabel ?? "",
      options: d.options ?? [],
      optionPrices: d.optionPrices ?? [],
    })),
  );
  if (!batch.ok) return { ok: false, error: batch.error };
  const { data: existing, error: existingError } = await admin
    .from("franchise_dishes")
    .select("position")
    .eq("franchise_id", franchiseId);
  if (existingError) return mutationError(existingError) as AddFranchiseDishesBulkOutcome;
  const start =
    ((existing as { position?: number }[] | null) ?? []).reduce(
      (max, row) => Math.max(max, row.position ?? -1),
      -1,
    ) + 1;
  const now = new Date().toISOString();
  // Ids are generated here so the caller gets them in batch
  // order without a follow-up read.
  const dishIds = batch.values.map(() => crypto.randomUUID());
  const full = batch.values.map((dish, i) => ({
    id: dishIds[i],
    franchise_id: franchiseId,
    name: dish.name,
    description: dish.description,
    price: dish.price,
    image: dish.image,
    image_urls: dish.imageUrls,
    category: dish.category,
    option_label: dish.optionLabel,
    options: dish.options,
    option_prices: dish.optionPrices,
    position: start + i,
    updated_at: now,
  }));
  const legacy = batch.values.map((dish, i) => ({
    id: dishIds[i],
    franchise_id: franchiseId,
    name: dish.name,
    description: dish.description,
    price: dish.price,
    image: dish.image,
    category: dish.category,
    position: start + i,
    updated_at: now,
  }));
  const insert = async (rows: typeof full | typeof legacy) => {
    const { error } = await admin.from("franchise_dishes").insert(rows);
    return { error };
  };
  const first = await insert(full);
  if (!first.error) return { ok: true, dishIds };
  if (!isMissingFranchiseDishColumnError(first.error)) {
    return mutationError(first.error) as AddFranchiseDishesBulkOutcome;
  }
  const retry = await insert(legacy);
  if (retry.error) return mutationError(retry.error) as AddFranchiseDishesBulkOutcome;
  return { ok: true, dishIds, degraded: true };
}

export const addFranchiseDishesBulk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      franchiseId: string;
      dishes: {
        name: string;
        description: string;
        price: string;
        imageUrls: string[];
        category: string;
        optionLabel?: string;
        options?: string[];
        optionPrices?: string[];
      }[];
    }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      dishes: (Array.isArray(d.dishes) ? d.dishes : []).map((dish) => ({
        name: String(dish?.name ?? ""),
        description: String(dish?.description ?? ""),
        price: String(dish?.price ?? ""),
        imageUrls: Array.isArray(dish?.imageUrls) ? dish.imageUrls.map((u) => String(u ?? "")) : [],
        category: String(dish?.category ?? ""),
        optionLabel: String(dish?.optionLabel ?? ""),
        options: Array.isArray(dish?.options) ? dish.options.map((u) => String(u ?? "")) : [],
        optionPrices: Array.isArray(dish?.optionPrices)
          ? dish.optionPrices.map((u) => String(u ?? ""))
          : [],
      })),
    }),
  )
  .handler(async ({ context, data }): Promise<AddFranchiseDishesBulkOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      return await addFranchiseDishesBulkCore(admin, franchise.id, data.dishes);
    } catch (e) {
      return mutationError(e) as AddFranchiseDishesBulkOutcome;
    }
  });

export const deleteFranchiseDish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string; dishId: string }) => ({
    franchiseId: String(d.franchiseId ?? ""),
    dishId: String(d.dishId ?? ""),
  }))
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      // Ownership first (backend audit 2026-12-18): dish ids are
      // visible on public menus, so never delete published rows
      // for a dish that is not this franchise's master dish.
      const { data: ownedDish, error: ownedError } = await admin
        .from("franchise_dishes")
        .select("id")
        .eq("id", data.dishId)
        .eq("franchise_id", franchise.id)
        .maybeSingle();
      if (ownedError) return mutationError(ownedError);
      if (!ownedDish) return { ok: false, error: "That dish was not found on your menu." };
      // Remove the published rows first, then the master dish —
      // the outlet pages must not keep a dish the head office deleted.
      const { error: linksError } = await admin
        .from("links")
        .delete()
        .eq("franchise_dish_id", data.dishId);
      if (linksError) return mutationError(linksError);
      const { error } = await admin
        .from("franchise_dishes")
        .delete()
        .eq("id", data.dishId)
        .eq("franchise_id", franchise.id);
      if (error) return mutationError(error);
      return { ok: true };
    } catch (e) {
      return mutationError(e);
    }
  });

/**
 * Delete the whole shared (master) menu: every master dish, its
 * published rows on the brand page and every outlet, and every
 * per-outlet price override. Outlets themselves and each
 * outlet's own dishes are never touched — the owner can build a
 * new menu straight away. Separated from the handler so it can
 * be unit-tested with a fake admin client.
 */
export async function deleteFranchiseMenuCore(
  admin: AdminClient,
  franchiseId: string,
): Promise<FranchiseMutationOutcome> {
  const { data: dishes, error: dishesError } = await admin
    .from("franchise_dishes")
    .select("id")
    .eq("franchise_id", franchiseId);
  if (dishesError) return mutationError(dishesError);
  const dishIds = ((dishes ?? []) as { id: string }[]).map((d) => d.id);
  if (dishIds.length > 0) {
    const { error: linksError } = await admin
      .from("links")
      .delete()
      .in("franchise_dish_id", dishIds);
    if (linksError) return mutationError(linksError);
  }
  const { error: overridesError } = await admin
    .from("franchise_price_overrides")
    .delete()
    .eq("franchise_id", franchiseId);
  if (overridesError) return mutationError(overridesError);
  const { error } = await admin.from("franchise_dishes").delete().eq("franchise_id", franchiseId);
  if (error) return mutationError(error);
  return { ok: true };
}

export const deleteFranchiseMenu = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string }) => ({
    franchiseId: String(d.franchiseId ?? ""),
  }))
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      return await deleteFranchiseMenuCore(admin, franchise.id);
    } catch (e) {
      return mutationError(e);
    }
  });

export type OutletAppearanceOutcome =
  | { ok: true; degraded?: boolean }
  | { ok: false; error: string }
  | { ok: false; unavailable: true };

/**
 * Save one outlet's menu appearance (theme + brand colours) on
 * that outlet's own profile row — the same theme/brand_color
 * columns a single restaurant uses, so no new migration. The
 * outlet must belong to the caller's brand. When migration
 * 0014 (brand_color) is not applied yet, the theme still saves
 * and the caller is told with `degraded` instead of the save
 * pretending the colours stuck. Custom colours and Pro themes
 * only show on the public page while the outlet is on Pro
 * (effectiveTheme/effectiveBrandColor), exactly as for a
 * single restaurant.
 */
export async function updateFranchiseOutletAppearanceCore(
  admin: AdminClient,
  franchiseId: string,
  outletUserId: string,
  input: { theme: string; brandColor: string | null },
): Promise<OutletAppearanceOutcome> {
  const outlet = await loadFranchiseOutlet(admin, franchiseId, outletUserId);
  if (!outlet) return { ok: false, error: "That outlet is not part of this brand." };
  const theme = THEMES.find((t) => t.id === input.theme);
  if (!theme) return { ok: false, error: "Pick a valid theme." };
  let brandColor: string | null = null;
  if (input.brandColor) {
    const parsed = parseBrandColors(input.brandColor);
    if (!parsed) return { ok: false, error: "Enter valid colours like #1E2330." };
    brandColor = serializeBrandColors(parsed);
  }
  const patch = { theme: theme.id, brand_color: brandColor };
  const { error } = await admin.from("profiles").update(patch).eq("id", outletUserId);
  if (!error) return { ok: true };
  if (!isMissingBrandColorColumnError(error))
    return mutationError(error) as OutletAppearanceOutcome;
  const { error: retryError } = await admin
    .from("profiles")
    .update({ theme: theme.id })
    .eq("id", outletUserId);
  if (retryError) return mutationError(retryError) as OutletAppearanceOutcome;
  return { ok: true, degraded: true };
}

export const updateFranchiseOutletAppearance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      franchiseId: string;
      outletUserId: string;
      theme: string;
      brandColor: string | null;
    }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      outletUserId: String(d.outletUserId ?? ""),
      theme: String(d.theme ?? ""),
      brandColor: d.brandColor ? String(d.brandColor) : null,
    }),
  )
  .handler(async ({ context, data }): Promise<OutletAppearanceOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      return await updateFranchiseOutletAppearanceCore(
        admin,
        franchise.id,
        data.outletUserId,
        data,
      );
    } catch (e) {
      return mutationError(e) as OutletAppearanceOutcome;
    }
  });

export const setFranchisePriceOverride = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { franchiseId: string; outletUserId: string; dishId: string; price: string }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      outletUserId: String(d.outletUserId ?? ""),
      dishId: String(d.dishId ?? ""),
      price: String(d.price ?? ""),
    }),
  )
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const { data: outlet } = await admin
        .from("franchise_outlets")
        .select("id")
        .eq("franchise_id", franchise.id)
        .eq("outlet_user_id", data.outletUserId)
        .maybeSingle();
      if (!outlet) return { ok: false, error: "That outlet is not part of this franchise." };
      const { data: dish } = await admin
        .from("franchise_dishes")
        .select("id")
        .eq("id", data.dishId)
        .eq("franchise_id", franchise.id)
        .maybeSingle();
      if (!dish) return { ok: false, error: "That dish is not in the master menu." };
      const raw = data.price.trim();
      if (!raw) {
        const { error } = await admin
          .from("franchise_price_overrides")
          .delete()
          .eq("franchise_id", franchise.id)
          .eq("outlet_user_id", data.outletUserId)
          .eq("dish_id", data.dishId);
        if (error) return mutationError(error);
        return { ok: true };
      }
      const price = normalizeDishPrice(raw);
      if (!price) return { ok: false, error: "Please enter a price above ₹0." };
      const { error } = await admin.from("franchise_price_overrides").upsert(
        {
          franchise_id: franchise.id,
          outlet_user_id: data.outletUserId,
          dish_id: data.dishId,
          price,
        },
        { onConflict: "franchise_id,outlet_user_id,dish_id" },
      );
      if (error) return mutationError(error);
      return { ok: true };
    } catch (e) {
      return mutationError(e);
    }
  });

// ------------------------------------------------------------------
// Per-outlet management view
// ------------------------------------------------------------------

/** One of the outlet's own dishes — a real product row on its page. */
export type FranchiseOutletDishView = {
  id: string;
  name: string;
  description: string;
  price: string;
  image: string | null;
  /** All dish photos (up to 4), as uploaded in the Add Dish pop-up. */
  imageUrls: string[];
  category: string;
  optionLabel: string | null;
  options: string[];
  optionPrices: string[];
  position: number;
};

export type FranchiseOutletDetailData =
  | { available: false }
  | { available: true; outlet: null }
  | {
      available: true;
      outlet: {
        franchiseId: string;
        franchiseName: string;
        outletUserId: string;
        outletUsername: string;
        name: string;
        area: string;
        landmark: string;
        liveDishCount: number;
        coveredByFranchiseBill: boolean;
        /** Master dishes, so the outlet view can show overrides. */
        dishes: FranchiseDishView[];
        /** This outlet's price overrides only. */
        overrides: { dishId: string; outletUserId: string; price: string }[];
        /** The outlet's own dishes (never franchise rows). */
        ownDishes: FranchiseOutletDishView[];
        /** This outlet's menu appearance (its own profile row). */
        theme: string;
        brandColor: string | null;
        outletIndex: number;
        isPro: boolean;
        profile: {
          avatarUrl: string | null;
          bio: string | null;
          socials: Record<string, string>;
          whatsapp: string | null;
          whatsappOrdersEnabled: boolean | null;
          upiId: string | null;
        };
      };
    };

/**
 * One outlet's management view: master menu + this outlet's
 * overrides + the outlet's own dishes. The head office owns the
 * franchise, so the franchise is looked up from the caller —
 * the outlet id alone is enough.
 */
export const franchiseOutletDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { outletUserId: string }) => ({
    outletUserId: String(d.outletUserId ?? ""),
  }))
  .handler(async ({ context, data }): Promise<FranchiseOutletDetailData> => {
    const admin = await loadAdmin();
    const { franchise, unavailable } = await loadOwnedFranchise(admin, context.userId);
    if (unavailable) return { available: false };
    if (!franchise) return { available: true, outlet: null };
    const outlet = await loadFranchiseOutlet(admin, franchise.id, data.outletUserId);
    if (!outlet) return { available: true, outlet: null };

    const [dishesRes, overridesRes, ownRes, subRes, profileRes] = await Promise.all([
      selectFranchiseDishes(admin, franchise.id),
      admin
        .from("franchise_price_overrides")
        .select("dish_id, outlet_user_id, price")
        .eq("franchise_id", franchise.id)
        .eq("outlet_user_id", outlet.outlet_user_id),
      admin
        .from("links")
        .select(
          "id, title, description, price, image_urls, category, option_label, options, option_prices, position",
        )
        .eq("user_id", outlet.outlet_user_id)
        .eq("kind", "product")
        .is("franchise_dish_id", null)
        .order("position", { ascending: true }),
      admin
        .from("franchise_subscriptions")
        .select("status, razorpay_subscription_id")
        .eq("franchise_id", franchise.id)
        .maybeSingle(),
      // Outlet look (theme + brand colours) for the appearance
      // section. Fetched in parallel; a missing brand_color
      // column (migration 0014 not applied) falls back below.
      // NOTE: outletTheme/outletBrandColor must be defined in
      // THIS handler — they were previously only defined in
      // franchiseDashboard, so every outlet Edit crashed here
      // with a ReferenceError and the screen falsely showed
      // "Outlet is not set up yet" (Mukesh, 2026-12-13).
      admin
        .from("profiles")
        .select("theme, brand_color, avatar_url, bio, socials, whatsapp, whatsapp_orders_enabled, upi_id")
        .eq("id", outlet.outlet_user_id)
        .maybeSingle(),
    ]);
    let outletTheme = "light";
    let outletBrandColor: string | null = null;
    if (!profileRes.error && profileRes.data) {
      const row = profileRes.data as { theme?: string | null; brand_color?: string | null };
      outletTheme = row.theme ?? "light";
      outletBrandColor = row.brand_color ?? null;
    } else if (profileRes.error && isMissingBrandColorColumnError(profileRes.error)) {
      const legacy = await admin
        .from("profiles")
        .select("theme")
        .eq("id", outlet.outlet_user_id)
        .maybeSingle();
      if (!legacy.error && legacy.data) {
        outletTheme = (legacy.data as { theme?: string | null }).theme ?? "light";
      }
    }
    const outletProfileRow = (!profileRes.error ? profileRes.data : null) as {
      avatar_url?: string | null; bio?: string | null; socials?: Record<string, string> | null;
      whatsapp?: string | null; whatsapp_orders_enabled?: boolean | null; upi_id?: string | null;
    } | null;
    for (const res of [dishesRes, overridesRes, ownRes, subRes]) {
      if (res.error) {
        if (isMissingFranchiseTableError(res.error)) return { available: false };
        throw new Error("Could not load that outlet. Please try again.");
      }
    }

    const dishes = (dishesRes.data ?? []) as FranchiseDishView[];
    const overrides = (
      (overridesRes.data ?? []) as { dish_id: string; outlet_user_id: string; price: string }[]
    ).map((o) => ({ dishId: o.dish_id, outletUserId: o.outlet_user_id, price: o.price }));
    const ownDishes = await refreshDishPhotos(
      admin,
      ((ownRes.data ?? []) as {
        id: string;
        title: string;
        description: string | null;
        price: string | null;
        image_urls: string[] | null;
        category: string | null;
        option_label: string | null;
        options: string[] | null;
        option_prices: string[] | null;
        position: number;
      }[]
    ).map((row) => ({
      id: row.id,
      name: row.title,
      description: row.description ?? "",
      price: row.price ?? "",
      image: row.image_urls?.[0] ?? null,
      imageUrls: row.image_urls ?? [],
      category: row.category ?? "Main Course",
      optionLabel: row.option_label ?? null,
      options: row.options ?? [],
      optionPrices: row.option_prices ?? [],
        position: row.position,
      })),
      new Set([outlet.outlet_user_id, franchise.owner_user_id]),
    );

    let liveDishCount = 0;
    const dishIds = dishes.map((d) => d.id);
    if (dishIds.length > 0) {
      const { count } = await admin
        .from("links")
        .select("id", { count: "exact", head: true })
        .eq("user_id", outlet.outlet_user_id)
        .eq("kind", "product")
        .eq("enabled", true)
        .in("franchise_dish_id", dishIds);
      liveDishCount = count ?? 0;
    }
    let covered = false;
    const sub = subRes.data as {
      status?: string | null;
      razorpay_subscription_id?: string | null;
    } | null;
    if (sub?.status === "active") {
      const { data: outletSub } = await admin
        .from("subscriptions")
        .select("plan, status, razorpay_subscription_id")
        .eq("user_id", outlet.outlet_user_id)
        .maybeSingle();
      covered =
        !!outletSub &&
        outletSub.plan === "pro" &&
        outletSub.status === "active" &&
        !!sub?.razorpay_subscription_id &&
        outletSub.razorpay_subscription_id === sub.razorpay_subscription_id;
    }

    const { data: outletRows } = await admin
      .from("franchise_outlets")
      .select("outlet_user_id, created_at")
      .eq("franchise_id", franchise.id)
      .order("created_at", { ascending: true });
    const foundIndex = (outletRows ?? []).findIndex((o) => (o as { outlet_user_id?: string }).outlet_user_id === outlet.outlet_user_id);
    if (foundIndex < 0) throw new Error("Could not load that outlet. Please try again.");
    const outletIndex = foundIndex;
    const { data: ownSub } = await admin
      .from("subscriptions")
      .select("plan, status, current_period_end")
      .eq("user_id", outlet.outlet_user_id)
      .maybeSingle();
    const ownSubRow = ownSub as { plan?: string; status?: string; current_period_end?: string | null } | null;
    const ownPro =
      !!ownSubRow &&
      ownSubRow.plan === "pro" &&
      ownSubRow.status === "active" &&
      (!ownSubRow.current_period_end || new Date(ownSubRow.current_period_end).getTime() > Date.now());
    return {
      available: true,
      outlet: {
        franchiseId: franchise.id,
        franchiseName: franchise.name,
        outletUserId: outlet.outlet_user_id,
        outletUsername: outlet.outlet_username,
        name: outlet.name,
        area: outlet.area ?? "",
        landmark: outlet.landmark ?? "",
        liveDishCount,
        coveredByFranchiseBill: covered,
        dishes,
        overrides,
        ownDishes,
        theme: outletTheme,
        brandColor: outletBrandColor,
        outletIndex,
        isPro: ownPro || covered,
        profile: {
          avatarUrl: outletProfileRow?.avatar_url ?? null,
          bio: outletProfileRow?.bio ?? null,
          socials: outletProfileRow?.socials ?? {},
          whatsapp: outletProfileRow?.whatsapp ?? null,
          whatsappOrdersEnabled: outletProfileRow?.whatsapp_orders_enabled ?? null,
          upiId: outletProfileRow?.upi_id ?? null,
        },
      },
    };
  });

/**
 * Save one of the outlet's own dishes. This writes a real
 * product row on that outlet's page (enabled, so it is live
 * immediately) — never a franchise row, so a later republish of
 * the master menu can never touch it. Editing keeps the row's
 * live/draft state and position; only franchise rows are refused
 * here (they are managed from the master menu).
 */
export const saveFranchiseOutletDish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      franchiseId: string;
      outletUserId: string;
      dishId?: string;
      name: string;
      description: string;
      price: string;
      image: string;
      imageUrls?: string[];
      category: string;
      optionLabel?: string | null;
      options?: string[];
      optionPrices?: string[];
    }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      outletUserId: String(d.outletUserId ?? ""),
      dishId: d.dishId ? String(d.dishId) : null,
      name: String(d.name ?? ""),
      description: String(d.description ?? ""),
      price: String(d.price ?? ""),
      image: String(d.image ?? ""),
      imageUrls: Array.isArray(d.imageUrls) ? d.imageUrls.map((u) => String(u ?? "")) : [],
      category: String(d.category ?? ""),
      optionLabel: d.optionLabel ? String(d.optionLabel) : null,
      options: Array.isArray(d.options) ? d.options.map((o) => String(o ?? "")) : [],
      optionPrices: Array.isArray(d.optionPrices) ? d.optionPrices.map((x) => String(x ?? "")) : [],
    }),
  )
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    const dish = validateFranchiseDish({
      name: data.name,
      description: data.description,
      price: data.price,
      image: data.image,
      imageUrls: data.imageUrls,
      category: data.category,
      optionLabel: data.optionLabel,
      options: data.options,
      optionPrices: data.optionPrices,
    });
    if (!dish.ok) return { ok: false, error: dish.error };
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const outlet = await loadFranchiseOutlet(admin, franchise.id, data.outletUserId);
      if (!outlet) return { ok: false, error: "That outlet is not part of this franchise." };
      if (data.dishId) {
        const { data: row, error: rowError } = await admin
          .from("links")
          .select("id, franchise_dish_id")
          .eq("id", data.dishId)
          .eq("user_id", outlet.outlet_user_id)
          .maybeSingle();
        if (rowError) return mutationError(rowError);
        if (!row) return { ok: false, error: "That dish was not found at this outlet." };
        if ((row as { franchise_dish_id?: string | null }).franchise_dish_id) {
          return {
            ok: false,
            error: "That dish comes from the master menu — change it under Menu items, not here.",
          };
        }
        const { error } = await admin
          .from("links")
          .update({
            title: dish.value.name,
            description: dish.value.description,
            price: dish.value.price,
            image_urls: dish.value.imageUrls,
            category: dish.value.category,
            option_label: dish.value.optionLabel,
            options: dish.value.options,
            option_prices: dish.value.optionPrices,
          })
          .eq("id", data.dishId)
          .eq("user_id", outlet.outlet_user_id);
        if (error) return mutationError(error);
        return { ok: true };
      }
      const { data: existing } = await admin
        .from("links")
        .select("position")
        .eq("user_id", outlet.outlet_user_id)
        .eq("kind", "product")
        .order("position", { ascending: false })
        .limit(1);
      const position = ((existing as { position?: number }[] | null)?.[0]?.position ?? -1) + 1;
      const { error } = await admin.from("links").insert({
        user_id: outlet.outlet_user_id,
        kind: "product",
        title: dish.value.name,
        url: "",
        position,
        enabled: true,
        price: dish.value.price,
        description: dish.value.description,
        image_urls: dish.value.imageUrls,
        category: dish.value.category,
        option_label: dish.value.optionLabel,
        options: dish.value.options,
        option_prices: dish.value.optionPrices,
        franchise_dish_id: null,
      });
      if (error) return mutationError(error);
      return { ok: true };
    } catch (e) {
      return mutationError(e);
    }
  });


/**
 * Bulk upload + AI for ONE outlet's own menu (Mukesh nav spec,
 * 2026-12-13: Edit an outlet → add food to that outlet's menu,
 * image upload like the live website). Same batch rules as the
 * master-menu bulk publish (validateBulkFranchiseDishes,
 * all-or-nothing, max 20); rows land only on this outlet's
 * page, enabled, after everything already there. A master-menu
 * republish never touches them (no franchise_dish_id).
 */
export async function addFranchiseOutletDishesBulkCore(
  admin: AdminClient,
  outletUserId: string,
  inputs: {
    name: string;
    description: string;
    price: string;
    imageUrls: string[];
    category: string;
  }[],
): Promise<{ ok: true; added: number } | { ok: false; error: string }> {
  const batch = validateBulkFranchiseDishes(
    inputs.map((d) => ({
      name: d.name,
      description: d.description,
      price: d.price,
      image: d.imageUrls[0] ?? "",
      imageUrls: d.imageUrls,
      category: d.category,
    })),
  );
  if (!batch.ok) return { ok: false, error: batch.error };
  const { data: existing, error: existingError } = await admin
    .from("links")
    .select("position")
    .eq("user_id", outletUserId)
    .eq("kind", "product");
  if (existingError) return mutationError(existingError) as { ok: false; error: string };
  const start =
    ((existing as { position?: number }[] | null) ?? []).reduce(
      (max, row) => Math.max(max, row.position ?? -1),
      -1,
    ) + 1;
  const rows = batch.values.map((dish, i) => ({
    user_id: outletUserId,
    kind: "product",
    title: dish.name,
    url: "",
    position: start + i,
    enabled: true,
    price: dish.price,
    description: dish.description,
    image_urls: dish.imageUrls,
    category: dish.category,
    option_label: dish.optionLabel,
    options: dish.options,
    option_prices: dish.optionPrices,
    franchise_dish_id: null,
  }));
  const { error } = await admin.from("links").insert(rows);
  if (error) return mutationError(error) as { ok: false; error: string };
  return { ok: true, added: rows.length };
}

export const addFranchiseOutletDishesBulk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      franchiseId: string;
      outletUserId: string;
      dishes: {
        name: string;
        description: string;
        price: string;
        imageUrls: string[];
        category: string;
      }[];
    }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      outletUserId: String(d.outletUserId ?? ""),
      dishes: (Array.isArray(d.dishes) ? d.dishes : []).map((dish) => ({
        name: String(dish?.name ?? ""),
        description: String(dish?.description ?? ""),
        price: String(dish?.price ?? ""),
        imageUrls: Array.isArray(dish?.imageUrls) ? dish.imageUrls.map((u) => String(u ?? "")) : [],
        category: String(dish?.category ?? ""),
      })),
    }),
  )
  .handler(
    async ({
      context,
      data,
    }): Promise<{ ok: true; added: number } | { ok: false; error: string }> => {
      try {
        const admin = await loadAdmin();
        const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
        const outlet = await loadFranchiseOutlet(admin, franchise.id, data.outletUserId);
        if (!outlet) return { ok: false, error: "That outlet is not part of this franchise." };
        return await addFranchiseOutletDishesBulkCore(admin, outlet.outlet_user_id, data.dishes);
      } catch (e) {
        return mutationError(e) as { ok: false; error: string };
      }
    },
  );

/**
 * Remove one of the outlet's own dishes from its page. Franchise
 * rows are never deleted here — the delete is scoped to rows with
 * no franchise_dish_id, so a master dish can never be removed
 * from an outlet by mistake.
 */
export const deleteFranchiseOutletDish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string; outletUserId: string; dishId: string }) => ({
    franchiseId: String(d.franchiseId ?? ""),
    outletUserId: String(d.outletUserId ?? ""),
    dishId: String(d.dishId ?? ""),
  }))
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const outlet = await loadFranchiseOutlet(admin, franchise.id, data.outletUserId);
      if (!outlet) return { ok: false, error: "That outlet is not part of this franchise." };
      const { data: row, error: rowError } = await admin
        .from("links")
        .select("id, franchise_dish_id")
        .eq("id", data.dishId)
        .eq("user_id", outlet.outlet_user_id)
        .maybeSingle();
      if (rowError) return mutationError(rowError);
      if (!row) return { ok: false, error: "That dish was not found at this outlet." };
      if ((row as { franchise_dish_id?: string | null }).franchise_dish_id) {
        return {
          ok: false,
          error: "That dish comes from the master menu — remove it under Menu items, not here.",
        };
      }
      const { error } = await admin
        .from("links")
        .delete()
        .eq("id", data.dishId)
        .eq("user_id", outlet.outlet_user_id)
        .is("franchise_dish_id", null);
      if (error) return mutationError(error);
      return { ok: true };
    } catch (e) {
      return mutationError(e);
    }
  });

export type PublishMenuOutcome =
  | { ok: true; outlets: number; dishes: number }
  | { ok: false; error: string }
  | { ok: false; unavailable: true };

/**
 * Publish the master menu to ONE outlet — as a SYNC, not a
 * rebuild. Every master dish becomes one enabled product row
 * (or refreshes the row already there); the outlet's own dishes
 * are never touched (they have no franchise_dish_id).
 *
 * The sync matters because each outlet now keeps its OWN menu:
 * dishes the owner removed from that outlet (enabled false)
 * and the order the owner arranged (links.position) live on
 * those rows. A rebuild that deleted and re-inserted every row
 * would wipe both on every publish — including the publish at
 * the end of onboarding, right before the owner arranges the
 * outlet menus. So a row that already exists keeps its enabled
 * state and position, and only its content (name, price, photo,
 * description, category) is refreshed. A dish with no row yet
 * is inserted at the end of the page, after everything already
 * on it (the owner's own dishes included) — never in the middle
 * of an order the owner arranged. An empty master menu
 * publishes nothing and still succeeds — a new outlet simply
 * has no franchise dishes yet.
 *
 * Exported for unit tests, like createFranchiseOutletCore below.
 */
export async function publishMasterMenuToOutlet(
  admin: AdminClient,
  franchiseId: string,
  outletUserId: string,
): Promise<{ ok: true; dishes: number } | { ok: false; error: string }> {
  const { data: dishes, error: dishesError } = await selectFranchiseDishes(admin, franchiseId);
  if (dishesError) {
    return {
      ok: false,
      error: dishesError.message ?? "Could not load the master menu. Please try again.",
    };
  }
  const master = (dishes ?? []) as FranchiseMasterDish[];
  if (master.length === 0) return { ok: true, dishes: 0 };
  const { data: overrides } = await admin
    .from("franchise_price_overrides")
    .select("dish_id, outlet_user_id, price")
    .eq("franchise_id", franchiseId);
  const overrideRows = (
    (overrides ?? []) as { dish_id: string; outlet_user_id: string; price: string }[]
  ).map((o) => ({ dishId: o.dish_id, outletUserId: o.outlet_user_id, price: o.price }));
  const dishIds = master.map((d) => d.id);
  const { data: existing, error: existingError } = await admin
    .from("links")
    .select("id, franchise_dish_id, enabled, position")
    .eq("user_id", outletUserId)
    .in("franchise_dish_id", dishIds);
  if (existingError) {
    return {
      ok: false,
      error: existingError.message ?? "Could not publish the menu. Please try again.",
    };
  }
  const existingRows = (existing ?? []) as {
    id: string;
    franchise_dish_id: string;
    enabled: boolean;
    position: number;
  }[];
  const byDish = new Map(existingRows.map((r) => [r.franchise_dish_id, r]));
  // Where a brand-new dish lands: after the last item already on
  // this page. Best-effort read — if it fails, the franchise
  // rows' own positions are the fallback.
  let nextPosition = existingRows.reduce((m, r) => Math.max(m, r.position ?? -1), -1);
  const { data: positions } = await admin
    .from("links")
    .select("position")
    .eq("user_id", outletUserId)
    .eq("kind", "product");
  for (const row of (positions ?? []) as { position?: number }[]) {
    if (typeof row.position === "number") nextPosition = Math.max(nextPosition, row.position);
  }
  const rows = publishRowsForOutlet(master, overrideRows, outletUserId);
  for (const row of rows) {
    const existingRow = byDish.get(row.dishId);
    if (existingRow) {
      const { error: updateError } = await admin
        .from("links")
        .update({
          title: row.title,
          description: row.description,
          price: row.price,
          image_urls: row.imageUrls,
          category: row.category,
          option_label: row.optionLabel,
          options: row.options,
          option_prices: row.optionPrices,
        })
        .eq("id", existingRow.id);
      if (updateError) {
        return {
          ok: false,
          error: updateError.message ?? "Could not publish the menu. Please try again.",
        };
      }
      continue;
    }
    nextPosition += 1;
    const { error: insertError } = await admin.from("links").insert({
      user_id: outletUserId,
      kind: "product",
      title: row.title,
      url: "",
      position: nextPosition,
      enabled: true,
      price: row.price,
      description: row.description,
      image_urls: row.imageUrls,
      category: row.category,
      option_label: row.optionLabel,
      options: row.options,
      option_prices: row.optionPrices,
      franchise_dish_id: row.dishId,
    });
    if (insertError) {
      return {
        ok: false,
        error: insertError.message ?? "Could not publish the menu. Please try again.",
      };
    }
  }
  return { ok: true, dishes: master.length };
}

/**
 * Publish the master menu to every outlet AND to the
 * head-office menu link page (the owner's own
 * izzytag.shop/<username>): the franchise link is the menu
 * customers are sent to, so it must show the same dishes as
 * the outlets — an empty franchise page after onboarding
 * claimed success was the worst onboarding bug. For each
 * target, delete its previous franchise-published rows and
 * insert one enabled product row per master dish, with the
 * outlet's price override applied. The outlet's own dishes
 * are never touched (they have no franchise_dish_id), and the
 * head office has no price overrides. Zero outlets is fine:
 * the menu still goes live on the head-office page.
 */
/**
 * Publish core, shared by the Publish button and by dish save:
 * saving a master dish now publishes automatically, because an
 * edit that only reached franchise_dishes left every outlet
 * page stale until a separate Publish tap — sizes added to a
 * dish never showed on the customer menu (Mukesh, 2026-12-13).
 */
export async function publishFranchiseMenuCore(
  admin: AdminClient,
  franchiseId: string,
  ownerUserId: string,
): Promise<PublishMenuOutcome> {
  const { data: dishes, error: dishesError } = await admin
    .from("franchise_dishes")
    .select("id, name, description, price, image, category, position")
    .eq("franchise_id", franchiseId)
    .order("position", { ascending: true });
  if (dishesError) return mutationError(dishesError) as PublishMenuOutcome;
  const master = (dishes ?? []) as FranchiseMasterDish[];
  if (master.length === 0)
    return { ok: false, error: "Add at least one dish to the master menu before publishing." };
  const { data: outlets, error: outletsError } = await admin
    .from("franchise_outlets")
    .select("outlet_user_id")
    .eq("franchise_id", franchiseId);
  if (outletsError) return mutationError(outletsError) as PublishMenuOutcome;
  const outletIds = ((outlets ?? []) as { outlet_user_id: string }[]).map(
    (o) => o.outlet_user_id,
  );
  for (const outletUserId of outletIds) {
    const published = await publishMasterMenuToOutlet(admin, franchiseId, outletUserId);
    if (!published.ok) return { ok: false, error: published.error };
  }
  const ownerPublished = await publishMasterMenuToOutlet(admin, franchiseId, ownerUserId);
  if (!ownerPublished.ok) return { ok: false, error: ownerPublished.error };
  return { ok: true, outlets: outletIds.length, dishes: master.length };
}

export const publishFranchiseMenu = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string }) => ({ franchiseId: String(d.franchiseId ?? "") }))
  .handler(async ({ context, data }): Promise<PublishMenuOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      return await publishFranchiseMenuCore(admin, franchise.id, context.userId);
    } catch (e) {
      return mutationError(e) as PublishMenuOutcome;
    }
  });

// ------------------------------------------------------------------
// Per-outlet menus (onboarding step 13 + outlet view)
// ------------------------------------------------------------------

/**
 * Per-outlet menu state lives on the outlet's own published
 * rows — links.enabled (removed or not) and links.position
 * (the owner's order) — the same rows the public page reads
 * (enabled only, ordered by position), so what the owner
 * arranges here is exactly what customers see. No new table:
 * a removed dish is a disabled row, a reorder is a position,
 * and the master menu stays the full list in franchise_dishes.
 * A publish never resets either (see publishMasterMenuToOutlet
 * above: it syncs content and keeps enabled + position).
 */

export type FranchiseOutletMenuItemState = {
  dishId: string;
  position: number;
  hidden: boolean;
};

export type FranchiseOutletMenuStateData =
  | { available: false; items: null }
  | { available: true; items: FranchiseOutletMenuItemState[] | null };

/**
 * One outlet's menu as the owner arranged it: every master
 * dish, in the outlet's own order, hidden ones flagged. Null
 * when the outlet is not part of this franchise (or the load
 * failed) — the caller then starts from the full master menu,
 * which is the safe default: the outlet shows everything.
 */
export const franchiseOutletMenuState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string; outletUserId: string }) => ({
    franchiseId: String(d.franchiseId ?? ""),
    outletUserId: String(d.outletUserId ?? ""),
  }))
  .handler(async ({ context, data }): Promise<FranchiseOutletMenuStateData> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const outlet = await loadFranchiseOutlet(admin, franchise.id, data.outletUserId);
      if (!outlet) return { available: true, items: null };
      const { data: dishes, error: dishesError } = await admin
        .from("franchise_dishes")
        .select("id, position")
        .eq("franchise_id", franchise.id)
        .order("position", { ascending: true });
      if (dishesError) {
        if (isMissingFranchiseTableError(dishesError)) return { available: false, items: null };
        return { available: true, items: null };
      }
      const master = (dishes ?? []) as { id: string; position: number }[];
      const dishIds = master.map((d) => d.id);
      let rows: { dishId: string; position: number; enabled: boolean }[] = [];
      if (dishIds.length > 0) {
        const { data: linksRows, error: linksError } = await admin
          .from("links")
          .select("franchise_dish_id, position, enabled")
          .eq("user_id", outlet.outlet_user_id)
          .in("franchise_dish_id", dishIds);
        if (linksError) return { available: true, items: null };
        rows = (
          (linksRows ?? []) as {
            franchise_dish_id: string;
            position: number;
            enabled: boolean;
          }[]
        ).map((r) => ({
          dishId: r.franchise_dish_id,
          position: r.position,
          enabled: r.enabled,
        }));
      }
      return { available: true, items: outletMenuItems(master, rows) };
    } catch (e) {
      if (isMissingFranchiseTableError(e as { code?: string; message?: string }))
        return { available: false, items: null };
      return { available: true, items: null };
    }
  });

/**
 * Save one outlet's menu, separated from the server-fn handler
 * so it can be unit-tested with a fake admin client.
 *
 * The caller sends the outlet's FULL menu — every master dish
 * it shows, in display order, each flagged hidden or not. The
 * position is the item's place in that list: the list IS the
 * order, so the server assigns position by index and never
 * trusts a client-sent position. Dishes not in the list are
 * left exactly as they are (a stale client after a dish was
 * added elsewhere must not wipe the new dish). A dish with no
 * published row yet is inserted (with its price override, if
 * any); a dish with a row gets its enabled state + position
 * updated. The master menu is never touched.
 */
export async function setFranchiseOutletMenuCore(
  admin: AdminClient,
  franchiseId: string,
  outletUserId: string,
  items: { dishId: string; hidden: boolean }[],
): Promise<FranchiseMutationOutcome> {
  const outlet = await loadFranchiseOutlet(admin, franchiseId, outletUserId);
  if (!outlet) return { ok: false, error: "That outlet is not part of this franchise." };
  const seen = new Set<string>();
  const ordered: { dishId: string; hidden: boolean }[] = [];
  for (const item of items ?? []) {
    const dishId = String(item?.dishId ?? "");
    if (!dishId || seen.has(dishId)) continue;
    seen.add(dishId);
    ordered.push({ dishId, hidden: Boolean(item?.hidden) });
  }
  const { data: dishes, error: dishesError } = await selectFranchiseDishes(admin, franchiseId);
  if (dishesError) return mutationError(dishesError);
  const master = (dishes ?? []) as FranchiseMasterDish[];
  const masterById = new Map(master.map((d) => [d.id, d]));
  const known = ordered.filter((it) => masterById.has(it.dishId));
  if (known.length === 0) return { ok: true };
  const dishIds = known.map((it) => it.dishId);
  const { data: overrides } = await admin
    .from("franchise_price_overrides")
    .select("dish_id, outlet_user_id, price")
    .eq("franchise_id", franchiseId);
  const overrideRows = (
    (overrides ?? []) as { dish_id: string; outlet_user_id: string; price: string }[]
  ).map((o) => ({ dishId: o.dish_id, outletUserId: o.outlet_user_id, price: o.price }));
  const { data: existing, error: existingError } = await admin
    .from("links")
    .select("id, franchise_dish_id, enabled, position")
    .eq("user_id", outletUserId)
    .in("franchise_dish_id", dishIds);
  if (existingError) return mutationError(existingError);
  const byDish = new Map(
    ((existing ?? []) as { id: string; franchise_dish_id: string }[]).map((r) => [
      r.franchise_dish_id,
      r,
    ]),
  );
  const publishById = new Map(
    publishRowsForOutlet(master, overrideRows, outletUserId).map((r) => [r.dishId, r]),
  );
  for (let i = 0; i < known.length; i++) {
    const item = known[i];
    const row = byDish.get(item.dishId);
    if (row) {
      const { error } = await admin
        .from("links")
        .update({ enabled: !item.hidden, position: i })
        .eq("id", row.id);
      if (error) return mutationError(error);
      continue;
    }
    const pub = publishById.get(item.dishId);
    if (!pub) continue;
    const { error } = await admin.from("links").insert({
      user_id: outletUserId,
      kind: "product",
      title: pub.title,
      url: "",
      position: i,
      enabled: !item.hidden,
      price: pub.price,
      description: pub.description,
      image_urls: pub.imageUrls,
      category: pub.category,
      option_label: pub.optionLabel,
      options: pub.options,
      option_prices: pub.optionPrices,
      franchise_dish_id: pub.dishId,
    });
    if (error) return mutationError(error);
  }
  return { ok: true };
}

export const setFranchiseOutletMenu = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      franchiseId: string;
      outletUserId: string;
      items: { dishId: string; hidden: boolean }[];
    }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      outletUserId: String(d.outletUserId ?? ""),
      items: Array.isArray(d.items)
        ? d.items.map((it) => ({
            dishId: String(it?.dishId ?? ""),
            hidden: Boolean(it?.hidden),
          }))
        : [],
    }),
  )
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      return await setFranchiseOutletMenuCore(admin, franchise.id, data.outletUserId, data.items);
    } catch (e) {
      return mutationError(e);
    }
  });

// ------------------------------------------------------------------
// Combined billing (Razorpay, India only)
// ------------------------------------------------------------------

type RazorpayEnv = { keyId: string; keySecret: string; planId: string };

function razorpayEnv(): RazorpayEnv | null {
  const keyId = process.env["RAZORPAY_KEY_ID"];
  const keySecret = process.env["RAZORPAY_KEY_SECRET"];
  const planId = process.env["RAZORPAY_PLAN_ID_INR"];
  if (!keyId || !keySecret || !planId) return null;
  return { keyId, keySecret, planId };
}

export type CreateFranchiseSubscriptionOutcome =
  | {
      configured: true;
      subscription_id: string;
      key_id: string;
      outletCount: number;
      amountInr: number;
    }
  | { configured: false; reason: string };

export const createFranchiseSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string }) => ({ franchiseId: String(d.franchiseId ?? "") }))
  .handler(async ({ context, data }): Promise<CreateFranchiseSubscriptionOutcome> => {
    const env = razorpayEnv();
    if (!env) {
      return {
        configured: false,
        reason:
          "Razorpay is not connected yet — add the Razorpay keys and the ₹99 plan in Vercel to enable the combined bill.",
      };
    }
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const { data: outlets, error: outletsError } = await admin
        .from("franchise_outlets")
        .select("outlet_user_id")
        .eq("franchise_id", franchise.id);
      if (outletsError) {
        if (isMissingFranchiseTableError(outletsError)) {
          return {
            configured: false,
            reason:
              "Franchise is not set up yet — the franchise database update has not been applied.",
          };
        }
        throw new Error("Could not load your outlets. Please try again.");
      }
      const outletCount = outlets?.length ?? 0;
      if (outletCount === 0) {
        return {
          configured: false,
          reason: "Add at least one outlet before starting the combined bill.",
        };
      }
      const { data: existing } = await admin
        .from("franchise_subscriptions")
        .select("status, razorpay_subscription_id")
        .eq("franchise_id", franchise.id)
        .maybeSingle();
      if (existing?.status === "active") {
        return {
          configured: false,
          reason: "The combined bill is already active for this franchise.",
        };
      }
      const { createRazorpaySubscription: create } = await import("./razorpay.server");
      const subscription = await create({
        keyId: env.keyId,
        keySecret: env.keySecret,
        planId: env.planId,
        userId: context.userId,
        quantity: outletCount,
        notes: { franchise_id: franchise.id },
      });
      return {
        configured: true,
        subscription_id: subscription.id,
        key_id: env.keyId,
        outletCount,
        amountInr: franchiseMonthlyBill(outletCount),
      };
    } catch {
      throw new Error("Could not start Razorpay checkout. Please try again.");
    }
  });

export type VerifyFranchisePaymentOutcome = { ok: true } | { ok: false; error: string };

export const verifyFranchisePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { franchiseId: string; paymentId: string; subscriptionId: string; signature: string }) => ({
      franchiseId: String(d.franchiseId ?? ""),
      paymentId: String(d.paymentId ?? ""),
      subscriptionId: String(d.subscriptionId ?? ""),
      signature: String(d.signature ?? ""),
    }),
  )
  .handler(async ({ context, data }): Promise<VerifyFranchisePaymentOutcome> => {
    const env = razorpayEnv();
    if (!env) return { ok: false, error: "Razorpay is not connected yet." };
    if (!data.paymentId || !data.subscriptionId || !data.signature) {
      return { ok: false, error: "Payment details are incomplete." };
    }
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const { getRazorpaySubscription, verifyRazorpaySignature } =
        await import("./razorpay.server");
      let subscription;
      try {
        subscription = await getRazorpaySubscription({
          keyId: env.keyId,
          keySecret: env.keySecret,
          subscriptionId: data.subscriptionId,
        });
      } catch {
        return { ok: false, error: "Could not verify this payment. Please contact support." };
      }
      // The subscription must be this franchise's bill, owned by
      // the caller — checked against Razorpay, never the browser.
      if (
        subscription.notes?.franchise_id !== franchise.id ||
        subscription.notes?.user_id !== context.userId
      ) {
        return { ok: false, error: "This payment does not belong to your franchise." };
      }
      if (subscription.status !== "active" && subscription.status !== "authenticated") {
        return { ok: false, error: "This subscription is not active yet." };
      }
      const valid = verifyRazorpaySignature({
        paymentId: data.paymentId,
        subscriptionId: data.subscriptionId,
        signature: data.signature,
        secret: env.keySecret,
      });
      if (!valid) return { ok: false, error: "Payment verification failed." };
      const periodEnd =
        typeof subscription.current_end === "number" && Number.isFinite(subscription.current_end)
          ? new Date(subscription.current_end * 1000).toISOString()
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const { activateFranchiseSubscription } = await import("./razorpay-webhook.server");
      await activateFranchiseSubscription(admin, {
        franchiseId: franchise.id,
        subscriptionId: data.subscriptionId,
        periodEnd,
      });
      return { ok: true };
    } catch (e) {
      if (e instanceof Error && /not set up yet|not found/.test(e.message)) {
        return { ok: false, error: e.message };
      }
      return {
        ok: false,
        error:
          "Payment verified, but the franchise bill could not be activated. Please contact support.",
      };
    }
  });

export const cancelFranchiseSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { franchiseId: string }) => ({ franchiseId: String(d.franchiseId ?? "") }))
  .handler(async ({ context, data }): Promise<FranchiseMutationOutcome> => {
    const env = razorpayEnv();
    if (!env) return { ok: false, error: "Razorpay is not connected yet." };
    try {
      const admin = await loadAdmin();
      const franchise = await requireOwnedFranchise(admin, context.userId, data.franchiseId);
      const { data: sub } = await admin
        .from("franchise_subscriptions")
        .select("razorpay_subscription_id, status, current_period_end")
        .eq("franchise_id", franchise.id)
        .maybeSingle();
      const subscriptionId = (sub as { razorpay_subscription_id?: string | null } | null)
        ?.razorpay_subscription_id;
      if (!subscriptionId)
        return { ok: false, error: "There is no active combined bill to cancel." };
      const { cancelRazorpaySubscription, cancellationDecision, getRazorpaySubscription } =
        await import("./razorpay.server");
      let fetched;
      try {
        fetched = await getRazorpaySubscription({
          keyId: env.keyId,
          keySecret: env.keySecret,
          subscriptionId,
        });
      } catch {
        return { ok: false, error: "Could not reach Razorpay right now. Please try again." };
      }
      if (
        fetched.notes?.franchise_id !== franchise.id ||
        fetched.notes?.user_id !== context.userId
      ) {
        return { ok: false, error: "This subscription does not belong to your franchise." };
      }
      const decision = cancellationDecision(fetched.status);
      if (decision === "already_ended") return { ok: true };
      if (decision === "unavailable") {
        return {
          ok: false,
          error:
            "This subscription isn't in a state that can be cancelled right now. Please contact support.",
        };
      }
      try {
        await cancelRazorpaySubscription({
          keyId: env.keyId,
          keySecret: env.keySecret,
          subscriptionId,
        });
      } catch {
        return {
          ok: false,
          error: "Razorpay could not cancel this subscription right now. Please try again.",
        };
      }
      // The bill stays active until the paid-through date; the
      // webhook marks it cancelled when Razorpay ends it.
      return { ok: true };
    } catch (e) {
      return mutationError(e);
    }
  });
