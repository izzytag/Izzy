import { describe, expect, it } from "vitest";

import {
  buildPageViewParams,
  hasOptOutParam,
  isGaHost,
  isGaOptedOut,
  readGaConsent,
  writeGaConsent,
} from "./analytics";

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe("isGaHost", () => {
  it("accepts the production hostnames", () => {
    expect(isGaHost("izzytag.shop")).toBe(true);
    expect(isGaHost("www.izzytag.shop")).toBe(true);
    expect(isGaHost("IZZYTag.SHOP")).toBe(true);
  });

  it("rejects preview, local and unrelated hosts", () => {
    expect(isGaHost("izzy-git-preview-ga4-philosophyinvesthr-4522.vercel.app")).toBe(false);
    expect(isGaHost("izzy-umber.vercel.app")).toBe(false);
    expect(isGaHost("localhost")).toBe(false);
    expect(isGaHost("izzytag.shop.evil.example")).toBe(false);
  });
});

describe("consent storage", () => {
  it("returns null when no choice is stored", () => {
    expect(readGaConsent(fakeStorage())).toBeNull();
  });

  it("round-trips a stored choice", () => {
    const storage = fakeStorage();
    writeGaConsent(storage, "granted");
    expect(readGaConsent(storage)).toBe("granted");
    writeGaConsent(storage, "denied");
    expect(readGaConsent(storage)).toBe("denied");
  });

  it("ignores invalid stored values", () => {
    expect(readGaConsent(fakeStorage({ izzy_ga_consent: "yes" }))).toBeNull();
  });
});

describe("opt-out", () => {
  it("detects the opt-out flag", () => {
    expect(isGaOptedOut(fakeStorage({ izzy_no_ga: "1" }))).toBe(true);
    expect(isGaOptedOut(fakeStorage())).toBe(false);
  });

  it("detects the ?no_ga=1 param only", () => {
    expect(hasOptOutParam("?no_ga=1")).toBe(true);
    expect(hasOptOutParam("?ref=shop&no_ga=1")).toBe(true);
    expect(hasOptOutParam("?no_ga=0")).toBe(false);
    expect(hasOptOutParam("")).toBe(false);
  });
});

describe("buildPageViewParams", () => {
  it("builds a full page_location and a clean page_path", () => {
    expect(buildPageViewParams("https://izzytag.shop", "/mukesh", "?src=qr")).toEqual({
      page_location: "https://izzytag.shop/mukesh?src=qr",
      page_path: "/mukesh",
    });
    expect(buildPageViewParams("https://izzytag.shop", "/", "")).toEqual({
      page_location: "https://izzytag.shop/",
      page_path: "/",
    });
  });
});
