import { describe, expect, it } from "vitest";
import {
  showCategoryTabsOf,
  showTagOf,
  visibleTag,
  withShowCategoryTabs,
  withShowTag,
} from "./profile-identity";

describe("profile identity show-tag switch", () => {
  it("defaults ON for old rows with no key", () => {
    expect(showTagOf(null)).toBe(true);
    expect(showTagOf({})).toBe(true);
    expect(visibleTag("Cafe", {})).toBe("Cafe");
  });

  it("OFF hides the tag, ON shows it", () => {
    expect(visibleTag("Restaurant", withShowTag({}, false))).toBeNull();
    expect(visibleTag("Restaurant", withShowTag({}, true))).toBe("Restaurant");
  });

  it("preserves real social links when toggling", () => {
    const next = withShowTag({ instagram: "being", whatsapp: "919999999999" }, false);
    expect(next.instagram).toBe("being");
    expect(next.whatsapp).toBe("919999999999");
    expect(showTagOf(next)).toBe(false);
  });

  it("category tabs default ON, OFF only when owner turned them off", () => {
    expect(showCategoryTabsOf(null)).toBe(true);
    expect(showCategoryTabsOf({})).toBe(true);
    expect(showCategoryTabsOf(withShowCategoryTabs({}, false))).toBe(false);
    expect(showCategoryTabsOf(withShowCategoryTabs({}, true))).toBe(true);
    // Both switches ride together without clobbering each other
    // or real social links.
    const both = withShowCategoryTabs(
      withShowTag({ instagram: "being" }, false),
      false,
    );
    expect(both).toEqual({
      instagram: "being",
      show_tag: "0",
      show_category_tabs: "0",
    });
  });

  it("no tag set shows nothing either way", () => {
    expect(visibleTag(null, {})).toBeNull();
    expect(visibleTag("  ", withShowTag({}, true))).toBeNull();
  });
});
