import { describe, expect, it } from "vitest";
import { sanitizePath, sanitizeProps, posthogConfigured, track } from "./posthog";
describe("posthog privacy", () => {
  it("drops PII props", () => {
    expect(sanitizeProps({ email: "a@b.com", password: "x", phone: "1", look: "grid", dishes: 34 })).toEqual({ look: "grid", dishes: 34 });
  });
  it("strips usernames from paths", () => {
    expect(sanitizePath("/being2")).toBe("/public-page");
    expect(sanitizePath("/dashboard/preview")).toBe("/dashboard/preview");
    expect(sanitizePath("/join/secretcode")).toBe("/join");
  });
  it("no-op without key", () => {
    expect(posthogConfigured()).toBe(false);
    expect(() => track("signup")).not.toThrow();
  });
});
