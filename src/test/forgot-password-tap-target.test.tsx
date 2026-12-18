import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Phone-first (2026-12-18): "Forgot password?" on the login page
// was a bare text button about 20px tall, hard to tap on phone.
// It now has a 44px tall hit area with the same text look.
describe("forgot password tap target", () => {
  it("login forgot-password button is at least 44px tall", () => {
    expect(read("src/routes/auth.tsx")).toMatch(
      /onClick=\{forgotPassword\} className="[^"]*min-h-11[^"]*">Forgot password\?/,
    );
  });
});
