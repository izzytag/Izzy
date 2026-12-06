/**
 * Izzy Partner programme — pure logic (no browser or Supabase access
 * except through the injected storage argument, so everything here
 * is unit testable). Mirrors the shape of src/lib/referral.ts.
 *
 * The model (locked 2026-12-06):
 * - A partner onboards shops/restaurants through a personal link:
 *   izzytag.shop/join/<code>. The code is generated as soon as the
 *   partner applies (2026-12-06), so they can start sharing while
 *   the application is still under review. Landing there stores a
 *   first-touch capture in localStorage; on the new account's
 *   onboarding the capture is sent to a server function that
 *   resolves the code to a pending or approved partner and sets
 *   profiles.partner_id — server-side only (migration 0017's guard
 *   rejects any other writer). A rejected partner's code stops
 *   attributing. Attribution alone earns nothing: commission still
 *   needs the genuine-referral gate below, and payouts only ever
 *   happen for approved partners.
 * - Commission: ₹50/month per referred customer for that customer's
 *   first 24 PAID months, then ₹25/month. A month counts only when
 *   the customer actually paid Pro for it; when the customer stops
 *   paying, commission stops.
 * - Genuine-referral gate: commission counts only after ALL of
 *   (a) the customer paid their first month (active Pro),
 *   (b) their shop/menu is published with ≥1 live product, and
 *   (c) an admin approved the referral in /admin.
 * - Payouts are manual: the platform owner pays by UPI and records
 *   the payout in /admin. Nothing here moves money.
 *
 * Paid-month counting — honest limitation: the subscriptions table
 * historically stored no start date and no per-month payment
 * history (only plan/status/current_period_end/updated_at).
 * Migration 0017 adds subscriptions.pro_since (first Pro
 * activation; backfilled from updated_at for then-active rows).
 * Paid months are therefore computed as whole calendar months from
 * pro_since while the subscription is active Pro. Gaps (cancel +
 * resubscribe) cannot be reconstructed from stored data, so
 * counting is a launch-forward approximation, not a payment audit.
 */

/** Commission per referred paying customer, first 24 paid months. */
export const PARTNER_COMMISSION_EARLY_INR = 50;
/** Commission per referred paying customer after 24 paid months. */
export const PARTNER_COMMISSION_LATE_INR = 25;
/** Paid months at the early rate before the step-down. */
export const PARTNER_EARLY_MONTHS = 24;

/** Attribution window: capture to onboarding claim, in days. */
export const PARTNER_CAPTURE_WINDOW_DAYS = 30;
export const PARTNER_CAPTURE_WINDOW_MS = PARTNER_CAPTURE_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/** localStorage key for the first-touch partner capture. */
export const PARTNER_STORAGE_KEY = "izzy-partner-ref";

export type PartnerCapture = { code: string; capturedAt: number };

/** Minimal storage surface — localStorage in the app, a fake in tests. */
export type PartnerStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

/**
 * A partner code is a URL slug: 3–40 lowercase letters, numbers or
 * hyphens, starting and ending with a letter or number. The server
 * resolves it to a pending or approved partner afterwards; this
 * check only rejects malformed values before anything is stored.
 */
export function isValidPartnerCode(value: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(value);
}

/** Normalise a raw /join/<code> segment; null when unusable. */
export function parsePartnerCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.trim().toLowerCase();
  return isValidPartnerCode(code) ? code : null;
}

/**
 * Build a partner code from a display name: lowercase slug plus a
 * numeric suffix supplied by the caller (the server retries with a
 * fresh suffix on a uniqueness clash). Deterministic given inputs.
 */
export function partnerCodeFromName(name: string, suffix: number): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
  const stem = base.length >= 3 ? base : `partner-${base || "izzy"}`;
  const code = `${stem}-${Math.abs(Math.floor(suffix)) % 10000}`.slice(0, 40).replace(/-+$/g, "");
  return isValidPartnerCode(code) ? code : `partner-${Math.abs(Math.floor(suffix)) % 10000}`;
}

/** The shareable partner link. */
export function buildPartnerLink(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/join/${code}`;
}

/** True when the capture is within the window and not from the future. */
export function isPartnerCaptureFresh(capture: PartnerCapture, now: number): boolean {
  if (!capture.code || !Number.isFinite(capture.capturedAt)) return false;
  return capture.capturedAt <= now && now - capture.capturedAt <= PARTNER_CAPTURE_WINDOW_MS;
}

function parseCapture(raw: string | null): PartnerCapture | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PartnerCapture>;
    if (typeof parsed.code !== "string" || typeof parsed.capturedAt !== "number") return null;
    const code = parsePartnerCode(parsed.code);
    if (!code) return null;
    return { code, capturedAt: parsed.capturedAt };
  } catch {
    return null;
  }
}

/** Read the stored capture, only while fresh; stale values are cleared. */
export function readPartnerCapture(storage: PartnerStorage, now: number): PartnerCapture | null {
  let raw: string | null = null;
  try {
    raw = storage.getItem(PARTNER_STORAGE_KEY);
  } catch {
    return null;
  }
  const capture = parseCapture(raw);
  if (!capture) return null;
  if (!isPartnerCaptureFresh(capture, now)) {
    clearPartnerCapture(storage);
    return null;
  }
  return capture;
}

export function clearPartnerCapture(storage: PartnerStorage): void {
  try {
    storage.removeItem(PARTNER_STORAGE_KEY);
  } catch {
    // Storage unavailable (private mode) — nothing to clear.
  }
}

/**
 * First-touch capture: a fresh stored capture wins unchanged;
 * otherwise the new code is stored. Returns the effective capture.
 */
export function capturePartner(
  storage: PartnerStorage,
  code: string | null,
  now: number,
): PartnerCapture | null {
  const existing = readPartnerCapture(storage, now);
  if (existing) return existing;
  const parsed = parsePartnerCode(code);
  if (!parsed) return null;
  const capture: PartnerCapture = { code: parsed, capturedAt: now };
  try {
    storage.setItem(PARTNER_STORAGE_KEY, JSON.stringify(capture));
  } catch {
    return capture; // Stored nowhere, but the caller may still use it.
  }
  return capture;
}

/**
 * Partner statuses whose /join/<code> link records attribution.
 * Codes are generated at application, so a pending partner's link
 * already attributes — no onboarding is lost while the application
 * is reviewed. A rejected partner's link attributes nothing.
 */
export function isAttributablePartnerStatus(status: string): boolean {
  return status === "pending" || status === "approved";
}

/**
 * Resolve a partners row (looked up by code) to the attribution
 * target, or null when the row does not exist or its status does
 * not attribute (rejected). The server function performs the
 * lookup and passes the result to decidePartnerAttribution.
 */
export function attributionPartnerFromRow(
  row: { id: string; user_id: string | null; status: string } | null,
): { id: string; userId: string | null } | null {
  if (!row || !isAttributablePartnerStatus(row.status)) return null;
  return { id: row.id, userId: row.user_id };
}

export type PartnerAttributionDecision =
  | { ok: true; partnerId: string }
  | { ok: false; reason: "invalid" | "expired" | "self" | "already" | "unknown" };

/**
 * Pure attribution decision. The server function performs the
 * database lookups (caller profile, code resolution) and then calls
 * this — every abuse rule is decided here and unit tested.
 * - invalid: no usable capture.
 * - expired: capture older than the 30-day window.
 * - already: the account already has a partner recorded.
 * - unknown: the code does not resolve to a pending or approved
 *   partner (unknown or rejected code).
 * - self: the partner's own account is the caller.
 */
export function decidePartnerAttribution(input: {
  capture: PartnerCapture | null;
  callerId: string;
  callerPartnerId: string | null;
  partner: { id: string; userId: string | null } | null;
  now: number;
}): PartnerAttributionDecision {
  const { capture, callerId, callerPartnerId, partner, now } = input;
  if (!capture || !capture.code || !Number.isFinite(capture.capturedAt)) {
    return { ok: false, reason: "invalid" };
  }
  if (!isPartnerCaptureFresh(capture, now)) return { ok: false, reason: "expired" };
  if (callerPartnerId) return { ok: false, reason: "already" };
  if (!partner) return { ok: false, reason: "unknown" };
  if (partner.userId && partner.userId === callerId) return { ok: false, reason: "self" };
  return { ok: true, partnerId: partner.id };
}

/** The subscriptions fields partner commission reads. */
export type PartnerSubscriptionLike = {
  plan: string;
  status: string;
  current_period_end: string | null;
  /** First Pro activation (migration 0017). Null pre-migration. */
  pro_since?: string | null;
} | null;

/**
 * True when the subscription is Pro and paid up right now — the
 * "customer paid" leg of the gate and the per-month commission
 * test. Same semantics as planDisplayState's "active".
 */
export function isPaidProNow(sub: PartnerSubscriptionLike, now: Date = new Date()): boolean {
  if (!sub || sub.plan !== "pro" || sub.status !== "active") return false;
  if (sub.current_period_end && new Date(sub.current_period_end) <= now) return false;
  return true;
}

/**
 * Whole calendar months between two instants (UTC), never negative.
 * 2026-01-15 → 2026-03-14 is 1; → 2026-03-15 is 2.
 */
export function wholeMonthsBetween(from: Date, to: Date): number {
  if (to <= from) return 0;
  let months =
    (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  if (to.getUTCDate() < from.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

/**
 * Paid months for a customer as of `now`: whole months since
 * pro_since while the subscription is active Pro; 0 when not
 * paying or when no anchor exists yet. The current (partial) month
 * counts as paid month 1 — commission is monthly, and the customer
 * has paid for the running month.
 */
export function paidMonths(sub: PartnerSubscriptionLike, now: Date = new Date()): number {
  if (!isPaidProNow(sub, now)) return 0;
  if (!sub?.pro_since) return 0;
  const since = new Date(sub.pro_since);
  if (Number.isNaN(since.getTime())) return 0;
  return wholeMonthsBetween(since, now) + 1;
}

/**
 * Which paid month a given calendar month is for this customer
 * (1-based), or 0 when the month predates pro_since. `monthStart`
 * is any instant inside the target month (UTC).
 */
export function paidMonthIndexAt(proSince: string | null | undefined, monthStart: Date): number {
  if (!proSince) return 0;
  const since = new Date(proSince);
  if (Number.isNaN(since.getTime())) return 0;
  const monthAnchor = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth(), 1));
  const sinceAnchor = new Date(Date.UTC(since.getUTCFullYear(), since.getUTCMonth(), 1));
  const diff = wholeMonthsBetween(sinceAnchor, monthAnchor);
  return monthAnchor < sinceAnchor ? 0 : diff + 1;
}

/** Commission for one customer in their Nth paid month (₹). */
export function commissionForPaidMonth(paidMonth: number): number {
  if (paidMonth <= 0) return 0;
  return paidMonth <= PARTNER_EARLY_MONTHS ? PARTNER_COMMISSION_EARLY_INR : PARTNER_COMMISSION_LATE_INR;
}

export type ReferralGate = {
  /** (a) Customer paid — active Pro right now. */
  paid: boolean;
  /** (b) Shop/menu published with ≥1 live product. */
  published: boolean;
  /** (c) Admin approved the referral. */
  approved: boolean;
  /** All three legs true — commission counts. */
  counts: boolean;
};

export function referralGate(input: {
  sub: PartnerSubscriptionLike;
  liveItemCount: number;
  adminApproved: boolean;
  now?: Date;
}): ReferralGate {
  const paid = isPaidProNow(input.sub, input.now ?? new Date());
  const published = input.liveItemCount >= 1;
  const approved = input.adminApproved;
  return { paid, published, approved, counts: paid && published && approved };
}

/**
 * One customer's commission for one calendar month (₹): 0 unless
 * the gate counts AND the customer is paying in that month. The
 * month test uses pro_since + current active status (see the
 * limitation note at the top of this file).
 */
export function customerCommissionForMonth(input: {
  sub: PartnerSubscriptionLike;
  liveItemCount: number;
  adminApproved: boolean;
  month: Date;
}): number {
  const gate = referralGate({ sub: input.sub, liveItemCount: input.liveItemCount, adminApproved: input.adminApproved, now: input.month });
  if (!gate.counts) return 0;
  return commissionForPaidMonth(paidMonthIndexAt(input.sub?.pro_since, input.month));
}

/** A partner's total commission for one calendar month (₹). */
export function monthlyEarnings(
  customers: readonly { sub: PartnerSubscriptionLike; liveItemCount: number; adminApproved: boolean }[],
  month: Date,
): number {
  return customers.reduce(
    (sum, c) => sum + customerCommissionForMonth({ ...c, month }),
    0,
  );
}

/** First day (UTC) of the month containing `d`, as YYYY-MM-DD. */
export function monthKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

/** "December 2026" label for a YYYY-MM-DD month key. */
export function monthLabel(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return key;
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

// ------------------------------------------------------------------
// Partner dashboard display logic (2026-12-06 full dashboard)
// ------------------------------------------------------------------

/** Day of the month payouts are made (programme terms). */
export const PARTNER_PAYOUT_DAY = 5;

/**
 * The next payout date as YYYY-MM-DD: the 5th of this month when
 * today is on or before the 5th, otherwise the 5th of next month.
 * Payouts for a month are made on the 5th of the following month.
 */
export function nextPayoutDateKey(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const target = now.getUTCDate() <= PARTNER_PAYOUT_DAY ? new Date(Date.UTC(y, m, PARTNER_PAYOUT_DAY)) : new Date(Date.UTC(y, m + 1, PARTNER_PAYOUT_DAY));
  return target.toISOString().slice(0, 10);
}

/**
 * Where one referred customer stands, for the partner dashboard:
 * - earning: passes the full gate — commission counts this month.
 * - paying: paying Pro, but not yet earning (no live product yet,
 *   or referral not yet approved by Izzy).
 * - live: shop/menu published with a live product, not paying yet.
 * - signed-up: account exists, nothing live or paid yet.
 */
export type PartnerCustomerStatus = "earning" | "paying" | "live" | "signed-up";

export function partnerCustomerStatus(gate: ReferralGate): PartnerCustomerStatus {
  if (gate.counts) return "earning";
  if (gate.paid) return "paying";
  if (gate.published) return "live";
  return "signed-up";
}

/** Summary counts for the dashboard's "My customers" header. */
export function partnerCustomerCounts(gates: readonly ReferralGate[]): {
  total: number;
  liveShops: number;
  paying: number;
  earning: number;
} {
  return {
    total: gates.length,
    liveShops: gates.filter((g) => g.published).length,
    paying: gates.filter((g) => g.paid).length,
    earning: gates.filter((g) => g.counts).length,
  };
}

type EarningsCustomer = { sub: PartnerSubscriptionLike; liveItemCount: number; adminApproved: boolean };

/**
 * Commission per calendar month from the earliest customer's
 * pro_since month up to the current month (newest first). Months
 * with ₹0 are included so callers can show an honest history;
 * capped at 36 months back. Same launch-forward approximation as
 * monthlyEarnings (current gate facts applied to each month).
 */
export function earningsByMonth(
  customers: readonly EarningsCustomer[],
  now: Date = new Date(),
): { month: string; amount: number }[] {
  if (customers.length === 0) return [];
  let earliest: Date | null = null;
  for (const c of customers) {
    if (!c.sub?.pro_since) continue;
    const since = new Date(c.sub.pro_since);
    if (Number.isNaN(since.getTime())) continue;
    const anchor = new Date(Date.UTC(since.getUTCFullYear(), since.getUTCMonth(), 1));
    if (!earliest || anchor < earliest) earliest = anchor;
  }
  const currentAnchor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  if (!earliest || earliest > currentAnchor) earliest = currentAnchor;
  const monthsBack = Math.min(35, wholeMonthsBetween(earliest, currentAnchor));
  const start = new Date(Date.UTC(currentAnchor.getUTCFullYear(), currentAnchor.getUTCMonth() - monthsBack, 1));
  const rows: { month: string; amount: number }[] = [];
  for (let i = 0; i <= monthsBack; i += 1) {
    const monthDate = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    rows.push({ month: monthKey(monthDate), amount: monthlyEarnings(customers, monthDate) });
  }
  return rows.reverse();
}

/**
 * The dashboard's earnings summary: this month, total earned so
 * far (all months, launch-forward), paid out so far (recorded
 * payouts), and the months still awaiting payout (earned, not yet
 * recorded as paid — including the current accruing month).
 */
export function partnerEarningsSummary(
  customers: readonly EarningsCustomer[],
  payouts: readonly { month: string; amount: number }[],
  now: Date = new Date(),
): {
  thisMonth: number;
  totalEarned: number;
  paidOut: number;
  pendingPayouts: { month: string; amount: number }[];
} {
  const byMonth = earningsByMonth(customers, now);
  const paidMonthsSet = new Set(payouts.map((p) => p.month));
  return {
    thisMonth: monthlyEarnings(customers, now),
    totalEarned: byMonth.reduce((sum, r) => sum + r.amount, 0),
    paidOut: payouts.reduce((sum, p) => sum + p.amount, 0),
    pendingPayouts: byMonth.filter((r) => r.amount > 0 && !paidMonthsSet.has(r.month)),
  };
}

/**
 * Partner application validation (shared by the form and the server
 * function). WhatsApp: Indian mobile — optional +91/91 prefix, then
 * 10 digits starting 6–9. Reach estimate is free text, capped.
 */
export type PartnerApplicationInput = {
  name: string;
  city: string;
  whatsapp: string;
  reachEstimate?: string;
};

export type PartnerApplicationValidation =
  | { ok: true; value: { name: string; city: string; whatsapp: string; reachEstimate: string | null } }
  | { ok: false; error: string };

export function normalizeWhatsapp(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const local = digits.startsWith("91") && digits.length === 12 ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(local) ? local : null;
}

export function validatePartnerApplication(input: PartnerApplicationInput): PartnerApplicationValidation {
  const name = (input.name ?? "").trim().slice(0, 80);
  const city = (input.city ?? "").trim().slice(0, 80);
  const whatsapp = normalizeWhatsapp(input.whatsapp ?? "");
  const reachEstimate = (input.reachEstimate ?? "").trim().slice(0, 200) || null;
  if (name.length < 2) return { ok: false, error: "Please enter your full name." };
  if (city.length < 2) return { ok: false, error: "Please enter your city." };
  if (!whatsapp) return { ok: false, error: "Please enter a valid 10-digit WhatsApp number." };
  return { ok: true, value: { name, city, whatsapp, reachEstimate } };
}

/**
 * Partner payout details (migration 0018): bank account + optional
 * UPI id, added by the partner from their dashboard after approval.
 * Earnings accrue without them; a payout simply cannot be sent
 * until they are filled. Validation is shared by the form and the
 * server function.
 */
export type PartnerPayoutDetailsInput = {
  accountName: string;
  accountNumber: string;
  ifsc: string;
  bankName?: string;
  upiId?: string;
};

export type PartnerPayoutDetailsValidation =
  | {
      ok: true;
      value: {
        accountName: string;
        /** Null means "keep the stored account number" (edit form). */
        accountNumber: string | null;
        ifsc: string;
        bankName: string | null;
        upiId: string | null;
      };
    }
  | { ok: false; error: string };

/** Indian IFSC: 4 bank letters, 0, then 6 branch characters. */
export function normalizeIfsc(raw: string): string | null {
  const value = (raw ?? "").trim().toUpperCase().replace(/\s+/g, "");
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value) ? value : null;
}

/** Bank account number: 9–18 digits, spaces/hyphens ignored. */
export function normalizeBankAccountNumber(raw: string): string | null {
  const value = (raw ?? "").replace(/[\s-]/g, "");
  return /^\d{9,18}$/.test(value) ? value : null;
}

/** UPI id: local part @ provider handle. Optional field. */
export function normalizeUpiId(raw: string): string | null {
  const value = (raw ?? "").trim().toLowerCase();
  return /^[a-z0-9._-]{2,}@[a-z]{2,}$/.test(value) ? value : null;
}

/** Display form of an account number: only the last 4 digits. */
export function maskBankAccountNumber(accountNumber: string): string {
  const digits = (accountNumber ?? "").replace(/\D/g, "");
  if (digits.length <= 4) return "••••";
  return `•••• ${digits.slice(-4)}`;
}

export function validatePartnerPayoutDetails(
  input: PartnerPayoutDetailsInput,
  options?: { hasExistingAccount?: boolean },
): PartnerPayoutDetailsValidation {
  const accountName = (input.accountName ?? "").trim().slice(0, 100);
  const bankName = (input.bankName ?? "").trim().slice(0, 80) || null;
  const rawUpi = (input.upiId ?? "").trim();
  const upiId = rawUpi ? normalizeUpiId(rawUpi) : null;
  if (accountName.length < 2) return { ok: false, error: "Please enter the account holder name." };

  const rawAccount = (input.accountNumber ?? "").trim();
  let accountNumber: string | null = null;
  if (rawAccount) {
    accountNumber = normalizeBankAccountNumber(rawAccount);
    if (!accountNumber) return { ok: false, error: "Please enter a valid bank account number (9–18 digits)." };
  } else if (!options?.hasExistingAccount) {
    return { ok: false, error: "Please enter your bank account number." };
  }

  const ifsc = normalizeIfsc(input.ifsc ?? "");
  if (!ifsc) return { ok: false, error: "Please enter a valid IFSC code (for example HDFC0001234)." };
  if (rawUpi && !upiId) return { ok: false, error: "Please enter a valid UPI id (for example name@okhdfcbank), or leave it blank." };

  return { ok: true, value: { accountName, accountNumber, ifsc, bankName, upiId } };
}

/**
 * Which partner-dashboard state an account is in, from its
 * partners row status. No row (or an unrecognised status) means
 * the account has not applied. Pending partners already have a
 * live link/QR; only earnings and payout details wait for
 * approval.
 */
export type PartnerDashboardState = "none" | "pending" | "approved" | "rejected";

export function partnerDashboardState(status: string | null | undefined): PartnerDashboardState {
  if (status === "pending") return "pending";
  if (status === "approved") return "approved";
  if (status === "rejected") return "rejected";
  return "none";
}

/**
 * /join/<code> landing decision (2026-12-06 polish fix). The join
 * page asks the server whether the code resolves to a pending or
 * approved partner before routing to signup:
 * - malformed code, or server says invalid (unknown/rejected):
 *   show "This invite link is not valid…" with a continue button
 *   — and do NOT store a capture, so a bad link cannot poison the
 *   30-day first-touch slot ahead of a later valid link.
 * - server says valid: store the first-touch capture and route
 *   to signup, exactly as before.
 * - server unavailable (check failed / tables missing): proceed
 *   as before — a broken check must never block a signup.
 */
export type JoinCodeCheck = "valid" | "invalid" | "unavailable";

export function joinLandingAction(input: {
  parsedCode: string | null;
  check: JoinCodeCheck | null;
}): "proceed" | "invalid-message" {
  if (!input.parsedCode) return "invalid-message";
  if (input.check === "invalid") return "invalid-message";
  return "proceed";
}

/**
 * True when a Supabase error means the partner tables/columns do
 * not exist yet (migration 0017 not applied). Callers degrade
 * gracefully: the programme reports as not yet open instead of
 * failing the page.
 */
export function isMissingPartnerTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "42703" || error.code === "PGRST205" || error.code === "PGRST204") return true;
  const message = error.message ?? "";
  return /(partners|referral_approvals|partner_payouts|partner_id|pro_since|bank_account_name|bank_account_number|bank_ifsc|bank_name)/.test(message) && /does not exist|not find|schema cache/i.test(message);
}
