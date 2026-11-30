import { describe, expect, it, vi } from "vitest";

import { SITE_URL, STATIC_SITEMAP_PATHS } from "./seo";
import { listShopUsernames, type ShopUsernameRow } from "./sitemap.server";
import { handleSitemapRequest } from "./sitemap-route.server";

function rows(...usernames: (string | null)[]): ShopUsernameRow[] {
  return usernames.map((username) => ({ id: `id-${username}`, username, suspended: false }));
}

/** Stub: every listed shop has a live product. */
function allLive(all: ShopUsernameRow[]) {
  return async () => new Set(all.map((r) => r.id));
}

describe("listShopUsernames", () => {
  it("pages through all results", async () => {
    const all = rows("amy", "bob", "cat", "dan", "eve");
    const fetchPage = vi.fn(async (from: number, to: number) => all.slice(from, to + 1));

    const usernames = await listShopUsernames(fetchPage, { pageSize: 2, fetchLiveProductUserIds: allLive(all) });

    expect(usernames).toEqual(["amy", "bob", "cat", "dan", "eve"]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage).toHaveBeenNthCalledWith(1, 0, 1);
    expect(fetchPage).toHaveBeenNthCalledWith(3, 4, 5);
  });

  it("filters suspended shops, unset usernames and ineligible names", async () => {
    const all: ShopUsernameRow[] = [
      { id: "id-priya", username: "priya", suspended: false },
      { id: "id-closed", username: "closed", suspended: true },
      { id: "id-none", username: null, suspended: false },
      { id: "id-admin", username: "admin", suspended: false },
      { id: "id-guides", username: "guides", suspended: false },
      { id: "id-bad", username: "Bad Name", suspended: false },
      { id: "id-ok", username: "ok_shop", suspended: false },
    ];
    const fetchPage = async (): Promise<ShopUsernameRow[]> => all;

    const usernames = await listShopUsernames(fetchPage, { pageSize: 10, fetchLiveProductUserIds: allLive(all) });

    expect(usernames).toEqual(["priya", "ok_shop"]);
  });

  it("excludes shops with no live product", async () => {
    const all = rows("amy", "bob", "cat");
    const fetchPage = async (): Promise<ShopUsernameRow[]> => all;

    const usernames = await listShopUsernames(fetchPage, {
      pageSize: 10,
      fetchLiveProductUserIds: async () => new Set(["id-amy", "id-cat"]),
    });

    expect(usernames).toEqual(["amy", "cat"]);
  });

  it("lists all published shops when the live-product check fails", async () => {
    const all = rows("amy", "bob");
    const fetchPage = async (): Promise<ShopUsernameRow[]> => all;

    const usernames = await listShopUsernames(fetchPage, {
      pageSize: 10,
      fetchLiveProductUserIds: async () => {
        throw new Error("links query down");
      },
    });

    expect(usernames).toEqual(["amy", "bob"]);
  });

  it("drops duplicates and stops at maxUrls", async () => {
    const all = rows("amy", "amy", "bob", "cat");
    const fetchPage = async (): Promise<ShopUsernameRow[]> => all;

    const usernames = await listShopUsernames(fetchPage, { pageSize: 10, maxUrls: 2, fetchLiveProductUserIds: allLive(all) });

    expect(usernames).toEqual(["amy", "bob"]);
  });

  it("returns an empty list when there are no shops", async () => {
    const usernames = await listShopUsernames(async () => [], { pageSize: 10, fetchLiveProductUserIds: async () => new Set<string>() });

    expect(usernames).toEqual([]);
  });

  it("propagates listing failures so the caller can degrade", async () => {
    await expect(listShopUsernames(async () => {
      throw new Error("db down");
    })).rejects.toThrow("db down");
  });
});

describe("handleSitemapRequest", () => {
  it("returns 200 XML with static routes and shop URLs", async () => {
    const response = await handleSitemapRequest({
      listUsernames: async () => ["priya", "threadstudio"],
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/xml");
    expect(response.headers.get("cache-control")).toContain("max-age=3600");
    const body = await response.text();
    expect(body.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    for (const path of STATIC_SITEMAP_PATHS) {
      expect(body).toContain(`<loc>${SITE_URL}${path}</loc>`);
    }
    expect(body).toContain(`<loc>${SITE_URL}/priya</loc>`);
    expect(body).toContain(`<loc>${SITE_URL}/threadstudio</loc>`);
  });

  it("degrades to static routes only when the listing fails", async () => {
    const response = await handleSitemapRequest({
      listUsernames: async () => {
        throw new Error("db down");
      },
    });

    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain(`<loc>${SITE_URL}/pricing</loc>`);
    expect(body).not.toContain("/priya</loc>");
  });
});
