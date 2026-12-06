import { describe, expect, it } from "vitest";
import { generateNonce, gisButtonDisplayState, googleSignInMethod, hashNonce } from "./google-signin";

describe("googleSignInMethod", () => {
  it("uses GIS when a client ID is configured", () => {
    expect(googleSignInMethod("123-abc.apps.googleusercontent.com")).toBe("gis");
  });

  it("falls back to the OAuth redirect flow when no client ID is set", () => {
    expect(googleSignInMethod("")).toBe("oauth");
  });
});

describe("generateNonce", () => {
  it("returns 64 lowercase hex characters (32 random bytes)", () => {
    expect(generateNonce()).toMatch(/^[0-9a-f]{64}$/);
  });

  it("returns a different nonce on every call", () => {
    const nonces = new Set(Array.from({ length: 20 }, () => generateNonce()));
    expect(nonces.size).toBe(20);
  });
});

describe("hashNonce", () => {
  it("is the SHA-256 of the nonce, lowercase hex", async () => {
    // SHA-256("abc") — well-known test vector.
    expect(await hashNonce("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("differs for different nonces and is stable for the same one", async () => {
    const a = generateNonce();
    const b = generateNonce();
    expect(await hashNonce(a)).toBe(await hashNonce(a));
    expect(await hashNonce(a)).not.toBe(await hashNonce(b));
  });
});

describe("gisButtonDisplayState (no blank gap while GIS loads)", () => {
  it("shows the placeholder while the GIS script is still loading", () => {
    expect(gisButtonDisplayState({ method: "gis", gisFailed: false, gisRendered: false })).toBe("placeholder");
  });

  it("shows Google's button once rendered", () => {
    expect(gisButtonDisplayState({ method: "gis", gisFailed: false, gisRendered: true })).toBe("button");
  });

  it("falls back to the OAuth button when GIS fails to load", () => {
    expect(gisButtonDisplayState({ method: "gis", gisFailed: true, gisRendered: false })).toBe("fallback");
    expect(gisButtonDisplayState({ method: "gis", gisFailed: true, gisRendered: true })).toBe("fallback");
  });

  it("always uses the OAuth fallback when no client ID is configured", () => {
    expect(gisButtonDisplayState({ method: "oauth", gisFailed: false, gisRendered: false })).toBe("fallback");
    expect(gisButtonDisplayState({ method: "oauth", gisFailed: false, gisRendered: true })).toBe("fallback");
  });
});
