/**
 * Daily buckets for the Analytics "views per day" chart.
 *
 * A bar is a calendar day on the owner's phone, so both the bar and
 * each view are keyed by local year/month/day. Keying by the UTC date
 * inside the stored timestamp (toISOString / created_at.slice) filed
 * early-morning IST visits under the previous day's bar, while the
 * label beside it was the local date.
 */
export function localDayKey(date: Date): string {
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export type DailyViews = { day: string; views: number };

/** The last `days` local calendar days, oldest first, ending today. */
export function dailyViewCounts(
  views: { created_at: string }[],
  days: number,
  now: Date = new Date(),
): DailyViews[] {
  const counts = new Map<string, number>();
  for (const v of views) {
    const key = localDayKey(new Date(v.created_at));
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length: days }, (_, i) => {
    // Local calendar arithmetic, so month ends and DST changes still
    // produce one bar per calendar day.
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    d.setDate(d.getDate() - (days - 1 - i));
    return {
      day: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      views: counts.get(localDayKey(d)) ?? 0,
    };
  });
}
