import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): Settings new/confirm password fields showed
// a generic return key, unlike password recovery, so owners tapped the
// second field by hand. New password now shows Next, confirm shows Done.
describe("settings password fields show Next and Done keys", () => {
  const src = readFileSync("src/routes/_authenticated/dashboard.settings.tsx", "utf8");
  it.each([
    ["settings-new-password", "next"],
    ["settings-confirm-password", "done"],
  ])("%s uses enterKeyHint %s", (id, hint) => {
    const at = src.indexOf(`id="${id}"`);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 300)).toContain(`enterKeyHint="${hint}"`);
  });
});
