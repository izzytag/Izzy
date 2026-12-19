import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): franchise brand and add-outlet fields
// showed a generic return key, so owners tapped each next field by
// hand. Fields now show Next, with Done on the last editable field
// of each form.
describe("franchise fields show Next and Done keys", () => {
  const src = readFileSync(
    "src/routes/_authenticated/dashboard.franchise.tsx",
    "utf8",
  );
  const hintAfter = (id: string) => {
    const at = src.indexOf(`id="${id}"`);
    expect(at).toBeGreaterThan(-1);
    return src.slice(at, at + 200);
  };
  it("brand name shows Next, city shows Done", () => {
    expect(hintAfter("franchise-name")).toContain('enterKeyHint="next"');
    expect(hintAfter("franchise-city")).toContain('enterKeyHint="done"');
  });
  it("outlet name and page name show Next in both modes", () => {
    expect(src.match(/id="outlet-name"\s+enterKeyHint="next"/g)).toHaveLength(2);
    expect(
      src.match(/id="outlet-username"\s+enterKeyHint="next"/g),
    ).toHaveLength(2);
  });
  it("area shows Next, landmark shows Done", () => {
    expect(hintAfter("outlet-area")).toContain('enterKeyHint="next"');
    expect(hintAfter("outlet-landmark")).toContain('enterKeyHint="done"');
  });
});
