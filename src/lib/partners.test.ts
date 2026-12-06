import { describe, expect, it } from "vitest";
import {
  attributionPartnerFromRow,
  buildPartnerLink,
  capturePartner,
  clearPartnerCapture,
  commissionForPaidMonth,
  customerCommissionForMonth,
  decidePartnerAttribution,
  isAttributablePartnerStatus,
  isMissingPartnerTableError,
  isPaidProNow,
  isValidPartnerCode,
  joinLandingAction,
  maskBankAccountNumber,
  monthKey,
  monthLabel,
  monthlyEarnings,
  nextPayoutDateKey,
  normalizeBankAccountNumber,
  normalizeIfsc,
  normalizeUpiId,
  normalizeWhatsapp,
  paidMonthIndexAt,
  paidMonths,
  parsePartnerCode,
  partnerCodeFromName,
  partnerCustomerCounts,
  partnerCustomerStatus,
  partnerDashboardState,
  partnerEarningsSummary,
  earningsByMonth,
  readPartnerCapture,
  referralGate,
  validatePartnerApplication,
  validatePartnerPayoutDetails,
  wholeMonthsBetween,
  type PartnerStorage,
  type PartnerSubscriptionLike,
} from "./partners";

const NOW = new Date("2026-12-06T10:00:00Z");
const NOW_MS = NOW.getTime();

function fakeStorage(): PartnerStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

const activePro = (proSince: string | null, periodEnd: string | null = "2027-01-01T00:00:00Z"): PartnerSubscriptionLike => ({
  plan: "pro",
  status: "active",
  current_period_end: periodEnd,
  pro_since: proSince,
});

describe("partner codes", () => {
  it("accepts slugs and rejects malformed values", () => {
    expect(isValidPartnerCode("ravi-4821")).toBe(true);
    expect(isValidPartnerCode("abc")).toBe(true);
    expect(isValidPartnerCode("ab")).toBe(false);
    expect(isValidPartnerCode("-ravi")).toBe(false);
    expect(isValidPartnerCode("Ravi")).toBe(false);
    expect(isValidPartnerCode("ravi kumar")).toBe(false);
    expect(isValidPartnerCode("")).toBe(false);
  });

  it("parses and normalises raw segments", () => {
    expect(parsePartnerCode("  Ravi-4821 ")).toBe("ravi-4821");
    expect(parsePartnerCode("bad code!")).toBeNull();
    expect(parsePartnerCode(null)).toBeNull();
    expect(parsePartnerCode(undefined)).toBeNull();
  });

  it("builds codes from names with a numeric suffix", () => {
    expect(partnerCodeFromName("Ravi Kumar", 4821)).toBe("ravi-kumar-4821");
    expect(isValidPartnerCode(partnerCodeFromName("A", 7))).toBe(true);
    expect(isValidPartnerCode(partnerCodeFromName("", 7))).toBe(true);
    expect(isValidPartnerCode(partnerCodeFromName("!!!", 7))).toBe(true);
  });

  it("builds the shareable link", () => {
    expect(buildPartnerLink("https://izzytag.shop/", "ravi-4821")).toBe("https://izzytag.shop/join/ravi-4821");
  });
});

describe("capture storage", () => {
  it("stores first touch and keeps it over later codes", () => {
    const s = fakeStorage();
    expect(capturePartner(s, "ravi-4821", NOW_MS)?.code).toBe("ravi-4821");
    expect(capturePartner(s, "other-1111", NOW_MS + 1000)?.code).toBe("ravi-4821");
    expect(readPartnerCapture(s, NOW_MS + 2000)?.code).toBe("ravi-4821");
  });

  it("expires captures older than 30 days and clears them", () => {
    const s = fakeStorage();
    capturePartner(s, "ravi-4821", NOW_MS);
    const later = NOW_MS + 31 * 24 * 60 * 60 * 1000;
    expect(readPartnerCapture(s, later)).toBeNull();
    expect(s.map.size).toBe(0);
  });

  it("rejects future captures and malformed stored values", () => {
    const s = fakeStorage();
    s.setItem("izzy-partner-ref", JSON.stringify({ code: "ravi-4821", capturedAt: NOW_MS + 60_000 }));
    expect(readPartnerCapture(s, NOW_MS)).toBeNull();
    s.setItem("izzy-partner-ref", "not json");
    expect(readPartnerCapture(s, NOW_MS)).toBeNull();
    s.setItem("izzy-partner-ref", JSON.stringify({ code: "bad code", capturedAt: NOW_MS }));
    expect(readPartnerCapture(s, NOW_MS)).toBeNull();
  });

  it("clears on demand and ignores invalid codes", () => {
    const s = fakeStorage();
    expect(capturePartner(s, "bad code", NOW_MS)).toBeNull();
    capturePartner(s, "ravi-4821", NOW_MS);
    clearPartnerCapture(s);
    expect(readPartnerCapture(s, NOW_MS)).toBeNull();
  });
});

describe("attribution decision", () => {
  const capture = { code: "ravi-4821", capturedAt: NOW_MS };
  const partner = { id: "partner-1", userId: "partner-user" };

  it("attributes a fresh capture to an approved partner", () => {
    expect(
      decidePartnerAttribution({ capture, callerId: "cust-1", callerPartnerId: null, partner, now: NOW_MS }),
    ).toEqual({ ok: true, partnerId: "partner-1" });
  });

  it("rejects invalid, expired, already, unknown and self", () => {
    expect(
      decidePartnerAttribution({ capture: null, callerId: "c", callerPartnerId: null, partner, now: NOW_MS }),
    ).toEqual({ ok: false, reason: "invalid" });
    expect(
      decidePartnerAttribution({
        capture: { code: "ravi-4821", capturedAt: NOW_MS - 31 * 24 * 60 * 60 * 1000 },
        callerId: "c",
        callerPartnerId: null,
        partner,
        now: NOW_MS,
      }),
    ).toEqual({ ok: false, reason: "expired" });
    expect(
      decidePartnerAttribution({ capture, callerId: "c", callerPartnerId: "p0", partner, now: NOW_MS }),
    ).toEqual({ ok: false, reason: "already" });
    expect(
      decidePartnerAttribution({ capture, callerId: "c", callerPartnerId: null, partner: null, now: NOW_MS }),
    ).toEqual({ ok: false, reason: "unknown" });
    expect(
      decidePartnerAttribution({ capture, callerId: "partner-user", callerPartnerId: null, partner, now: NOW_MS }),
    ).toEqual({ ok: false, reason: "self" });
  });
});

describe("code-on-application attribution", () => {
  const capture = { code: "ravi-4821", capturedAt: NOW_MS };

  it("attributes pending and approved partners, never rejected ones", () => {
    expect(isAttributablePartnerStatus("pending")).toBe(true);
    expect(isAttributablePartnerStatus("approved")).toBe(true);
    expect(isAttributablePartnerStatus("rejected")).toBe(false);
    expect(isAttributablePartnerStatus("")).toBe(false);
    expect(isAttributablePartnerStatus("anything-else")).toBe(false);
  });

  it("resolves a partners row to an attribution target by status", () => {
    expect(attributionPartnerFromRow({ id: "p1", user_id: "u1", status: "pending" })).toEqual({
      id: "p1",
      userId: "u1",
    });
    expect(attributionPartnerFromRow({ id: "p1", user_id: null, status: "approved" })).toEqual({
      id: "p1",
      userId: null,
    });
    expect(attributionPartnerFromRow({ id: "p1", user_id: "u1", status: "rejected" })).toBeNull();
    expect(attributionPartnerFromRow(null)).toBeNull();
  });

  it("records attribution for a pending partner's link", () => {
    const partner = attributionPartnerFromRow({ id: "partner-1", user_id: "partner-user", status: "pending" });
    expect(
      decidePartnerAttribution({ capture, callerId: "cust-1", callerPartnerId: null, partner, now: NOW_MS }),
    ).toEqual({ ok: true, partnerId: "partner-1" });
  });

  it("treats a rejected partner's link like an unknown code", () => {
    const partner = attributionPartnerFromRow({ id: "partner-1", user_id: "partner-user", status: "rejected" });
    expect(
      decidePartnerAttribution({ capture, callerId: "cust-1", callerPartnerId: null, partner, now: NOW_MS }),
    ).toEqual({ ok: false, reason: "unknown" });
  });

  it("still blocks self-attribution for a pending partner", () => {
    const partner = attributionPartnerFromRow({ id: "partner-1", user_id: "partner-user", status: "pending" });
    expect(
      decidePartnerAttribution({ capture, callerId: "partner-user", callerPartnerId: null, partner, now: NOW_MS }),
    ).toEqual({ ok: false, reason: "self" });
  });
});

describe("partner dashboard state", () => {
  it("maps row status to dashboard state", () => {
    expect(partnerDashboardState("pending")).toBe("pending");
    expect(partnerDashboardState("approved")).toBe("approved");
    expect(partnerDashboardState("rejected")).toBe("rejected");
    expect(partnerDashboardState(null)).toBe("none");
    expect(partnerDashboardState(undefined)).toBe("none");
    expect(partnerDashboardState("unknown-status")).toBe("none");
  });
});

describe("paid months and commission", () => {
  it("counts whole months between instants", () => {
    expect(wholeMonthsBetween(new Date("2026-01-15T00:00:00Z"), new Date("2026-03-14T00:00:00Z"))).toBe(1);
    expect(wholeMonthsBetween(new Date("2026-01-15T00:00:00Z"), new Date("2026-03-15T00:00:00Z"))).toBe(2);
    expect(wholeMonthsBetween(new Date("2026-03-15T00:00:00Z"), new Date("2026-01-15T00:00:00Z"))).toBe(0);
  });

  it("knows when a subscription is paid Pro now", () => {
    expect(isPaidProNow(activePro("2026-11-01T00:00:00Z"), NOW)).toBe(true);
    expect(isPaidProNow(activePro("2026-11-01T00:00:00Z", null), NOW)).toBe(true);
    expect(isPaidProNow(activePro("2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z"), NOW)).toBe(false);
    expect(isPaidProNow({ plan: "free", status: "active", current_period_end: null }, NOW)).toBe(false);
    expect(isPaidProNow({ plan: "pro", status: "cancelled", current_period_end: null }, NOW)).toBe(false);
    expect(isPaidProNow(null, NOW)).toBe(false);
  });

  it("counts paid months from pro_since, current month included", () => {
    expect(paidMonths(activePro("2026-12-01T00:00:00Z"), NOW)).toBe(1);
    expect(paidMonths(activePro("2026-10-06T00:00:00Z"), NOW)).toBe(3);
    expect(paidMonths(activePro(null), NOW)).toBe(0);
    expect(paidMonths(null, NOW)).toBe(0);
  });

  it("indexes paid months by calendar month", () => {
    expect(paidMonthIndexAt("2026-01-20T00:00:00Z", new Date("2026-01-01T00:00:00Z"))).toBe(1);
    expect(paidMonthIndexAt("2026-01-20T00:00:00Z", new Date("2026-03-01T00:00:00Z"))).toBe(3);
    expect(paidMonthIndexAt("2026-01-20T00:00:00Z", new Date("2025-12-01T00:00:00Z"))).toBe(0);
    expect(paidMonthIndexAt(null, NOW)).toBe(0);
  });

  it("steps down from ₹50 to ₹25 after 24 paid months", () => {
    expect(commissionForPaidMonth(0)).toBe(0);
    expect(commissionForPaidMonth(1)).toBe(50);
    expect(commissionForPaidMonth(24)).toBe(50);
    expect(commissionForPaidMonth(25)).toBe(25);
    expect(commissionForPaidMonth(60)).toBe(25);
  });
});

describe("genuine-referral gate and monthly earnings", () => {
  const sub = activePro("2026-11-01T00:00:00Z");

  it("counts only when paid, published and approved", () => {
    expect(referralGate({ sub, liveItemCount: 3, adminApproved: true, now: NOW }).counts).toBe(true);
    expect(referralGate({ sub, liveItemCount: 0, adminApproved: true, now: NOW }).counts).toBe(false);
    expect(referralGate({ sub, liveItemCount: 3, adminApproved: false, now: NOW }).counts).toBe(false);
    expect(referralGate({ sub: null, liveItemCount: 3, adminApproved: true, now: NOW }).counts).toBe(false);
  });

  it("pays ₹50 in early months and ₹25 after month 24", () => {
    const early = { sub: activePro("2026-11-01T00:00:00Z"), liveItemCount: 2, adminApproved: true };
    expect(customerCommissionForMonth({ ...early, month: NOW })).toBe(50);
    const late = { sub: activePro("2024-11-01T00:00:00Z"), liveItemCount: 2, adminApproved: true };
    expect(customerCommissionForMonth({ ...late, month: NOW })).toBe(25);
  });

  it("pays nothing when the customer stopped paying or the gate fails", () => {
    const stopped = {
      sub: { plan: "pro", status: "cancelled", current_period_end: null, pro_since: "2026-11-01T00:00:00Z" } as PartnerSubscriptionLike,
      liveItemCount: 2,
      adminApproved: true,
    };
    expect(customerCommissionForMonth({ ...stopped, month: NOW })).toBe(0);
    const unapproved = { sub, liveItemCount: 2, adminApproved: false };
    expect(customerCommissionForMonth({ ...unapproved, month: NOW })).toBe(0);
  });

  it("sums a partner's month across customers", () => {
    const customers = [
      { sub: activePro("2026-11-01T00:00:00Z"), liveItemCount: 1, adminApproved: true },
      { sub: activePro("2024-11-01T00:00:00Z"), liveItemCount: 1, adminApproved: true },
      { sub: activePro("2026-11-01T00:00:00Z"), liveItemCount: 0, adminApproved: true },
    ];
    expect(monthlyEarnings(customers, NOW)).toBe(75);
    expect(monthlyEarnings([], NOW)).toBe(0);
  });

  it("formats month keys and labels", () => {
    expect(monthKey(NOW)).toBe("2026-12-01");
    expect(monthLabel("2026-12-01")).toBe("December 2026");
    expect(monthLabel("nonsense")).toBe("nonsense");
  });
});

describe("application validation", () => {
  it("normalises Indian WhatsApp numbers", () => {
    expect(normalizeWhatsapp("98765 43210")).toBe("9876543210");
    expect(normalizeWhatsapp("+91 98765 43210")).toBe("9876543210");
    expect(normalizeWhatsapp("919876543210")).toBe("9876543210");
    expect(normalizeWhatsapp("12345")).toBeNull();
    expect(normalizeWhatsapp("5876543210")).toBeNull();
    expect(normalizeWhatsapp("")).toBeNull();
  });

  it("accepts a complete application and trims fields", () => {
    const res = validatePartnerApplication({
      name: "  Ravi Kumar ",
      city: " Mumbai ",
      whatsapp: "+91 98765 43210",
      reachEstimate: " 40 restaurants ",
    });
    expect(res).toEqual({
      ok: true,
      value: { name: "Ravi Kumar", city: "Mumbai", whatsapp: "9876543210", reachEstimate: "40 restaurants" },
    });
  });

  it("rejects missing name, city or bad WhatsApp", () => {
    expect(validatePartnerApplication({ name: "R", city: "Mumbai", whatsapp: "9876543210" }).ok).toBe(false);
    expect(validatePartnerApplication({ name: "Ravi", city: "", whatsapp: "9876543210" }).ok).toBe(false);
    expect(validatePartnerApplication({ name: "Ravi", city: "Mumbai", whatsapp: "123" }).ok).toBe(false);
  });
});

describe("payout details validation", () => {
  it("normalises IFSC, account numbers and UPI ids", () => {
    expect(normalizeIfsc("hdfc0001234")).toBe("HDFC0001234");
    expect(normalizeIfsc(" HDFC 0001234 ")).toBe("HDFC0001234");
    expect(normalizeIfsc("HDFC1001234")).toBeNull();
    expect(normalizeIfsc("HDF0001234")).toBeNull();
    expect(normalizeBankAccountNumber("5010 0234 5678")).toBe("501002345678");
    expect(normalizeBankAccountNumber("12345678")).toBeNull();
    expect(normalizeBankAccountNumber("1234567890123456789")).toBeNull();
    expect(normalizeBankAccountNumber("5010ABCD5678")).toBeNull();
    expect(normalizeUpiId("Ravi.Kumar@OKHDFCBANK")).toBe("ravi.kumar@okhdfcbank");
    expect(normalizeUpiId("not-a-upi")).toBeNull();
    expect(normalizeUpiId("")).toBeNull();
  });

  it("masks account numbers to the last 4 digits", () => {
    expect(maskBankAccountNumber("501002345678")).toBe("•••• 5678");
    expect(maskBankAccountNumber("1234")).toBe("••••");
    expect(maskBankAccountNumber("")).toBe("••••");
  });

  it("accepts complete payout details and trims fields", () => {
    const res = validatePartnerPayoutDetails({
      accountName: "  Ravi Kumar ",
      accountNumber: "5010 0234 5678",
      ifsc: "hdfc0001234",
      bankName: " HDFC Bank ",
      upiId: "Ravi@OKHDFCBANK",
    });
    expect(res).toEqual({
      ok: true,
      value: {
        accountName: "Ravi Kumar",
        accountNumber: "501002345678",
        ifsc: "HDFC0001234",
        bankName: "HDFC Bank",
        upiId: "ravi@okhdfcbank",
      },
    });
  });

  it("keeps the stored account number when the edit form leaves it blank", () => {
    const res = validatePartnerPayoutDetails(
      { accountName: "Ravi Kumar", accountNumber: "", ifsc: "HDFC0001234" },
      { hasExistingAccount: true },
    );
    expect(res.ok && res.value.accountNumber).toBeNull();
    expect(validatePartnerPayoutDetails({ accountName: "Ravi Kumar", accountNumber: "", ifsc: "HDFC0001234" }).ok).toBe(false);
  });

  it("rejects bad IFSC, account number, holder name or UPI id", () => {
    const base = { accountName: "Ravi Kumar", accountNumber: "501002345678", ifsc: "HDFC0001234" };
    expect(validatePartnerPayoutDetails({ ...base, ifsc: "HDFC1001234" }).ok).toBe(false);
    expect(validatePartnerPayoutDetails({ ...base, accountNumber: "123" }).ok).toBe(false);
    expect(validatePartnerPayoutDetails({ ...base, accountName: "R" }).ok).toBe(false);
    expect(validatePartnerPayoutDetails({ ...base, upiId: "nope" }).ok).toBe(false);
  });
});

describe("missing-table detection", () => {
  it("detects pre-migration errors only", () => {
    expect(isMissingPartnerTableError({ code: "42P01", message: "relation does not exist" })).toBe(true);
    expect(isMissingPartnerTableError({ code: "PGRST205", message: "Could not find the table" })).toBe(true);
    expect(isMissingPartnerTableError({ message: "column profiles.partner_id does not exist" })).toBe(true);
    expect(isMissingPartnerTableError({ message: "column partners.bank_ifsc does not exist" })).toBe(true);
    expect(isMissingPartnerTableError({ code: "23505", message: "duplicate key" })).toBe(false);
    expect(isMissingPartnerTableError(null)).toBe(false);
  });
});

describe("join landing decision (invalid invite link message)", () => {
  it("proceeds to signup for a valid partner code", () => {
    expect(joinLandingAction({ parsedCode: "ravi-1234", check: "valid" })).toBe("proceed");
  });

  it("shows the invalid-link message for unknown or rejected codes", () => {
    expect(joinLandingAction({ parsedCode: "ravi-1234", check: "invalid" })).toBe("invalid-message");
  });

  it("shows the invalid-link message for malformed codes without any server check", () => {
    expect(joinLandingAction({ parsedCode: null, check: null })).toBe("invalid-message");
    expect(joinLandingAction({ parsedCode: parsePartnerCode("!!bad code!!"), check: null })).toBe("invalid-message");
  });

  it("never blocks signup when the check is unavailable", () => {
    expect(joinLandingAction({ parsedCode: "ravi-1234", check: "unavailable" })).toBe("proceed");
    expect(joinLandingAction({ parsedCode: "ravi-1234", check: null })).toBe("proceed");
  });

  it("valid codes still capture first-touch exactly as before", () => {
    const storage = fakeStorage();
    const capture = capturePartner(storage, "ravi-1234", NOW_MS);
    expect(capture).toEqual({ code: "ravi-1234", capturedAt: NOW_MS });
    expect(readPartnerCapture(storage, NOW_MS)).toEqual(capture);
  });
});

describe("partner dashboard display logic", () => {
  const earningCustomer = { sub: activePro("2026-10-01T00:00:00Z"), liveItemCount: 2, adminApproved: true };
  const freeCustomer = { sub: null, liveItemCount: 0, adminApproved: false };

  it("next payout date is the next 5th of the month", () => {
    expect(nextPayoutDateKey(new Date("2026-12-06T10:00:00Z"))).toBe("2027-01-05");
    expect(nextPayoutDateKey(new Date("2026-12-03T10:00:00Z"))).toBe("2026-12-05");
    expect(nextPayoutDateKey(new Date("2026-12-05T10:00:00Z"))).toBe("2026-12-05");
    expect(nextPayoutDateKey(new Date("2026-01-31T10:00:00Z"))).toBe("2026-02-05");
  });

  it("maps gate facts to customer status", () => {
    expect(partnerCustomerStatus(referralGate({ sub: activePro("2026-10-01T00:00:00Z"), liveItemCount: 1, adminApproved: true, now: NOW }))).toBe("earning");
    expect(partnerCustomerStatus(referralGate({ sub: activePro("2026-10-01T00:00:00Z"), liveItemCount: 1, adminApproved: false, now: NOW }))).toBe("paying");
    expect(partnerCustomerStatus(referralGate({ sub: activePro("2026-10-01T00:00:00Z"), liveItemCount: 0, adminApproved: true, now: NOW }))).toBe("paying");
    expect(partnerCustomerStatus(referralGate({ sub: null, liveItemCount: 3, adminApproved: false, now: NOW }))).toBe("live");
    expect(partnerCustomerStatus(referralGate({ sub: null, liveItemCount: 0, adminApproved: false, now: NOW }))).toBe("signed-up");
  });

  it("counts signups, live shops, paying and earning", () => {
    const gates = [
      referralGate({ sub: activePro("2026-10-01T00:00:00Z"), liveItemCount: 1, adminApproved: true, now: NOW }),
      referralGate({ sub: activePro("2026-11-01T00:00:00Z"), liveItemCount: 0, adminApproved: false, now: NOW }),
      referralGate({ sub: null, liveItemCount: 2, adminApproved: false, now: NOW }),
      referralGate({ sub: null, liveItemCount: 0, adminApproved: false, now: NOW }),
    ];
    expect(partnerCustomerCounts(gates)).toEqual({ total: 4, liveShops: 2, paying: 2, earning: 1 });
    expect(partnerCustomerCounts([])).toEqual({ total: 0, liveShops: 0, paying: 0, earning: 0 });
  });

  it("earnings by month runs from the earliest pro_since month, newest first", () => {
    const rows = earningsByMonth([earningCustomer, freeCustomer], NOW);
    expect(rows).toEqual([
      { month: "2026-12-01", amount: 50 },
      { month: "2026-11-01", amount: 50 },
      { month: "2026-10-01", amount: 50 },
    ]);
    expect(earningsByMonth([], NOW)).toEqual([]);
    expect(earningsByMonth([freeCustomer], NOW)).toEqual([{ month: "2026-12-01", amount: 0 }]);
  });

  it("earnings summary: this month, total, paid out and pending months", () => {
    const summary = partnerEarningsSummary(
      [earningCustomer, freeCustomer],
      [{ month: "2026-10-01", amount: 50 }],
      NOW,
    );
    expect(summary.thisMonth).toBe(50);
    expect(summary.totalEarned).toBe(150);
    expect(summary.paidOut).toBe(50);
    expect(summary.pendingPayouts).toEqual([
      { month: "2026-12-01", amount: 50 },
      { month: "2026-11-01", amount: 50 },
    ]);
  });

  it("earnings summary is honest zeros with no customers", () => {
    expect(partnerEarningsSummary([], [], NOW)).toEqual({
      thisMonth: 0,
      totalEarned: 0,
      paidOut: 0,
      pendingPayouts: [],
    });
  });
});
