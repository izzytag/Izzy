import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  addFranchiseDishesBulkCore,
  addFranchiseOutletCore,
  createFranchiseOutletCore,
  deleteFranchiseMenuCore,
  updateFranchiseOutletAppearanceCore,
  describeCreateOutletError,
  generateOutletPassword,
  publishMasterMenuToOutlet,
  setFranchiseOutletMenuCore,
  type CreateFranchiseOutletInput,
} from "./franchise.functions";

type Row = Record<string, unknown>;
type QueryError = { message: string } | null;

/**
 * Minimal in-memory stand-in for the Supabase admin client,
 * supporting only the query chains createFranchiseOutletCore
 * uses. Tables are plain arrays; `then` executes the query so
 * `await query` works like the real PostgREST builder.
 */
class FakeQuery {
  private op: "select" | "insert" | "upsert" | "delete" | "update" = "select";
  private payload: Row[] = [];
  private updatePatch: Row = {};
  private filters: Array<(r: Row) => boolean> = [];
  private orderCol: string | null = null;
  private orderAsc = true;

  constructor(
    private rows: Row[],
    private failFor: (op: string) => string | null,
  ) {}

  select(): this {
    this.op = "select";
    return this;
  }
  eq(col: string, val: unknown): this {
    this.filters.push((r) => r[col] === val);
    return this;
  }
  in(col: string, vals: unknown[]): this {
    this.filters.push((r) => vals.includes(r[col]));
    return this;
  }
  order(col: string, opts: { ascending: boolean }): this {
    this.orderCol = col;
    this.orderAsc = opts.ascending;
    return this;
  }
  insert(rows: Row | Row[]): this {
    this.op = "insert";
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  upsert(row: Row, _opts?: unknown): this {
    this.op = "upsert";
    this.payload = [row];
    return this;
  }
  delete(): this {
    this.op = "delete";
    return this;
  }
  update(patch: Row): this {
    this.op = "update";
    this.updatePatch = patch;
    return this;
  }

  private run(): { data: Row[] | Row | null; error: QueryError } {
    const fail = this.failFor(this.op);
    if (fail) return { data: null, error: { message: fail } };
    const matched = this.rows.filter((r) => this.filters.every((f) => f(r)));
    if (this.op === "select") {
      const out = [...matched];
      if (this.orderCol) {
        const col = this.orderCol;
        out.sort((a, b) => ((a[col] as number) - (b[col] as number)) * (this.orderAsc ? 1 : -1));
      }
      return { data: out, error: null };
    }
    if (this.op === "insert") {
      const inserted = this.payload.map((r) => ({
        ...r,
        id: r.id ?? `fake-${Math.random().toString(36).slice(2)}`,
      }));
      this.rows.push(...inserted);
      return { data: inserted, error: null };
    }
    if (this.op === "upsert") {
      for (const row of this.payload) {
        const idx = this.rows.findIndex((r) => r.id === row.id);
        if (idx >= 0) this.rows[idx] = { ...this.rows[idx], ...row };
        else this.rows.push({ ...row });
      }
      return { data: this.payload, error: null };
    }
    if (this.op === "update") {
      for (const row of matched) Object.assign(row, this.updatePatch);
      return { data: matched, error: null };
    }
    const remaining = this.rows.filter((r) => !this.filters.every((f) => f(r)));
    this.rows.length = 0;
    this.rows.push(...remaining);
    return { data: [], error: null };
  }

  async maybeSingle(): Promise<{ data: Row | null; error: QueryError }> {
    const { data, error } = this.run();
    if (error) return { data: null, error };
    const arr = (data ?? []) as Row[];
    return { data: arr[0] ?? null, error: null };
  }

  then(
    onF: (v: { data: Row[] | Row | null; error: QueryError }) => unknown,
    onR?: (e: unknown) => unknown,
  ): Promise<unknown> {
    return Promise.resolve(this.run()).then(onF, onR);
  }
}

function makeFakeAdmin(
  opts: {
    createUserError?: { message: string } | null;
    createUserNoUser?: boolean;
    failures?: Record<string, string>;
    dishes?: Row[];
    seedProfiles?: Row[];
    seedOutlets?: Row[];
    seedLinks?: Row[];
    authUsers?: Record<string, Row>;
  } = {},
) {
  const tables: Record<string, Row[]> = {
    franchises: [
      {
        id: "fr-1",
        owner_user_id: "owner-1",
        name: "Sunrise Foods",
        city: "Mumbai",
        created_at: "2025-01-01",
      },
    ],
    profiles: opts.seedProfiles ?? [],
    franchise_outlets: opts.seedOutlets ?? [],
    franchise_dishes: opts.dishes ?? [
      {
        id: "dish-1",
        franchise_id: "fr-1",
        name: "Veg Biryani",
        description: "",
        price: "₹229",
        image: "",
        category: "Main Course",
        position: 0,
      },
    ],
    franchise_price_overrides: [],
    links: opts.seedLinks ?? [],
  };
  const failures = opts.failures ?? {};
  const deletedUsers: string[] = [];
  let userSeq = 1;
  const admin = {
    from: (table: string) =>
      new FakeQuery((tables[table] ??= []), (op) => failures[`${table}:${op}`] ?? null),
    auth: {
      admin: {
        createUser: vi.fn(async (params: { email: string }) => {
          if (opts.createUserError) return { data: { user: null }, error: opts.createUserError };
          if (opts.createUserNoUser) return { data: { user: null }, error: null };
          return {
            data: { user: { id: `outlet-user-${userSeq++}`, email: params.email } },
            error: null,
          };
        }),
        deleteUser: vi.fn(async (id: string) => {
          deletedUsers.push(id);
          return { data: { user: null }, error: null };
        }),
        getUserById: vi.fn(async (id: string) => {
          const user = opts.authUsers?.[id];
          return user
            ? { data: { user }, error: null }
            : { data: { user: null }, error: { message: "not found" } };
        }),
      },
    },
  };
  return { admin, tables, deletedUsers };
}

const input: CreateFranchiseOutletInput = {
  franchiseId: "fr-1",
  username: "shivaji_nagar",
  name: "Shivaji Nagar",
  area: "",
  landmark: "",
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createFranchiseOutletCore", () => {
  it("creates the auth user, menu-mode profile, link and publishes the menu", async () => {
    const { admin, tables } = makeFakeAdmin();
    const result = await createFranchiseOutletCore(admin as never, "owner-1", input);
    expect(result).toEqual({
      ok: true,
      username: "shivaji_nagar",
      outletUserId: "outlet-user-1",
      menuPublished: true,
    });
    expect(tables.profiles).toHaveLength(1);
    expect(tables.profiles[0]).toMatchObject({
      username: "shivaji_nagar",
      // Brand name only at the top of the outlet menu, never
      // the outlet name (Mukesh, 2026-12-13).
      display_name: "Sunrise Foods",
      shop_type: "menu",
    });
    expect(tables.franchise_outlets).toHaveLength(1);
    expect(tables.franchise_outlets[0]).toMatchObject({
      franchise_id: "fr-1",
      outlet_username: "shivaji_nagar",
      // Outlet name stays for Home/Edit management.
      name: "Shivaji Nagar",
    });
    // The master menu goes to the new outlet AND to the
    // head-office menu link page, so the franchise link is never
    // empty while the outlets have dishes.
    expect(tables.links).toHaveLength(2);
    expect(tables.links).toContainEqual(
      expect.objectContaining({
        user_id: "outlet-user-1",
        franchise_dish_id: "dish-1",
        title: "Veg Biryani",
      }),
    );
    expect(tables.links).toContainEqual(
      expect.objectContaining({
        user_id: "owner-1",
        franchise_dish_id: "dish-1",
        title: "Veg Biryani",
      }),
    );
  });

  it("works with an empty master menu (nothing to publish)", async () => {
    const { admin, tables } = makeFakeAdmin({ dishes: [] });
    const result = await createFranchiseOutletCore(admin as never, "owner-1", input);
    expect(result).toEqual({
      ok: true,
      username: "shivaji_nagar",
      outletUserId: "outlet-user-1",
      menuPublished: true,
    });
    expect(tables.links).toHaveLength(0);
  });

  it("uses a short outlet password — GoTrue rejects anything over 72 chars (2026-12-10 bug)", async () => {
    const { admin } = makeFakeAdmin();
    const result = await createFranchiseOutletCore(admin as never, "owner-1", input);
    expect(result.ok).toBe(true);
    const createUser = admin.auth.admin.createUser as ReturnType<typeof vi.fn>;
    expect(createUser).toHaveBeenCalledTimes(1);
    const password = createUser.mock.calls[0][0].password as string;
    expect(typeof password).toBe("string");
    expect(password.length).toBeLessThanOrEqual(72);
    expect(password.length).toBeGreaterThanOrEqual(16);
  });

  it("generateOutletPassword is always 32 chars — never over GoTrue's 72-byte limit", () => {
    for (let i = 0; i < 20; i++) {
      expect(generateOutletPassword()).toMatch(/^[0-9a-f]{32}$/);
    }
  });

  it("surfaces an auth admin failure instead of the generic line (2026-12-10 bug)", async () => {
    const { admin } = makeFakeAdmin({
      createUserError: { message: "This endpoint requires a valid Bearer token" },
    });
    const result = await createFranchiseOutletCore(admin as never, "owner-1", input);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toContain("admin sign-in");
    expect(result.error).not.toBe("Could not create the outlet page. Please try again.");
  });

  it("names a database error from user creation", async () => {
    const { admin } = makeFakeAdmin({
      createUserError: { message: "Database error creating new user" },
    });
    const result = await createFranchiseOutletCore(admin as never, "owner-1", input);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toContain("database error");
  });

  it("offers a concrete alternative when the email is already registered", async () => {
    const { admin } = makeFakeAdmin({
      createUserError: { message: "User already registered" },
    });
    const result = await createFranchiseOutletCore(admin as never, "owner-1", input);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toContain("shivaji_nagar1");
  });

  it("keeps the outlet when publishing fails (publish is not fatal)", async () => {
    const { admin, tables } = makeFakeAdmin({
      failures: { "links:insert": "insert failed" },
    });
    const result = await createFranchiseOutletCore(admin as never, "owner-1", input);
    expect(result).toEqual({
      ok: true,
      username: "shivaji_nagar",
      outletUserId: "outlet-user-1",
      menuPublished: false,
      publishError: "insert failed",
    });
    expect(tables.profiles).toHaveLength(1);
    expect(tables.franchise_outlets).toHaveLength(1);
  });

  it("rolls back (and deletes the auth user) when the profile upsert fails", async () => {
    const { admin, tables, deletedUsers } = makeFakeAdmin({
      failures: { "profiles:upsert": "upsert boom" },
    });
    const result = await createFranchiseOutletCore(admin as never, "owner-1", input);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toBe("upsert boom");
    expect(deletedUsers).toEqual(["outlet-user-1"]);
    expect(tables.franchise_outlets).toHaveLength(0);
  });

  it("suggests an alternative for a taken page name", async () => {
    const { admin } = makeFakeAdmin({
      seedProfiles: [{ id: "someone", username: "shivaji_nagar" }],
    });
    const result = await createFranchiseOutletCore(admin as never, "owner-1", input);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toContain("already taken");
    expect(result.error).toContain("shivaji_nagar1");
  });
});

describe("per-outlet menus (setFranchiseOutletMenuCore + sync publish)", () => {
  const twoDishes: Row[] = [
    {
      id: "dish-1",
      franchise_id: "fr-1",
      name: "Veg Biryani",
      description: "",
      price: "₹229",
      image: "",
      category: "Main Course",
      position: 0,
    },
    {
      id: "dish-2",
      franchise_id: "fr-1",
      name: "Paneer Tikka",
      description: "",
      price: "₹199",
      image: "",
      category: "Starters",
      position: 1,
    },
  ];
  const outletRow: Row = {
    id: "fo-1",
    franchise_id: "fr-1",
    outlet_user_id: "outlet-user-1",
    outlet_username: "shivaji_nagar",
    name: "Shivaji Nagar",
    area: "",
    landmark: "",
  };

  it("removes a dish from one outlet (disabled row) and keeps it on the master menu", async () => {
    const { admin, tables } = makeFakeAdmin({
      dishes: twoDishes,
      seedOutlets: [outletRow],
      seedLinks: [
        {
          id: "link-1",
          user_id: "outlet-user-1",
          kind: "product",
          title: "Veg Biryani",
          position: 0,
          enabled: true,
          franchise_dish_id: "dish-1",
        },
        {
          id: "link-2",
          user_id: "outlet-user-1",
          kind: "product",
          title: "Paneer Tikka",
          position: 1,
          enabled: true,
          franchise_dish_id: "dish-2",
        },
      ],
    });
    const result = await setFranchiseOutletMenuCore(admin as never, "fr-1", "outlet-user-1", [
      { dishId: "dish-1", hidden: false },
      { dishId: "dish-2", hidden: true },
    ]);
    expect(result).toEqual({ ok: true });
    const rows = tables.links.filter((r) => r.user_id === "outlet-user-1");
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.franchise_dish_id === "dish-1")).toMatchObject({ enabled: true });
    expect(rows.find((r) => r.franchise_dish_id === "dish-2")).toMatchObject({ enabled: false });
    // The master menu itself is untouched — dish-2 still exists there.
    expect(tables.franchise_dishes).toHaveLength(2);
  });

  it("reorders an outlet's dishes by position and adds a removed dish back", async () => {
    const { admin, tables } = makeFakeAdmin({
      dishes: twoDishes,
      seedOutlets: [outletRow],
      seedLinks: [
        {
          id: "link-1",
          user_id: "outlet-user-1",
          kind: "product",
          title: "Veg Biryani",
          position: 0,
          enabled: true,
          franchise_dish_id: "dish-1",
        },
        {
          id: "link-2",
          user_id: "outlet-user-1",
          kind: "product",
          title: "Paneer Tikka",
          position: 1,
          enabled: false,
          franchise_dish_id: "dish-2",
        },
      ],
    });
    // Swap the order and bring dish-2 back.
    const result = await setFranchiseOutletMenuCore(admin as never, "fr-1", "outlet-user-1", [
      { dishId: "dish-2", hidden: false },
      { dishId: "dish-1", hidden: false },
    ]);
    expect(result).toEqual({ ok: true });
    const rows = tables.links
      .filter((r) => r.user_id === "outlet-user-1")
      .sort((a, b) => (a.position as number) - (b.position as number));
    expect(rows.map((r) => r.franchise_dish_id)).toEqual(["dish-2", "dish-1"]);
    expect(rows.map((r) => r.enabled)).toEqual([true, true]);
  });

  it("ignores dishes that are not in the master menu and leaves unsent dishes alone", async () => {
    const { admin, tables } = makeFakeAdmin({
      dishes: twoDishes,
      seedOutlets: [outletRow],
      seedLinks: [
        {
          id: "link-1",
          user_id: "outlet-user-1",
          kind: "product",
          title: "Veg Biryani",
          position: 0,
          enabled: true,
          franchise_dish_id: "dish-1",
        },
      ],
    });
    const result = await setFranchiseOutletMenuCore(admin as never, "fr-1", "outlet-user-1", [
      { dishId: "dish-1", hidden: true },
      { dishId: "dish-unknown", hidden: false },
    ]);
    expect(result).toEqual({ ok: true });
    expect(tables.links).toHaveLength(1);
    expect(tables.links[0]).toMatchObject({ franchise_dish_id: "dish-1", enabled: false });
  });

  it("a republish keeps a removed dish removed and a reorder in place", async () => {
    const { admin, tables } = makeFakeAdmin({
      dishes: twoDishes,
      seedOutlets: [outletRow],
      seedLinks: [
        {
          id: "link-1",
          user_id: "outlet-user-1",
          kind: "product",
          title: "Veg Biryani",
          position: 1,
          enabled: true,
          franchise_dish_id: "dish-1",
        },
        {
          id: "link-2",
          user_id: "outlet-user-1",
          kind: "product",
          title: "Paneer Tikka",
          position: 0,
          enabled: false,
          franchise_dish_id: "dish-2",
        },
      ],
    });
    // The owner moved Paneer Tikka first, then removed it. A
    // republish (new dish content, e.g. a price change) must not
    // undo either — this was the old delete+insert bug.
    const published = await publishMasterMenuToOutlet(admin as never, "fr-1", "outlet-user-1");
    expect(published).toEqual({ ok: true, dishes: 2 });
    expect(tables.links).toHaveLength(2);
    const rows = tables.links.sort((a, b) => (a.position as number) - (b.position as number));
    expect(rows[0]).toMatchObject({
      franchise_dish_id: "dish-2",
      enabled: false,
      position: 0,
    });
    expect(rows[1]).toMatchObject({
      franchise_dish_id: "dish-1",
      enabled: true,
      position: 1,
    });
  });

  it("a republish still refreshes dish content and appends brand-new dishes at the end", async () => {
    const { admin, tables } = makeFakeAdmin({
      dishes: [
        {
          id: "dish-1",
          franchise_id: "fr-1",
          name: "Veg Biryani",
          description: "New description",
          price: "₹249",
          image: "",
          category: "Main Course",
          position: 0,
        },
        ...twoDishes.slice(1),
      ],
      seedOutlets: [outletRow],
      seedLinks: [
        {
          id: "link-1",
          user_id: "outlet-user-1",
          kind: "product",
          title: "Veg Biryani",
          description: "Old description",
          price: "₹229",
          position: 0,
          enabled: true,
          franchise_dish_id: "dish-1",
        },
      ],
    });
    const published = await publishMasterMenuToOutlet(admin as never, "fr-1", "outlet-user-1");
    expect(published).toEqual({ ok: true, dishes: 2 });
    const rows = tables.links.sort((a, b) => (a.position as number) - (b.position as number));
    expect(rows).toHaveLength(2);
    // Content refreshed in place, position kept.
    expect(rows[0]).toMatchObject({
      franchise_dish_id: "dish-1",
      price: "₹249",
      description: "New description",
      position: 0,
    });
    // The new dish lands after everything already on the page.
    expect(rows[1]).toMatchObject({ franchise_dish_id: "dish-2", position: 1, enabled: true });
  });

  it("publishing carries Size options and prices onto a stale outlet row", async () => {
    const { admin, tables } = makeFakeAdmin({
      dishes: [
        {
          id: "dish-pizza",
          franchise_id: "fr-1",
          name: "Pizza",
          description: "",
          price: "₹299",
          image: "",
          category: "Main Course",
          option_label: "Size",
          options: ["Small", "Medium", "Large"],
          option_prices: ["₹199", "₹299", "₹399"],
          position: 0,
        },
      ],
      seedOutlets: [outletRow],
      seedLinks: [
        {
          id: "link-pizza",
          user_id: "outlet-user-1",
          kind: "product",
          title: "Pizza",
          price: "₹299",
          position: 0,
          enabled: true,
          franchise_dish_id: "dish-pizza",
          option_label: null,
          options: [],
          option_prices: [],
        },
      ],
    });
    const published = await publishMasterMenuToOutlet(admin as never, "fr-1", "outlet-user-1");
    expect(published).toEqual({ ok: true, dishes: 1 });
    expect(tables.links[0]).toMatchObject({
      option_label: "Size",
      options: ["Small", "Medium", "Large"],
      option_prices: ["₹199", "₹299", "₹399"],
    });
  });

  it("refuses an outlet that is not part of this franchise", async () => {
    const { admin } = makeFakeAdmin({ dishes: twoDishes, seedOutlets: [] });
    const result = await setFranchiseOutletMenuCore(admin as never, "fr-1", "outlet-user-1", [
      { dishId: "dish-1", hidden: true },
    ]);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected failure");
    expect(result.error).toBe("That outlet is not part of this franchise.");
  });
});

describe("describeCreateOutletError", () => {
  it("passes a missing-service-key error through naming the variable", () => {
    expect(
      describeCreateOutletError(
        new Error(
          "Missing Supabase environment variable(s): SUPABASE_SERVICE_ROLE_KEY. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel.",
        ),
      ),
    ).toContain("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("maps a 401 admin failure to the plain-words admin message", () => {
    expect(describeCreateOutletError(new Error("401 Unauthorized"))).toContain(
      "admin sign-in failed",
    );
  });

  it("maps a too-long-password error to plain words (2026-12-10 bug)", () => {
    expect(
      describeCreateOutletError(new Error("Password cannot be longer than 72 characters")),
    ).toContain("rejected its password");
  });
});

describe("addFranchiseDishesBulkCore", () => {
  const bulkDish = (name: string) => ({
    name,
    description: "AI drafted description.",
    price: "249",
    imageUrls: ["https://example.com/dish.jpg"],
    category: "Starters",
  });

  it("adds the batch after the current master menu, in batch order", async () => {
    const { admin, tables } = makeFakeAdmin();
    const result = await addFranchiseDishesBulkCore(admin as never, "fr-1", [
      bulkDish("Paneer Tikka"),
      bulkDish("Chicken 65"),
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.dishIds).toHaveLength(2);
    const added = tables.franchise_dishes.filter((d) => result.dishIds.includes(d.id as string));
    expect(added.map((d) => d.name)).toEqual(["Paneer Tikka", "Chicken 65"]);
    // Seeded master dish sits at position 0; the batch follows it.
    expect(added.map((d) => d.position)).toEqual([1, 2]);
    expect(added[0].price).toBe("₹249");
    expect(added[0].image_urls).toEqual(["https://example.com/dish.jpg"]);
  });

  it("keeps Half/Full option prices read from the menu photo", async () => {
    const { admin, tables } = makeFakeAdmin();
    const result = await addFranchiseDishesBulkCore(admin as never, "fr-1", [
      {
        ...bulkDish("Dal Makhani"),
        price: "₹349",
        optionLabel: "Size",
        options: ["Half", "Full"],
        optionPrices: ["₹199", "₹349"],
      },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const added = tables.franchise_dishes.find((d) => d.id === result.dishIds[0]);
    expect(added?.option_label).toBe("Size");
    expect(added?.options).toEqual(["Half", "Full"]);
    expect(added?.option_prices).toEqual(["₹199", "₹349"]);
  });

  it("adds nothing when one dish in the batch is invalid", async () => {
    const { admin, tables } = makeFakeAdmin();
    const result = await addFranchiseDishesBulkCore(admin as never, "fr-1", [
      bulkDish("Paneer Tikka"),
      bulkDish("  "),
    ]);
    expect(result.ok).toBe(false);
    expect(tables.franchise_dishes).toHaveLength(1);
  });
});

describe("deleteFranchiseMenuCore (Mukesh spec 2026-12-13: delete menus or items)", () => {
  it("deletes shared dishes, their published rows and overrides; outlets and own dishes stay", async () => {
    const { admin, tables } = makeFakeAdmin({
      seedOutlets: [
        {
          franchise_id: "fr-1",
          outlet_user_id: "outlet-user-1",
          outlet_username: "shivaji_nagar",
          name: "Shivaji Nagar",
          area: "",
          landmark: "",
        },
      ],
      seedLinks: [
        { id: "l1", user_id: "outlet-user-1", franchise_dish_id: "dish-1", title: "Veg Biryani" },
        { id: "l2", user_id: "owner-1", franchise_dish_id: "dish-1", title: "Veg Biryani" },
        { id: "l3", user_id: "outlet-user-1", franchise_dish_id: null, title: "Outlet Special" },
      ],
    });
    tables.franchise_price_overrides.push({
      franchise_id: "fr-1",
      outlet_user_id: "outlet-user-1",
      dish_id: "dish-1",
      price: "₹249",
    });
    const result = await deleteFranchiseMenuCore(admin as never, "fr-1");
    expect(result).toEqual({ ok: true });
    expect(tables.franchise_dishes).toHaveLength(0);
    expect(tables.franchise_price_overrides).toHaveLength(0);
    expect(tables.links.map((l) => l.id)).toEqual(["l3"]);
    expect(tables.franchise_outlets).toHaveLength(1);
  });
});

describe("updateFranchiseOutletAppearanceCore (brand colours + style per outlet)", () => {
  const seed = () =>
    makeFakeAdmin({
      seedProfiles: [{ id: "outlet-user-1", username: "shivaji_nagar", theme: "light" }],
      seedOutlets: [
        {
          franchise_id: "fr-1",
          outlet_user_id: "outlet-user-1",
          outlet_username: "shivaji_nagar",
          name: "Shivaji Nagar",
          area: "",
          landmark: "",
        },
      ],
    });

  it("saves theme and brand colours on the outlet's own profile", async () => {
    const { admin, tables } = seed();
    const result = await updateFranchiseOutletAppearanceCore(
      admin as never,
      "fr-1",
      "outlet-user-1",
      {
        theme: "marigold",
        brandColor: JSON.stringify({ bg: "#F3F3F1", btn: "#1E2330", text: "#1E2330" }),
      },
    );
    expect(result).toEqual({ ok: true });
    expect(tables.profiles[0].theme).toBe("marigold");
    expect(JSON.parse(tables.profiles[0].brand_color as string)).toEqual({
      bg: "#F3F3F1",
      btn: "#1E2330",
      text: "#1E2330",
    });
  });

  it("refuses an outlet that is not part of the brand, and bad themes/colours", async () => {
    const { admin } = seed();
    expect(
      await updateFranchiseOutletAppearanceCore(admin as never, "fr-1", "someone-else", {
        theme: "dark",
        brandColor: null,
      }),
    ).toEqual({ ok: false, error: "That outlet is not part of this brand." });
    expect(
      await updateFranchiseOutletAppearanceCore(admin as never, "fr-1", "outlet-user-1", {
        theme: "neon",
        brandColor: null,
      }),
    ).toEqual({ ok: false, error: "Pick a valid theme." });
    expect(
      await updateFranchiseOutletAppearanceCore(admin as never, "fr-1", "outlet-user-1", {
        theme: "dark",
        brandColor: "not-a-colour",
      }),
    ).toEqual({ ok: false, error: "Enter valid colours like #1E2330." });
  });
});

describe("addFranchiseOutletCore (link an existing page)", () => {
  const linkInput = {
    franchiseId: "fr-1",
    username: "victim_cafe",
    name: "Victim Cafe",
    area: "",
    landmark: "",
  };
  const seedProfile = [{ id: "victim-1", username: "victim_cafe", shop_type: "menu" }];

  it("refuses to claim another business's page by its public username", async () => {
    const { admin, tables } = makeFakeAdmin({
      seedProfiles: seedProfile,
      // A normal self-owned account: no managed-outlet metadata.
      authUsers: { "victim-1": { id: "victim-1", app_metadata: {}, user_metadata: {} } },
    });
    const result = await addFranchiseOutletCore(admin as never, "owner-1", linkInput);
    expect(result.ok).toBe(false);
    if (!result.ok && "error" in result) expect(result.error).toMatch(/cannot be linked/);
    expect(tables["franchise_outlets"]!).toHaveLength(0);
  });

  it("refuses an outlet managed by a different owner", async () => {
    const { admin, tables } = makeFakeAdmin({
      seedProfiles: seedProfile,
      authUsers: {
        "victim-1": {
          id: "victim-1",
          app_metadata: { franchise_managed: true, managed_by: "someone-else" },
          // Forged/legacy user_metadata must not override app_metadata.
          user_metadata: { franchise_managed: true, managed_by: "owner-1" },
        },
      },
    });
    const result = await addFranchiseOutletCore(admin as never, "owner-1", linkInput);
    expect(result.ok).toBe(false);
    expect(tables["franchise_outlets"]!).toHaveLength(0);
  });

  it("re-links the owner's own managed outlet (app_metadata)", async () => {
    const { admin, tables } = makeFakeAdmin({
      seedProfiles: seedProfile,
      authUsers: {
        "victim-1": {
          id: "victim-1",
          app_metadata: { franchise_managed: true, managed_by: "owner-1" },
          user_metadata: {},
        },
      },
    });
    const result = await addFranchiseOutletCore(admin as never, "owner-1", linkInput);
    expect(result).toEqual({ ok: true });
    expect(tables["franchise_outlets"]!).toHaveLength(1);
    expect(tables["franchise_outlets"]![0]).toMatchObject({
      franchise_id: "fr-1",
      outlet_user_id: "victim-1",
    });
  });

  it("re-links a legacy managed outlet that only has user_metadata", async () => {
    const { admin, tables } = makeFakeAdmin({
      seedProfiles: seedProfile,
      authUsers: {
        "victim-1": {
          id: "victim-1",
          app_metadata: { provider: "email" },
          user_metadata: { franchise_managed: true, managed_by: "owner-1" },
        },
      },
    });
    const result = await addFranchiseOutletCore(admin as never, "owner-1", linkInput);
    expect(result).toEqual({ ok: true });
    expect(tables["franchise_outlets"]!).toHaveLength(1);
  });
});
