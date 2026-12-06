import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isAdminEmail, parseAdminEmails } from "./admin";
import {
  decidePartnerAttribution,
  isMissingPartnerTableError,
  isPaidProNow,
  monthKey,
  monthlyEarnings,
  paidMonths,
  partnerCodeFromName,
  parsePartnerCode,
  referralGate,
  validatePartnerApplication,
  type PartnerCapture,
  type PartnerSubscriptionLike,
} from "./partners";

/**
 * Izzy Partner programme server functions.
 *
 * Security shape (mirrors referral.functions.ts + admin.functions.ts):
 * - Applications are the ONLY public write, and they go through
 *   this server function with validation — never a direct browser
 *   insert. The partners table has no anon/authenticated write
 *   policies (migration 0017); everything writes as service role.
 * - Attribution is server-side only: the browser sends the stored
 *   /join/<code> capture, the server resolves it to an approved
 *   partner and writes profiles.partner_id. The DB guard rejects
 *   any other writer.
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
  sub: PartnerSubscriptionLike;
  liveItemCount: number;
  adminApproved: boolean;
};

/** Load gate facts for a set of referred customers (service role). */
async function loadCustomerFacts(admin: AdminClient, userIds: string[]): Promise<CustomerFacts[]> {
  if (userIds.length === 0) return [];
  const [{ data: profiles }, { data: subs }, { data: liveItems }, { data: approvals }] = await Promise.all([
    admin.from("profiles").select("id, username, display_name").in("id", userIds),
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
    paid: gate.paid,
    published: gate.published,
    approved: gate.approved,
    counts: gate.counts,
    paidMonths: paidMonths(f.sub, month),
  };
}

// ------------------------------------------------------------------
// Public: partner application
// ------------------------------------------------------------------

export type PartnerApplicationOutcome =
  | { ok: true }
  | { ok: false; error: string }
  | { ok: false; unavailable: true };

export const applyAsPartner = createServerFn({ method: "POST" })
  .inputValidator((d: { name?: string; city?: string; whatsapp?: string; reachEstimate?: string }) => ({
    name: String(d?.name ?? "").slice(0, 120),
    city: String(d?.city ?? "").slice(0, 120),
    whatsapp: String(d?.whatsapp ?? "").slice(0, 30),
    reachEstimate: String(d?.reachEstimate ?? "").slice(0, 300),
  }))
  .handler(async ({ data }): Promise<PartnerApplicationOutcome> => {
    const validation = validatePartnerApplication(data);
    if (!validation.ok) return { ok: false, error: validation.error };
    const { name, city, whatsapp, reachEstimate } = validation.value;

    const admin = await loadAdmin();
    // Dedupe: one live application per WhatsApp number. A rejected
    // applicant may apply again.
    const { data: existing, error: existingError } = await admin
      .from("partners")
      .select("id, status")
      .eq("whatsapp", whatsapp)
      .in("status", ["pending", "approved"])
      .maybeSingle();
    if (existingError) {
      if (isMissingPartnerTableError(existingError)) return { ok: false, unavailable: true };
      throw new Error("Could not submit your application. Please try again.");
    }
    if (existing) {
      return {
        ok: false,
        error:
          existing.status === "approved"
            ? "This WhatsApp number is already an approved Izzy Partner."
            : "We already have an application from this WhatsApp number. We will contact you soon.",
      };
    }
    const { error } = await admin.from("partners").insert({
      name,
      city,
      whatsapp,
      reach_estimate: reachEstimate,
      status: "pending",
    });
    if (error) {
      if (isMissingPartnerTableError(error)) return { ok: false, unavailable: true };
      throw new Error("Could not submit your application. Please try again.");
    }
    return { ok: true };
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

    const { data: partner, error: partnerError } = await admin
      .from("partners")
      .select("id, user_id")
      .eq("code", capture.code)
      .eq("status", "approved")
      .maybeSingle();
    if (partnerError) {
      if (isMissingPartnerTableError(partnerError)) return { attributed: false, reason: "unavailable" };
      throw new Error("Could not record the partner link. Please try again.");
    }

    const decision = decidePartnerAttribution({
      capture,
      callerId: context.userId,
      callerPartnerId: (caller as { partner_id?: string | null }).partner_id ?? null,
      partner: partner ? { id: partner.id, userId: partner.user_id } : null,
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
// Partner dashboard (signed-in approved partner)
// ------------------------------------------------------------------

export type PartnerDashboardData =
  | { available: false }
  | { available: true; isPartner: false }
  | {
      available: true;
      isPartner: true;
      partner: { name: string; code: string | null; status: string };
      customers: ReturnType<typeof customerView>[];
      earningsThisMonth: number;
      totalPaidOut: number;
      payouts: { month: string; amount: number; paidAt: string }[];
    };

export const partnerDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PartnerDashboardData> => {
    const admin = await loadAdmin();
    const { data: partner, error } = await admin
      .from("partners")
      .select("id, name, code, status")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) {
      if (isMissingPartnerTableError(error)) return { available: false };
      throw new Error("Could not load your partner page. Please try again.");
    }
    if (!partner) return { available: true, isPartner: false };

    const now = new Date();
    const { data: referred } = await admin.from("profiles").select("id").eq("partner_id", partner.id);
    const facts = await loadCustomerFacts(admin, (referred ?? []).map((r) => r.id));
    const { data: payouts } = await admin
      .from("partner_payouts")
      .select("month, amount, paid_at")
      .eq("partner_id", partner.id)
      .order("month", { ascending: false });
    const payoutRows = (payouts ?? []).map((p) => ({ month: p.month, amount: p.amount, paidAt: p.paid_at }));
    return {
      available: true,
      isPartner: true,
      partner: { name: partner.name, code: partner.code, status: partner.status },
      customers: facts.map((f) => customerView(f, now)),
      earningsThisMonth: monthlyEarnings(facts, now),
      totalPaidOut: payoutRows.reduce((sum, p) => sum + p.amount, 0),
      payouts: payoutRows,
    };
  });

// ------------------------------------------------------------------
// Admin: applications, partners, referral approvals, payouts
// ------------------------------------------------------------------

export type AdminPartnerCustomer = ReturnType<typeof customerView> & { commissionThisMonth: number };

export type AdminPartnerRow = {
  id: string;
  name: string;
  city: string;
  whatsapp: string;
  code: string | null;
  linkedAccount: boolean;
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
      applications: { id: string; name: string; city: string; whatsapp: string; reachEstimate: string | null; createdAt: string }[];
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
        createdAt: r.created_at,
      }));

    const partners: AdminPartnerRow[] = [];
    for (const p of (rows ?? []).filter((r) => r.status === "approved")) {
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

async function resolveUserIdByEmail(admin: AdminClient, email: string): Promise<string | null> {
  const target = email.trim().toLowerCase();
  if (!target) return null;
  for (let page = 1; page <= 5; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) return null;
    const found = data.users.find((u) => (u.email ?? "").toLowerCase() === target);
    if (found) return found.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

export const adminDecidePartnerApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { partnerId?: string; decision?: string; linkEmail?: string }) => ({
    partnerId: uuid(d?.partnerId),
    decision: d?.decision === "approve" ? "approve" : d?.decision === "reject" ? "reject" : "",
    linkEmail: String(d?.linkEmail ?? "").trim().slice(0, 200),
  }))
  .handler(async ({ context, data }): Promise<{ ok: true; code: string | null }> => {
    const { email, admin } = await requireAdmin(context);
    if (!data.partnerId || !data.decision) throw new Error("Missing application or decision.");
    const { data: partner, error } = await admin
      .from("partners")
      .select("id, name, status")
      .eq("id", data.partnerId)
      .maybeSingle();
    if (error) {
      if (isMissingPartnerTableError(error)) throw new Error("The partner programme is not set up yet (migration 0017).");
      throw new Error("Could not load the application. Please try again.");
    }
    if (!partner) throw new Error("Application not found.");
    if (partner.status !== "pending") throw new Error("This application was already decided.");

    if (data.decision === "reject") {
      const { error: updateError } = await admin.from("partners").update({ status: "rejected" }).eq("id", partner.id);
      if (updateError) throw new Error("Could not reject the application. Please try again.");
      await writeAudit(admin, email, { action: "partner.reject", details: { partner_id: partner.id } });
      return { ok: true, code: null };
    }

    const linkedUserId = data.linkEmail ? await resolveUserIdByEmail(admin, data.linkEmail) : null;
    if (data.linkEmail && !linkedUserId) {
      throw new Error("No Izzy account found with that email. Leave the email blank to approve without linking.");
    }

    // Generate a unique code, retrying on a uniqueness clash.
    let code: string | null = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = partnerCodeFromName(partner.name, 1000 + Math.floor(Math.random() * 9000));
      const { error: updateError } = await admin
        .from("partners")
        .update({
          status: "approved",
          code: candidate,
          approved_at: new Date().toISOString(),
          ...(linkedUserId ? { user_id: linkedUserId } : {}),
        })
        .eq("id", partner.id)
        .eq("status", "pending");
      if (!updateError) {
        code = candidate;
        break;
      }
      if (updateError.code !== "23505") throw new Error("Could not approve the application. Please try again.");
    }
    if (!code) throw new Error("Could not generate a unique partner code. Please try again.");
    await writeAudit(admin, email, {
      action: "partner.approve",
      targetUserId: linkedUserId,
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
    const { error } = await admin.from("referral_approvals").insert({
      customer_user_id: data.customerUserId,
      partner_id: data.partnerId,
      approved_by: email,
    });
    if (error && error.code !== "23505") {
      if (isMissingPartnerTableError(error)) throw new Error("The partner programme is not set up yet (migration 0017).");
      throw new Error("Could not approve the referral. Please try again.");
    }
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
    if (Number.isNaN(monthDate.getTime()) || monthDate > new Date()) throw new Error("That month is not payable yet.");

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
