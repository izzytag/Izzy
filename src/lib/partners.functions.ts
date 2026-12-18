import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isAdminEmail, parseAdminEmails } from "./admin";
import {
  attributionPartnerFromRow,
  customerCommissionForMonth,
  decidePartnerAttribution,
  isMissingPartnerTableError,
  isPaidProNow,
  maskBankAccountNumber,
  monthKey,
  monthlyEarnings,
  nextPayoutDateKey,
  paidMonths,
  partnerCodeFromName,
  partnerCustomerStatus,
  partnerDashboardState,
  partnerEarningsSummary,
  parsePartnerCode,
  referralGate,
  validatePartnerApplication,
  validatePartnerPayoutDetails,
  type JoinCodeCheck,
  type PartnerCapture,
  type PartnerSubscriptionLike,
} from "./partners";

/**
 * Izzy Partner programme server functions.
 *
 * Security shape (mirrors referral.functions.ts + admin.functions.ts):
 * - Partners sign up for an Izzy account first, then apply from
 *   the signed-in dashboard. Applications and payout details go
 *   through these server functions with validation — never a
 *   direct browser insert. The partners table has no
 *   anon/authenticated write policies (migration 0017); everything
 *   writes as service role, always scoped to the caller's account.
 * - Attribution is server-side only: the browser sends the stored
 *   /join/<code> capture, the server resolves it to a pending or
 *   approved partner and writes profiles.partner_id. The DB guard
 *   rejects any other writer. Codes are generated at application
 *   (2026-12-06) so partners can start sharing while under
 *   review; a rejected partner's code attributes nothing, and
 *   commission still needs the genuine-referral gate plus partner
 *   approval before any payout can happen.
 * - Admin functions re-check the ADMIN_EMAILS allowlist on every
 *   call; the /admin route guard is UX only.
 * - Payouts: "mark paid" only RECORDS a payout the platform owner
 *   has already made manually by UPI. No money moves here.
 *
 * Graceful degradation: until migration 0017 is applied, the
 * partner tables do not exist. Every function detects that error
 * and reports the programme as unavailable instead of failing.
 */

async function loadAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

type AdminClient = Awaited<ReturnType<typeof loadAdmin>>;

type AdminContext = { supabase: unknown; userId: string };

async function requireAdmin(context: AdminContext): Promise<{ email: string; admin: AdminClient }> {
  const supabase = context.supabase as {
    auth: { getUser: () => Promise<{ data: { user: { email?: string } | null } }> };
  };
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email ?? null;
  const allowlist = parseAdminEmails(process.env["ADMIN_EMAILS"]);
  if (!isAdminEmail(email, allowlist)) {
    throw new Error("Admin access is not enabled for this account.");
  }
  return { email: email as string, admin: await loadAdmin() };
}

async function writeAudit(
  admin: AdminClient,
  adminEmail: string,
  entry: { action: string; targetUserId?: string | null; reason?: string | null; details?: Record<string, string | number | boolean | null> | null },
): Promise<void> {
  const { error } = await admin.from("admin_audit_log").insert({
    admin_email: adminEmail,
    action: entry.action,
    target_user_id: entry.targetUserId ?? null,
    target_username: null,
    reason: entry.reason ?? null,
    details: entry.details ?? null,
  });
  if (error) console.error("[partners] audit log write failed:", entry.action, error.message);
}

const uuid = (v: unknown) => {
  const s = String(v ?? "");
  return /^[0-9a-fA-F-]{36}$/.test(s) ? s : "";
};

type WriteError = { code?: string; message?: string } | null;

/**
 * Run a partners write with a freshly generated code, retrying
 * with a new suffix when the code collides (23505 unique
 * violation). Returns the code that was written, or the first
 * non-collision error. Codes are generated at application time;
 * the same retry shape was previously used at approval.
 */
async function writeWithUniqueCode(
  name: string,
  write: (code: string) => Promise<{ error: WriteError }>,
): Promise<{ code: string | null; error: WriteError }> {
  let lastError: WriteError = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = partnerCodeFromName(name, 1000 + Math.floor(Math.random() * 9000));
    const { error } = await write(candidate);
    if (!error) return { code: candidate, error: null };
    if (error.code !== "23505") return { code: null, error };
    lastError = error;
  }
  return { code: null, error: lastError };
}

/**
 * Self-heal for partners who applied before codes were generated
 * at application: mint a code on first dashboard load. The update
 * is guarded by `code is null`, so a concurrent mint wins and we
 * re-read the stored code instead of inventing a second one.
 */
async function ensurePartnerCode(
  admin: AdminClient,
  partner: { id: string; name: string; code: string | null },
): Promise<string | null> {
  if (partner.code) return partner.code;
  const { code } = await writeWithUniqueCode(partner.name, async (candidate) => {
    const { data, error } = await admin
      .from("partners")
      .update({ code: candidate })
      .eq("id", partner.id)
      .is("code", null)
      .select("code");
    if (error) return { error };
    if (!data || data.length === 0) return { error: { code: "ALREADY_SET", message: "code already set" } };
    return { error: null };
  });
  if (code) return code;
  const { data } = await admin.from("partners").select("code").eq("id", partner.id).maybeSingle();
  return data?.code ?? null;
}

/**
 * Lazily stamp subscriptions.pro_since the first time an active Pro
 * subscription is seen without one (migration 0017 backfills
 * then-active rows; this covers activations after it). Best effort:
 * pre-migration the update fails and is ignored.
 */
async function stampProSince(admin: AdminClient, userId: string, sub: PartnerSubscriptionLike): Promise<PartnerSubscriptionLike> {
  if (!sub || sub.pro_since || !isPaidProNow(sub)) return sub;
  const nowIso = new Date().toISOString();
  const { error } = await admin
    .from("subscriptions")
    .update({ pro_since: nowIso })
    .eq("user_id", userId)
    .is("pro_since", null);
  if (error) return sub;
  return { ...sub, pro_since: nowIso };
}

type CustomerFacts = {
  userId: string;
  username: string | null;
  displayName: string | null;
  /** Account creation date (profiles.created_at) — "joined" date. */
  joinedAt: string | null;
  sub: PartnerSubscriptionLike;
  liveItemCount: number;
  adminApproved: boolean;
};

/** Load gate facts for a set of referred customers (service role). */
async function loadCustomerFacts(admin: AdminClient, userIds: string[]): Promise<CustomerFacts[]> {
  if (userIds.length === 0) return [];
  const [{ data: profiles }, { data: subs }, { data: liveItems }, { data: approvals }] = await Promise.all([
    admin.from("profiles").select("id, username, display_name, created_at").in("id", userIds),
    admin.from("subscriptions").select("user_id, plan, status, current_period_end, pro_since").in("user_id", userIds),
    admin.from("links").select("user_id").in("user_id", userIds).eq("kind", "product").eq("enabled", true),
    admin.from("referral_approvals").select("customer_user_id").in("customer_user_id", userIds),
  ]);
  const subByUser = new Map<string, PartnerSubscriptionLike>();
  for (const s of subs ?? []) {
    subByUser.set(s.user_id, {
      plan: s.plan,
      status: s.status,
      current_period_end: s.current_period_end,
      pro_since: (s as { pro_since?: string | null }).pro_since ?? null,
    });
  }
  const liveCounts = new Map<string, number>();
  for (const item of liveItems ?? []) liveCounts.set(item.user_id, (liveCounts.get(item.user_id) ?? 0) + 1);
  const approvedSet = new Set((approvals ?? []).map((a) => a.customer_user_id));
  const facts: CustomerFacts[] = [];
  for (const p of profiles ?? []) {
    const sub = await stampProSince(admin, p.id, subByUser.get(p.id) ?? null);
    facts.push({
      userId: p.id,
      username: p.username,
      displayName: p.display_name,
      joinedAt: (p as { created_at?: string | null }).created_at ?? null,
      sub,
      liveItemCount: liveCounts.get(p.id) ?? 0,
      adminApproved: approvedSet.has(p.id),
    });
  }
  return facts;
}

function customerView(f: CustomerFacts, month: Date) {
  const gate = referralGate({ sub: f.sub, liveItemCount: f.liveItemCount, adminApproved: f.adminApproved, now: month });
  return {
    userId: f.userId,
    username: f.username,
    displayName: f.displayName,
    joinedAt: f.joinedAt,
    paid: gate.paid,
    published: gate.published,
    approved: gate.approved,
    counts: gate.counts,
    status: partnerCustomerStatus(gate),
    /** This customer's commission for the current month (₹0 unless earning). */
    monthlyRate: customerCommissionForMonth({
      sub: f.sub,
      liveItemCount: f.liveItemCount,
      adminApproved: f.adminApproved,
      month,
    }),
    paidMonths: paidMonths(f.sub, month),
  };
}

// ------------------------------------------------------------------
// Signed-in: partner application (from the dashboard)
// ------------------------------------------------------------------

export type PartnerApplicationOutcome =
  | { ok: true }
  | { ok: false; error: string }
  | { ok: false; unavailable: true };

export const applyAsPartner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { name?: string; city?: string; whatsapp?: string; reachEstimate?: string }) => ({
    name: String(d?.name ?? "").slice(0, 120),
    city: String(d?.city ?? "").slice(0, 120),
    whatsapp: String(d?.whatsapp ?? "").slice(0, 30),
    reachEstimate: String(d?.reachEstimate ?? "").slice(0, 300),
  }))
  .handler(async ({ context, data }): Promise<PartnerApplicationOutcome> => {
    const validation = validatePartnerApplication(data);
    if (!validation.ok) return { ok: false, error: validation.error };
    const { name, city, whatsapp, reachEstimate } = validation.value;

    const admin = await loadAdmin();
    // One partner row per account. A rejected applicant may apply
    // again (their row is reset to pending below).
    const { data: byUser, error: byUserError } = await admin
      .from("partners")
      .select("id, status")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (byUserError) {
      if (isMissingPartnerTableError(byUserError)) return { ok: false, unavailable: true };
      throw new Error("Could not submit your application. Please try again.");
    }
    if (byUser && byUser.status !== "rejected") {
      return {
        ok: false,
        error:
          byUser.status === "approved"
            ? "You are already an approved Izzy Partner."
            : "Your partner application is already under review. We will contact you on WhatsApp.",
      };
    }

    // Dedupe by WhatsApp number as well. An unlinked pending
    // application from the earlier public form (same number) is
    // claimed by this account instead of duplicated.
    const { data: byWhatsapp, error: byWhatsappError } = await admin
      .from("partners")
      .select("id, status, user_id, code")
      .eq("whatsapp", whatsapp)
      .in("status", ["pending", "approved"])
      .maybeSingle();
    if (byWhatsappError) {
      if (isMissingPartnerTableError(byWhatsappError)) return { ok: false, unavailable: true };
      throw new Error("Could not submit your application. Please try again.");
    }
    if (byWhatsapp && byWhatsapp.id !== byUser?.id) {
      if (!byWhatsapp.user_id && byWhatsapp.status === "pending" && !byUser) {
        // Claim the unlinked application. Mint its code now if it
        // predates code-on-application, so the link works at once.
        const claim = (code: string | null) =>
          admin
            .from("partners")
            .update({
              user_id: context.userId,
              name,
              city,
              reach_estimate: reachEstimate,
              ...(code ? { code } : {}),
            })
            .eq("id", byWhatsapp.id)
            .is("user_id", null);
        const { error } = byWhatsapp.code
          ? await claim(null)
          : await writeWithUniqueCode(name, async (candidate) => {
              const res = await claim(candidate);
              return { error: res.error };
            });
        if (error) {
          if (isMissingPartnerTableError(error)) return { ok: false, unavailable: true };
          throw new Error("Could not submit your application. Please try again.");
        }
        return { ok: true };
      }
      return {
        ok: false,
        error:
          byWhatsapp.status === "approved"
            ? "This WhatsApp number is already an approved Izzy Partner."
            : "We already have an application from this WhatsApp number. We will contact you soon.",
      };
    }

    if (byUser) {
      // Re-application after rejection: reset the same row with a
      // FRESH code — the rejected application's link stays dead.
      const { error } = await writeWithUniqueCode(name, async (candidate) => {
        const res = await admin
          .from("partners")
          .update({
            name,
            city,
            whatsapp,
            reach_estimate: reachEstimate,
            status: "pending",
            code: candidate,
            approved_at: null,
            created_at: new Date().toISOString(),
          })
          .eq("id", byUser.id)
          .eq("user_id", context.userId);
        return { error: res.error };
      });
      if (error) {
        if (isMissingPartnerTableError(error)) return { ok: false, unavailable: true };
        throw new Error("Could not submit your application. Please try again.");
      }
      return { ok: true };
    }

    // New application: the personal code (and therefore the link
    // and QR) exists from this moment, while the application is
    // still under review.
    const { error } = await writeWithUniqueCode(name, async (candidate) => {
      const res = await admin.from("partners").insert({
        user_id: context.userId,
        name,
        city,
        whatsapp,
        reach_estimate: reachEstimate,
        status: "pending",
        code: candidate,
      });
      return { error: res.error };
    });
    if (error) {
      if (isMissingPartnerTableError(error)) return { ok: false, unavailable: true };
      throw new Error("Could not submit your application. Please try again.");
    }
    return { ok: true };
  });

// ------------------------------------------------------------------
// Join-link check: is this /join/<code> a live partner link?
// ------------------------------------------------------------------

/**
 * Public (signed-out) check for the /join/<code> landing page
 * (2026-12-06 polish fix). Returns only whether the code resolves
 * to a pending or approved partner — no partner data leaves the
 * server. "unavailable" (tables missing / lookup failed) tells
 * the page to proceed to signup exactly as before, so a broken
 * check never blocks anyone.
 */
export const checkPartnerCode = createServerFn({ method: "GET" })
  .inputValidator((d: { code?: string }) => ({
    code: String(d?.code ?? "").trim().toLowerCase().slice(0, 40),
  }))
  .handler(async ({ data }): Promise<{ status: JoinCodeCheck }> => {
    const parsedCode = parsePartnerCode(data.code);
    if (!parsedCode) return { status: "invalid" };
    try {
      const admin = await loadAdmin();
      const { data: partner, error } = await admin
        .from("partners")
        .select("id, user_id, status")
        .eq("code", parsedCode)
        .maybeSingle();
      if (error) return { status: "unavailable" };
      return { status: attributionPartnerFromRow(partner) ? "valid" : "invalid" };
    } catch {
      return { status: "unavailable" };
    }
  });

// ------------------------------------------------------------------
// Attribution: /join/<code> capture → profiles.partner_id
// ------------------------------------------------------------------

type PartnerAttributionOutcome =
  | { attributed: true }
  | { attributed: false; reason: "invalid" | "expired" | "self" | "already" | "unknown" | "unavailable" };

export const claimPartnerAttribution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code?: string; capturedAt?: number }) => ({
    code: String(d?.code ?? "").trim().toLowerCase().slice(0, 40),
    capturedAt: Number(d?.capturedAt) || 0,
  }))
  .handler(async ({ context, data }): Promise<PartnerAttributionOutcome> => {
    const parsedCode = parsePartnerCode(data.code);
    const capture: PartnerCapture | null = parsedCode ? { code: parsedCode, capturedAt: data.capturedAt } : null;
    if (!capture || !Number.isFinite(capture.capturedAt)) return { attributed: false, reason: "invalid" };

    const admin = await loadAdmin();
    const { data: caller, error: callerError } = await admin
      .from("profiles")
      .select("id, partner_id")
      .eq("id", context.userId)
      .maybeSingle();
    if (callerError) {
      if (isMissingPartnerTableError(callerError)) return { attributed: false, reason: "unavailable" };
      throw new Error("Could not record the partner link. Please try again.");
    }
    if (!caller) return { attributed: false, reason: "invalid" };

    // Codes exist from application time, so pending partners
    // attribute too — no onboarding is lost during review.
    // Rejected partners resolve to null and attribute nothing.
    const { data: partner, error: partnerError } = await admin
      .from("partners")
      .select("id, user_id, status")
      .eq("code", capture.code)
      .maybeSingle();
    if (partnerError) {
      if (isMissingPartnerTableError(partnerError)) return { attributed: false, reason: "unavailable" };
      throw new Error("Could not record the partner link. Please try again.");
    }

    const decision = decidePartnerAttribution({
      capture,
      callerId: context.userId,
      callerPartnerId: (caller as { partner_id?: string | null }).partner_id ?? null,
      partner: attributionPartnerFromRow(partner),
      now: Date.now(),
    });
    if (!decision.ok) return { attributed: false, reason: decision.reason };

    const { data: updated, error: updateError } = await admin
      .from("profiles")
      .update({ partner_id: decision.partnerId })
      .eq("id", context.userId)
      .is("partner_id", null)
      .select("id");
    if (updateError) {
      if (isMissingPartnerTableError(updateError)) return { attributed: false, reason: "unavailable" };
      throw new Error("Could not record the partner link. Please try again.");
    }
    if (!updated || updated.length === 0) return { attributed: false, reason: "already" };
    return { attributed: true };
  });

// ------------------------------------------------------------------
// Partner dashboard (signed-in partner) + payout details
// ------------------------------------------------------------------

type PartnerPayoutRow = {
  bank_account_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  bank_name: string | null;
  upi_id: string | null;
};

/**
 * Payout columns arrive with migration 0018. They are loaded in a
 * separate query so the rest of the programme keeps working before
 * 0018 is applied: `available: false` means "not set up yet".
 */
async function loadPayoutDetails(
  admin: AdminClient,
  partnerId: string,
): Promise<{ available: boolean; row: PartnerPayoutRow | null }> {
  const { data, error } = await admin
    .from("partners")
    .select("bank_account_name, bank_account_number, bank_ifsc, bank_name, upi_id")
    .eq("id", partnerId)
    .maybeSingle();
  if (error) {
    if (isMissingPartnerTableError(error)) return { available: false, row: null };
    throw new Error("Could not load payout details. Please try again.");
  }
  return { available: true, row: (data as PartnerPayoutRow | null) ?? null };
}

export type PartnerPayoutDetailsView = {
  accountName: string;
  accountNumberMasked: string;
  ifsc: string;
  bankName: string | null;
  upiId: string | null;
  complete: boolean;
};

function payoutDetailsView(row: PartnerPayoutRow | null): PartnerPayoutDetailsView | null {
  if (!row?.bank_account_name || !row.bank_account_number || !row.bank_ifsc) return null;
  return {
    accountName: row.bank_account_name,
    accountNumberMasked: maskBankAccountNumber(row.bank_account_number),
    ifsc: row.bank_ifsc,
    bankName: row.bank_name,
    upiId: row.upi_id,
    complete: true,
  };
}

export type PartnerApplicationPrefill = {
  name: string;
  city: string;
  whatsapp: string;
  reachEstimate: string;
};

export type PartnerPayoutEntry = {
  month: string;
  amount: number;
  status: "paid" | "pending";
  paidAt: string | null;
};

/**
 * Full partner dashboard body (2026-12-06). Pending and approved
 * partners get the same shape; for pending partners every earnings
 * figure is 0 (earnings count only after approval) and payout
 * details stay locked, but customers brought in through the live
 * link are already visible.
 */
export type PartnerDashboardBody = {
  partner: {
    name: string;
    code: string | null;
    status: string;
    /** Application date — "partner since" for pending partners. */
    createdAt: string | null;
    approvedAt: string | null;
  };
  payoutDetailsAvailable: boolean;
  payoutDetails: PartnerPayoutDetailsView | null;
  customers: ReturnType<typeof customerView>[];
  earningsThisMonth: number;
  totalEarned: number;
  totalPaidOut: number;
  /** Next payout date, YYYY-MM-DD (5th of the month). */
  nextPayoutDate: string;
  payouts: PartnerPayoutEntry[];
};

export type PartnerDashboardData =
  | { available: false }
  | { available: true; state: "none"; prefill: PartnerApplicationPrefill }
  | { available: true; state: "rejected"; prefill: PartnerApplicationPrefill }
  | ({ available: true; state: "pending" } & PartnerDashboardBody)
  | ({ available: true; state: "approved" } & PartnerDashboardBody);

export const partnerDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PartnerDashboardData> => {
    const admin = await loadAdmin();
    const { data: partner, error } = await admin
      .from("partners")
      .select("id, name, city, whatsapp, reach_estimate, code, status, created_at, approved_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) {
      if (isMissingPartnerTableError(error)) return { available: false };
      throw new Error("Could not load your partner page. Please try again.");
    }
    if (!partner) {
      const { data: profile } = await admin
        .from("profiles")
        .select("display_name, whatsapp")
        .eq("id", context.userId)
        .maybeSingle();
      return {
        available: true,
        state: "none",
        prefill: {
          name: profile?.display_name ?? "",
          city: "",
          whatsapp: profile?.whatsapp ?? "",
          reachEstimate: "",
        },
      };
    }
    const state = partnerDashboardState(partner.status);
    if (state !== "pending" && state !== "approved") {
      return {
        available: true,
        state: "rejected",
        prefill: {
          name: partner.name,
          city: partner.city,
          whatsapp: partner.whatsapp,
          reachEstimate: partner.reach_estimate ?? "",
        },
      };
    }
    // The link is live from application, so pending partners see
    // the full dashboard too — customers included. Partners who
    // applied before code-on-application get their code minted
    // here. Earnings stay ₹0 until approval.
    const code = await ensurePartnerCode(admin, partner);
    const now = new Date();
    const { data: referred } = await admin.from("profiles").select("id").eq("partner_id", partner.id);
    const facts = await loadCustomerFacts(admin, (referred ?? []).map((r) => r.id));
    const customers = facts.map((f) => customerView(f, now));
    const partnerView = {
      name: partner.name,
      code,
      status: partner.status,
      createdAt: (partner as { created_at?: string | null }).created_at ?? null,
      approvedAt: (partner as { approved_at?: string | null }).approved_at ?? null,
    };

    if (state === "pending") {
      return {
        available: true,
        state: "pending",
        partner: partnerView,
        payoutDetailsAvailable: false,
        payoutDetails: null,
        // Per-customer rates are earnings — held at ₹0 until approval.
        customers: customers.map((c) => ({ ...c, monthlyRate: 0 })),
        earningsThisMonth: 0,
        totalEarned: 0,
        totalPaidOut: 0,
        nextPayoutDate: nextPayoutDateKey(now),
        payouts: [],
      };
    }

    const payout = await loadPayoutDetails(admin, partner.id);
    const { data: payouts } = await admin
      .from("partner_payouts")
      .select("month, amount, paid_at")
      .eq("partner_id", partner.id)
      .order("month", { ascending: false });
    const paidRows = (payouts ?? []).map((p) => ({ month: p.month, amount: p.amount, paidAt: p.paid_at }));
    const summary = partnerEarningsSummary(facts, paidRows, now);
    const payoutEntries: PartnerPayoutEntry[] = [
      ...paidRows.map((p) => ({ month: p.month, amount: p.amount, status: "paid" as const, paidAt: p.paidAt })),
      ...summary.pendingPayouts.map((p) => ({ month: p.month, amount: p.amount, status: "pending" as const, paidAt: null })),
    ].sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0));
    return {
      available: true,
      state: "approved",
      partner: partnerView,
      payoutDetailsAvailable: payout.available,
      payoutDetails: payoutDetailsView(payout.row),
      customers,
      earningsThisMonth: summary.thisMonth,
      totalEarned: summary.totalEarned,
      totalPaidOut: summary.paidOut,
      nextPayoutDate: nextPayoutDateKey(now),
      payouts: payoutEntries,
    };
  });

export type SavePartnerPayoutOutcome =
  | { ok: true }
  | { ok: false; error: string }
  | { ok: false; unavailable: true };

export const savePartnerPayoutDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { accountName?: string; accountNumber?: string; ifsc?: string; bankName?: string; upiId?: string }) => ({
      accountName: String(d?.accountName ?? "").slice(0, 150),
      accountNumber: String(d?.accountNumber ?? "").slice(0, 40),
      ifsc: String(d?.ifsc ?? "").slice(0, 20),
      bankName: String(d?.bankName ?? "").slice(0, 120),
      upiId: String(d?.upiId ?? "").slice(0, 120),
    }),
  )
  .handler(async ({ context, data }): Promise<SavePartnerPayoutOutcome> => {
    const admin = await loadAdmin();
    const { data: partner, error } = await admin
      .from("partners")
      .select("id, status")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) {
      if (isMissingPartnerTableError(error)) return { ok: false, unavailable: true };
      throw new Error("Could not save payout details. Please try again.");
    }
    if (!partner || partner.status !== "approved") {
      return { ok: false, error: "Payout details can be added after your partner application is approved." };
    }

    const existing = await loadPayoutDetails(admin, partner.id);
    if (!existing.available) return { ok: false, unavailable: true };

    const validation = validatePartnerPayoutDetails(data, {
      hasExistingAccount: Boolean(existing.row?.bank_account_number),
    });
    if (!validation.ok) return { ok: false, error: validation.error };
    const { accountName, accountNumber, ifsc, bankName, upiId } = validation.value;

    const { error: updateError } = await admin
      .from("partners")
      .update({
        bank_account_name: accountName,
        bank_ifsc: ifsc,
        bank_name: bankName,
        upi_id: upiId,
        ...(accountNumber ? { bank_account_number: accountNumber } : {}),
      })
      .eq("id", partner.id)
      .eq("user_id", context.userId);
    if (updateError) {
      if (isMissingPartnerTableError(updateError)) return { ok: false, unavailable: true };
      throw new Error("Could not save payout details. Please try again.");
    }
    return { ok: true };
  });

// ------------------------------------------------------------------
// Admin: applications, partners, referral approvals, payouts
// ------------------------------------------------------------------

export type AdminPartnerCustomer = ReturnType<typeof customerView> & { commissionThisMonth: number };

/** Admin-only payout view: masked by default in the UI, full account on demand. */
export type AdminPartnerPayoutDetails = PartnerPayoutDetailsView & { accountNumberFull: string };

export type AdminPartnerRow = {
  id: string;
  name: string;
  city: string;
  whatsapp: string;
  code: string | null;
  linkedAccount: boolean;
  payoutDetailsAvailable: boolean;
  payoutDetails: AdminPartnerPayoutDetails | null;
  customers: AdminPartnerCustomer[];
  earningsThisMonth: number;
  totalPaidOut: number;
  payouts: { month: string; amount: number; paidAt: string }[];
  currentMonthPaid: boolean;
};

export type AdminPartnersData =
  | { available: false }
  | {
      available: true;
      applications: {
        id: string;
        name: string;
        city: string;
        whatsapp: string;
        reachEstimate: string | null;
        code: string | null;
        createdAt: string;
        linkedAccount: boolean;
      }[];
      partners: AdminPartnerRow[];
      currentMonth: string;
    };

export const adminListPartners = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminPartnersData> => {
    const { admin } = await requireAdmin(context);
    const { data: rows, error } = await admin
      .from("partners")
      .select("id, user_id, name, city, whatsapp, reach_estimate, code, status, created_at")
      .order("created_at", { ascending: false });
    if (error) {
      if (isMissingPartnerTableError(error)) return { available: false };
      throw new Error("Could not load partners. Please try again.");
    }
    const now = new Date();
    const currentMonth = monthKey(now);
    const applications = (rows ?? [])
      .filter((r) => r.status === "pending")
      .map((r) => ({
        id: r.id,
        name: r.name,
        city: r.city,
        whatsapp: r.whatsapp,
        reachEstimate: r.reach_estimate,
        code: r.code,
        createdAt: r.created_at,
        linkedAccount: !!r.user_id,
      }));

    const partners: AdminPartnerRow[] = [];
    for (const p of (rows ?? []).filter((r) => r.status === "approved")) {
      const payout = await loadPayoutDetails(admin, p.id);
      const payoutView = payoutDetailsView(payout.row);
      const { data: referred } = await admin.from("profiles").select("id").eq("partner_id", p.id);
      const facts = await loadCustomerFacts(admin, (referred ?? []).map((r) => r.id));
      const { data: payouts } = await admin
        .from("partner_payouts")
        .select("month, amount, paid_at")
        .eq("partner_id", p.id)
        .order("month", { ascending: false });
      const payoutRows = (payouts ?? []).map((x) => ({ month: x.month, amount: x.amount, paidAt: x.paid_at }));
      partners.push({
        id: p.id,
        name: p.name,
        city: p.city,
        whatsapp: p.whatsapp,
        code: p.code,
        linkedAccount: !!p.user_id,
        payoutDetailsAvailable: payout.available,
        payoutDetails:
          payoutView && payout.row?.bank_account_number
            ? { ...payoutView, accountNumberFull: payout.row.bank_account_number }
            : null,
        customers: facts.map((f) => ({
          ...customerView(f, now),
          commissionThisMonth: monthlyEarnings([f], now),
        })),
        earningsThisMonth: monthlyEarnings(facts, now),
        totalPaidOut: payoutRows.reduce((sum, x) => sum + x.amount, 0),
        payouts: payoutRows,
        currentMonthPaid: payoutRows.some((x) => x.month === currentMonth),
      });
    }
    return { available: true, applications, partners, currentMonth };
  });

export const adminDecidePartnerApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { partnerId?: string; decision?: string }) => ({
    partnerId: uuid(d?.partnerId),
    decision: d?.decision === "approve" ? "approve" : d?.decision === "reject" ? "reject" : "",
  }))
  .handler(async ({ context, data }): Promise<{ ok: true; code: string | null }> => {
    const { email, admin } = await requireAdmin(context);
    if (!data.partnerId || !data.decision) throw new Error("Missing application or decision.");
    const { data: partner, error } = await admin
      .from("partners")
      .select("id, name, status, user_id, code")
      .eq("id", data.partnerId)
      .maybeSingle();
    if (error) {
      if (isMissingPartnerTableError(error)) throw new Error("The partner programme is not set up yet (migration 0017).");
      throw new Error("Could not load the application. Please try again.");
    }
    if (!partner) throw new Error("Application not found.");
    if (partner.status !== "pending") throw new Error("This application was already decided.");

    if (data.decision === "reject") {
      // The code stays on the row: the rejected status stops the
      // link attributing, and keeping the code means it can never
      // be reissued to a different partner.
      const { data: rejectedRows, error: updateError } = await admin
        .from("partners").update({ status: "rejected" }).eq("id", partner.id).eq("status", "pending").select("id");
      if (updateError) throw new Error("Could not reject the application. Please try again.");
      if (!rejectedRows?.length) throw new Error("This application was already decided.");
      await writeAudit(admin, email, { action: "partner.reject", details: { partner_id: partner.id } });
      return { ok: true, code: null };
    }

    // The code was generated at application and the partner may
    // already have shared their link/QR — approval must keep it.
    // Only applications that predate code-on-application need a
    // code minted here.
    const approve = (code: string | null) =>
      admin
        .from("partners")
        .update({
          status: "approved",
          ...(code ? { code } : {}),
          approved_at: new Date().toISOString(),
        })
        .eq("id", partner.id)
        .eq("status", "pending")
        .select("id");
    let code: string | null = partner.code;
    if (code) {
      const { data: approvedRows, error: updateError } = await approve(null);
      if (updateError) throw new Error("Could not approve the application. Please try again.");
      if (!approvedRows?.length) throw new Error("This application was already decided.");
    } else {
      const res = await writeWithUniqueCode(partner.name, async (candidate) => {
        const r = await approve(candidate);
        return { error: r.error };
      });
      if (res.error || !res.code) throw new Error("Could not approve the application. Please try again.");
      code = res.code;
    }
    await writeAudit(admin, email, {
      action: "partner.approve",
      targetUserId: partner.user_id,
      details: { partner_id: partner.id, code },
    });
    return { ok: true, code };
  });

export const adminApproveReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { partnerId?: string; customerUserId?: string }) => ({
    partnerId: uuid(d?.partnerId),
    customerUserId: uuid(d?.customerUserId),
  }))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const { email, admin } = await requireAdmin(context);
    if (!data.partnerId || !data.customerUserId) throw new Error("Missing partner or customer.");
    // The customer must actually be attributed to this partner.
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, partner_id")
      .eq("id", data.customerUserId)
      .maybeSingle();
    if (profileError) {
      if (isMissingPartnerTableError(profileError)) throw new Error("The partner programme is not set up yet (migration 0017).");
      throw new Error("Could not load the customer. Please try again.");
    }
    if (!profile || (profile as { partner_id?: string | null }).partner_id !== data.partnerId) {
      throw new Error("This customer is not attributed to that partner.");
    }
    const { data: partnerRow, error: partnerError } = await admin
      .from("partners").select("status").eq("id", data.partnerId).maybeSingle();
    if (partnerError) throw new Error("Could not load the partner. Please try again.");
    if (!partnerRow || partnerRow.status !== "approved") {
      throw new Error("This partner is not approved yet.");
    }
    const { error } = await admin.from("referral_approvals").insert({
      customer_user_id: data.customerUserId,
      partner_id: data.partnerId,
      approved_by: email,
    });
    if (error && error.code !== "23505") {
      if (isMissingPartnerTableError(error)) throw new Error("The partner programme is not set up yet (migration 0017).");
      throw new Error("Could not approve the referral. Please try again.");
    }
    if (error?.code === "23505") return { ok: true };
    await writeAudit(admin, email, {
      action: "partner.approve_referral",
      targetUserId: data.customerUserId,
      details: { partner_id: data.partnerId },
    });
    return { ok: true };
  });

export const adminMarkPayoutPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { partnerId?: string; month?: string }) => ({
    partnerId: uuid(d?.partnerId),
    month: /^\d{4}-\d{2}-01$/.test(String(d?.month ?? "")) ? String(d.month) : "",
  }))
  .handler(async ({ context, data }): Promise<{ ok: true; amount: number }> => {
    const { email, admin } = await requireAdmin(context);
    if (!data.partnerId || !data.month) throw new Error("Missing partner or month.");
    const monthDate = new Date(`${data.month}T00:00:00Z`);
    const now = new Date();
    const currentMonthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
    if (Number.isNaN(monthDate.getTime()) || monthDate.getTime() >= currentMonthStart) {
      throw new Error("That month is not closed yet — payouts are recorded after month end.");
    }
    const { data: partnerRow, error: partnerError } = await admin
      .from("partners").select("status").eq("id", data.partnerId).maybeSingle();
    if (partnerError) throw new Error("Could not load the partner. Please try again.");
    if (!partnerRow || partnerRow.status !== "approved") throw new Error("This partner is not approved.");

    // Amount is computed server-side from current gate facts — the
    // client never supplies it.
    const { data: referred, error: referredError } = await admin
      .from("profiles")
      .select("id")
      .eq("partner_id", data.partnerId);
    if (referredError) {
      if (isMissingPartnerTableError(referredError)) throw new Error("The partner programme is not set up yet (migration 0017).");
      throw new Error("Could not load the partner's customers. Please try again.");
    }
    const facts = await loadCustomerFacts(admin, (referred ?? []).map((r) => r.id));
    const amount = monthlyEarnings(facts, monthDate);
    if (!(amount > 0)) throw new Error("No commission is due for that month — nothing was recorded.");

    const { error } = await admin.from("partner_payouts").insert({
      partner_id: data.partnerId,
      month: data.month,
      amount,
    });
    if (error) {
      if (error.code === "23505") throw new Error("This month is already recorded as paid for this partner.");
      if (isMissingPartnerTableError(error)) throw new Error("The partner programme is not set up yet (migration 0017).");
      throw new Error("Could not record the payout. Please try again.");
    }
    await writeAudit(admin, email, {
      action: "partner.mark_paid",
      details: { partner_id: data.partnerId, month: data.month, amount },
    });
    return { ok: true, amount };
  });
