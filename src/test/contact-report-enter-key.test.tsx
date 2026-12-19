import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): the Contact form email field and the
// Report-shop form's last field (email) showed a generic return key,
// so people tapped the next field / Send button by hand. Contact
// email now shows Next, report email shows Go, and both message
// boxes capitalise sentences.
describe("contact and report fields show the right phone keyboard action key", () => {
  it.each([
    ["src/routes/contact.tsx", "c-email", 'enterKeyHint="next"'],
    ["src/routes/contact.tsx", "c-msg", 'autoCapitalize="sentences"'],
    ["src/components/ReportShopButton.tsx", "report-details", 'autoCapitalize="sentences"'],
    ["src/components/ReportShopButton.tsx", "report-email", 'enterKeyHint="go"'],
  ])("%s %s carries %s", (file, id, attr) => {
    const src = readFileSync(file, "utf8");
    const at = src.indexOf(`id="${id}"`);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 500)).toContain(attr);
  });
});
