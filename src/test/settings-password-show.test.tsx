import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): Settings password fields had no show/hide
// eye, unlike login and password recovery, so a typing mistake on the
// phone keyboard meant retyping both fields blind. Both fields now
// share the same 44px eye toggle as the login page.
describe("settings password fields can be shown while typing", () => {
  const src = readFileSync("src/routes/_authenticated/dashboard.settings.tsx", "utf8");
  it.each(["settings-new-password", "settings-confirm-password"])("%s toggles visibility", (id) => {
    const at = src.indexOf(`id="${id}"`);
    expect(at).toBeGreaterThan(-1);
    const block = src.slice(at, at + 700);
    expect(block).toContain('type={showPassword ? "text" : "password"}');
    expect(block).toContain('aria-label={showPassword ? "Hide password" : "Show password"}');
    expect(block).toContain("h-11 w-11");
  });
  it("hides the password again after a successful update", () => {
    expect(src).toContain("setShowPassword(false);");
  });
});
