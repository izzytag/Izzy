import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dailyViewCounts, localDayKey } from "./analytics-daily";

// The bug only shows east of UTC: a 00:30 IST visit is stored as
// 19:00 UTC the previous day. Pin the timezone so the regression
// case means the same thing on any machine running the suite.
const originalTz = process.env["TZ"];
beforeAll(() => {
  process.env["TZ"] = "Asia/Kolkata";
});
afterAll(() => {
  if (originalTz === undefined) delete process.env["TZ"];
  else process.env["TZ"] = originalTz;
});

describe("dailyViewCounts", () => {
  it("counts an after-midnight IST visit on that local day, not the UTC day", () => {
    // 00:30 IST on 14 Dec 2026, stored by Supabase as 2026-12-13T19:00Z.
    const views = [{ created_at: "2026-12-13T19:00:00.000Z" }];
    const now = new Date("2026-12-14T14:30:00.000Z"); // 20:00 IST, 14 Dec
    const daily = dailyViewCounts(views, 7, now);
    expect(daily).toHaveLength(7);
    expect(daily[6]).toEqual({ day: "14 Dec", views: 1 });
    expect(daily[5]).toEqual({ day: "13 Dec", views: 0 });
  });

  it("keeps a late-evening IST visit on the same local day", () => {
    // 23:30 IST on 13 Dec = 18:00 UTC on 13 Dec.
    const views = [{ created_at: "2026-12-13T18:00:00.000Z" }];
    const now = new Date("2026-12-14T14:30:00.000Z");
    const daily = dailyViewCounts(views, 7, now);
    expect(daily[5]).toEqual({ day: "13 Dec", views: 1 });
    expect(daily[6]?.views).toBe(0);
  });

  it("ignores unparseable timestamps instead of bucketing them", () => {
    const daily = dailyViewCounts([{ created_at: "not-a-date" }], 7, new Date("2026-12-14T14:30:00.000Z"));
    expect(daily.every((d) => d.views === 0)).toBe(true);
  });
});

describe("localDayKey", () => {
  it("uses the local calendar date", () => {
    expect(localDayKey(new Date("2026-12-13T19:00:00.000Z"))).toBe("2026-12-14");
  });
});
