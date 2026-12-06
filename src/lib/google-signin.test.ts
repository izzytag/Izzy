import { describe, expect, it } from "vitest";
import { generateNonce, googleSignInMethod, hashNonce } from "./google-signin";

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
