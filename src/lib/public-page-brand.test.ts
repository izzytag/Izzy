import { describe, expect, it } from "vitest";
import { resolveFranchiseBrandName } from "./public-page.functions";

function fakeAdmin(rows: Record<string, Record<string, unknown> | null>) {
  return {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: rows[table] ?? null }),
        }),
      }),
    }),
  };
}

describe("resolveFranchiseBrandName", () => {
  it("franchise outlet public page shows brand, not outlet display name", async () => {
    const admin = fakeAdmin({
      franchise_outlets: { franchise_id: "franchise-1" },
      franchises: { name: "Being" },
    });
    // Outlet profile display_name is "Being2"; menu top must be brand only.
    await expect(resolveFranchiseBrandName("outlet-user-1", admin)).resolves.toBe("Being");
  });

  it("single/shop page has no franchise row, name unchanged", async () => {
    const admin = fakeAdmin({ franchise_outlets: null });
    await expect(resolveFranchiseBrandName("shop-user-1", admin)).resolves.toBeNull();
  });

  it("lookup failure returns null so the menu still loads", async () => {
    const admin = {
      from: () => {
        throw new Error("boom");
      },
    };
    await expect(resolveFranchiseBrandName("outlet-user-1", admin as never)).resolves.toBeNull();
  });
});
