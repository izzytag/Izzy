/**
 * WhatsApp orders on/off switch (seller dashboard toggle).
 *
 * Stored on the profiles row as whatsapp_orders_enabled (boolean,
 * default true) — see supabase/0013_whatsapp_orders_toggle.sql.
 * Code must keep working before that migration is applied: a
 * missing column reads as ON (today's behaviour — every shop
 * takes orders), and the dashboard toggle save reports honestly
 * instead of pretending. Mirrors the 0011 pattern in
 * product-categories.ts.
 */

/** True when the shop accepts WhatsApp orders. Missing/null = ON. */
export function ordersEnabled(
  profile: { whatsapp_orders_enabled?: boolean | null } | null | undefined,
): boolean {
  return profile?.whatsapp_orders_enabled !== false;
}

/**
 * True when a Supabase/PostgREST error says the
 * whatsapp_orders_enabled column does not exist yet (migration
 * 0013 not applied). Used by the dashboard toggle save to fail
 * honestly (revert + toast) instead of a raw database error.
 */
export function isMissingOrdersColumnError(
  error: { message?: string; code?: string } | null | undefined,
): boolean {
  if (!error) return false;
  const message = (error.message ?? "").toLowerCase();
  const mentionsColumn = message.includes("whatsapp_orders_enabled");
  const missing =
    message.includes("could not find") ||
    message.includes("does not exist") ||
    message.includes("schema cache") ||
    error.code === "PGRST204" ||
    error.code === "42703";
  return mentionsColumn && missing;
}

/** Copy of a profiles patch with the orders field removed (fallback save). */
export function withoutOrdersField<T extends Record<string, unknown>>(
  patch: T,
): Omit<T, "whatsapp_orders_enabled"> {
  const { whatsapp_orders_enabled: _orders, ...rest } = patch as Record<string, unknown>;
  return rest as Omit<T, "whatsapp_orders_enabled">;
}
