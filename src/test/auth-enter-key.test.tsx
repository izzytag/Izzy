import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): login/signup and password-recovery fields
// showed a generic return key, so owners had to tap the next field by
// hand. The phone keyboard now shows Next on email/new password and
// Go/Done on the last field of each form.
describe("auth fields show the right phone keyboard action key", () => {
  const src = readFileSync("src/routes/auth.tsx", "utf8");
  it.each([
    ["email", "next"],
    ["pw", "go"],
    ["recovery-new-password", "next"],
    ["recovery-confirm-password", "done"],
  ])("%s uses enterKeyHint %s", (id, hint) => {
    const at = src.indexOf(`id="${id}"`);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 400)).toContain(`enterKeyHint="${hint}"`);
  });
});
