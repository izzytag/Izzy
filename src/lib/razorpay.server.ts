/**
 * Server-only Razorpay helpers. This file must never be imported by
 * client-rendered code at the top level: it reads secrets from server
 * environment variables and uses node:crypto. Server-function handlers
 * import it dynamically (await import) so it only ever runs server-side.
 *
 * Secret values are never returned, logged, or thrown in error messages.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export type RazorpaySubscription = {
  id: string;
  status: string;
  notes?: Record<string, unknown> | null;
  plan_id?: string;
  quantity?: number;
  /** Current billing period end, Unix seconds (webhook use only). */
  current_end?: number | null;
};

/** Razorpay signature: HMAC-SHA256(secret, payment_id + "|" + subscription_id). */
export function verifyRazorpaySignature(args: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
  secret: string;
}): boolean {
  const { paymentId, subscriptionId, signature, secret } = args;
  if (!paymentId || !subscriptionId || !signature || !secret) return false;
  if (!/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(`${paymentId}|${subscriptionId}`).digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, "hex");
  } catch {
    return false;
  }
  if (actual.length !== expected.length) return false;
  try {
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function razorpayAuth(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

async function razorpayRequest<T>(
  path: string,
  keyId: string,
  keySecret: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(10_000),
    headers: {
      Authorization: razorpayAuth(keyId, keySecret),
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    // Never include the response body: it could echo request details.
    throw new Error("Razorpay request failed");
  }
  return (await res.json()) as T;
}

export async function createRazorpaySubscription(args: {
  keyId: string;
  keySecret: string;
  planId: string;
  userId: string;
  /**
   * Quantity of the plan in one subscription (default 1 — a single
   * seller's Pro). The franchise combined bill passes the outlet
   * count, so one subscription bills ₹99 x outlets/month.
   */
  quantity?: number;
  /** Extra notes stored on the Razorpay subscription (e.g. franchise_id). */
  notes?: Record<string, string>;
}): Promise<RazorpaySubscription> {
  return razorpayRequest<RazorpaySubscription>("/subscriptions", args.keyId, args.keySecret, {
    method: "POST",
    body: JSON.stringify({
      plan_id: args.planId,
      total_count: 120,
      quantity: Math.min(100, Math.max(1, Math.floor(Number.isFinite(args.quantity) ? (args.quantity as number) : 1))),
      customer_notify: 1,
      notes: { ...(args.notes ?? {}), user_id: args.userId },
    }),
  });
}

export async function getRazorpaySubscription(args: {
  keyId: string;
  keySecret: string;
  subscriptionId: string;
}): Promise<RazorpaySubscription> {
  return razorpayRequest<RazorpaySubscription>(
    `/subscriptions/${encodeURIComponent(args.subscriptionId)}`,
    args.keyId,
    args.keySecret,
    { method: "GET" },
  );
}

export type CancellationDecision = "cancel" | "already_ended" | "unavailable";

/**
 * What a cancel request should do with a subscription in the given
 * Razorpay status (the status is always read from a fresh server-side
 * fetch, never from the client):
 * - "active" / "authenticated": a live subscription — cancel it at
 *   cycle end, so Pro runs until the paid-through date.
 * - "cancelled" / "completed" / "expired": already over — nothing to
 *   cancel, and nothing more will be charged.
 * - anything else ("created", "pending", "halted", "paused", …): not
 *   in a state Izzy cancels from; surface an honest error instead of
 *   guessing.
 */
export function cancellationDecision(status: string): CancellationDecision {
  switch (status) {
    case "active":
    case "authenticated":
      return "cancel";
    case "cancelled":
    case "completed":
    case "expired":
      return "already_ended";
    default:
      return "unavailable";
  }
}

/**
 * Cancel at cycle end (Razorpay `cancel_at_cycle_end: 1`): no further
 * charges, and the subscription stays active until the current period
 * ends — Razorpay then ends it and fires `subscription.cancelled`,
 * which the webhook turns into the local row's cancelled state.
 */
export async function cancelRazorpaySubscription(args: {
  keyId: string;
  keySecret: string;
  subscriptionId: string;
}): Promise<RazorpaySubscription> {
  return razorpayRequest<RazorpaySubscription>(
    `/subscriptions/${encodeURIComponent(args.subscriptionId)}/cancel`,
    args.keyId,
    args.keySecret,
    {
      method: "POST",
      body: JSON.stringify({ cancel_at_cycle_end: 1 }),
    },
  );
}
