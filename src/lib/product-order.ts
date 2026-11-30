/**
 * Product ordering for the `links` table.
 *
 * Every product row carries a `position` number. The dashboard and
 * the public shop page both list products by position, with
 * created_at breaking ties so the order never jumps between loads.
 * New products must take max(position) + 1: using the row count
 * instead duplicates an existing position after any deletion, and
 * tied positions render in whatever order the database returns —
 * the "jumbled" listing sellers reported.
 */

/** The position a newly added product should take: one past the
 * highest existing position, or 0 when there are no rows yet. */
export function nextPosition(rows: { position: number }[]): number {
  let max = -1;
  for (const r of rows) if (r.position > max) max = r.position;
  return max + 1;
}

/**
 * Self-heal for rows saved before the max+1 rule: when positions
 * contain duplicates or gaps, return the rows whose position must
 * change to renumber the list 0..n-1 in its current order (the
 * caller persists them). An empty result means positions are
 * already clean. Rows must arrive in display order.
 */
export function positionsToHeal<T extends { position: number }>(rows: T[]): T[] {
  const changed: T[] = [];
  rows.forEach((r, i) => {
    if (r.position !== i) changed.push({ ...r, position: i });
  });
  return changed;
}
