import { describe, expect, it, vi } from "vitest";
import {
  base64ByteLength,
  buildAiPrompt,
  buildGeminiRequestBody,
  extractGeminiText,
  fetchAiCatalogueGroups,
  fitImagesToBudget,
  GEMINI_MODELS,
  geminiFailureDetail,
  parseAiCatalogueResponse,
  thinkingConfigFor,
  type AiImageInput,
} from "@/lib/ai-catalogue";
import { MENU_CATEGORIES } from "@/lib/shop-type";

const img = (n: number): AiImageInput => ({ mimeType: "image/jpeg", base64: `img-${n}` });

function geminiBody(text: string) {
  return { candidates: [{ content: { parts: [{ text }] } }] };
}

function okFetch(text: string) {
  return vi.fn(async () => new Response(JSON.stringify(geminiBody(text)), { status: 200 }));
}

const GOOD_JSON = JSON.stringify({
  groups: [
    {
      photoIndexes: [0, 1],
      title: "Chocolate Truffle Cake 500g",
      category: "Food & bakery",
      description: "Rich chocolate truffle cake with a glossy finish.",
    },
    {
      photoIndexes: [2],
      title: "Sourdough Loaf",
      category: "Food & bakery",
      description: "Rustic sourdough loaf with a crisp crust.",
    },
  ],
});

describe("fitImagesToBudget", () => {
  // A base64 string of length 400 decodes to 300 bytes.
  const sized = (n: number): AiImageInput => ({ mimeType: "image/jpeg", base64: "a".repeat(400) });

  it("computes decoded byte length from base64 length", () => {
    expect(base64ByteLength("AAAA")).toBe(3);
    expect(base64ByteLength("a".repeat(400))).toBe(300);
  });

  it("keeps every photo when all fit the budget", () => {
    const images = [sized(0), sized(1), sized(2)];
    expect(fitImagesToBudget(images, 900)).toEqual(images);
    expect(fitImagesToBudget(images, 10_000)).toEqual(images);
  });

  it("keeps only the leading photos that fit, in order", () => {
    const images = [sized(0), sized(1), sized(2), sized(3)];
    // 300 bytes each: two fit in 700, the third would take it to 900.
    expect(fitImagesToBudget(images, 700)).toEqual(images.slice(0, 2));
    // A photo landing exactly on the budget still fits.
    expect(fitImagesToBudget(images, 900)).toEqual(images.slice(0, 3));
  });

  it("always includes the first photo, even if it alone exceeds the budget", () => {
    const images = [sized(0), sized(1)];
    expect(fitImagesToBudget(images, 100)).toEqual(images.slice(0, 1));
  });

  it("returns nothing for no photos", () => {
    expect(fitImagesToBudget([], 900)).toEqual([]);
  });
});

describe("buildAiPrompt", () => {
  it("numbers the photos, forbids prices and asks for strict JSON", () => {
    const prompt = buildAiPrompt(3, []);
    expect(prompt).toContain("numbered 0 to 2");
    expect(prompt).toContain("NEVER suggest a price");
    expect(prompt).toContain('"photoIndexes"');
  });

  it("includes up to 10 existing product names as style examples", () => {
    const titles = Array.from({ length: 12 }, (_, i) => `Product ${i + 1}`);
    const prompt = buildAiPrompt(2, titles);
    expect(prompt).toContain("Product 10");
    expect(prompt).not.toContain("Product 11");
  });

  it("menu shops: prompt asks for menu categories, not product categories", () => {
    const prompt = buildAiPrompt(2, [], MENU_CATEGORIES);
    expect(prompt).toContain("Starters, Main Course, Breads & Rice, Desserts, Drinks");
    expect(prompt).not.toContain("Clothes");
  });
});

describe("parseAiCatalogueResponse", () => {
  it("parses a valid reply", () => {
    const groups = parseAiCatalogueResponse(GOOD_JSON, 3);
    expect(groups).toHaveLength(2);
    expect(groups?.[0]).toEqual({
      photoIndexes: [0, 1],
      title: "Chocolate Truffle Cake 500g",
      description: "Rich chocolate truffle cake with a glossy finish.",
      category: "Food & bakery",
    });
  });

  it("tolerates a code fence and a bare top-level array", () => {
    expect(parseAiCatalogueResponse("```json\n" + GOOD_JSON + "\n```", 3)).toHaveLength(2);
    const bare = JSON.stringify(JSON.parse(GOOD_JSON).groups);
    expect(parseAiCatalogueResponse(bare, 3)).toHaveLength(2);
  });

  it("rejects non-JSON and wrong shapes", () => {
    expect(parseAiCatalogueResponse("not json", 3)).toBeNull();
    expect(parseAiCatalogueResponse('{"items":[]}', 3)).toBeNull();
    expect(parseAiCatalogueResponse('{"groups":[]}', 3)).toBeNull();
  });

  it("menu categories: keeps a menu category, unknown becomes no category", () => {
    const json = JSON.stringify({
      groups: [
        { photoIndexes: [0], title: "Butter Chicken", category: "Main Course", description: "" },
        { photoIndexes: [1], title: "Mystery Dish", category: "Clothes", description: "" },
      ],
    });
    const groups = parseAiCatalogueResponse(json, 2, MENU_CATEGORIES);
    expect(groups?.[0]?.category).toBe("Main Course");
    expect(groups?.[1]?.category).toBe("");
  });

  it("skips bad indexes instead of killing the whole draft", () => {
    // One group pointing only at a photo that does not exist: nothing usable.
    const out = JSON.stringify({ groups: [{ photoIndexes: [3], title: "X", category: "Other", description: "" }] });
    expect(parseAiCatalogueResponse(out, 3)).toBeNull();
    // A repeated index: the first group keeps it, the second is dropped,
    // the good group survives.
    const dup = JSON.stringify({
      groups: [
        { photoIndexes: [0], title: "X", category: "Other", description: "" },
        { photoIndexes: [0], title: "Y", category: "Other", description: "" },
      ],
    });
    const groups = parseAiCatalogueResponse(dup, 3);
    expect(groups).toHaveLength(1);
    expect(groups?.[0]?.title).toBe("X");
    // String indexes from the model are coerced.
    const strings = JSON.stringify({
      groups: [{ photoIndexes: ["0", "2"], title: "X", category: "Other", description: "" }],
    });
    expect(parseAiCatalogueResponse(strings, 3)?.[0]?.photoIndexes).toEqual([0, 2]);
  });

  it("trims oversized groups to 4 photos and drops nameless groups", () => {
    const big = JSON.stringify({
      groups: [{ photoIndexes: [0, 1, 2, 3, 4], title: "X", category: "Other", description: "" }],
    });
    expect(parseAiCatalogueResponse(big, 5)?.[0]?.photoIndexes).toEqual([0, 1, 2, 3]);
    const nameless = JSON.stringify({
      groups: [{ photoIndexes: [0], title: "  ", category: "Other", description: "" }],
    });
    expect(parseAiCatalogueResponse(nameless, 1)).toBeNull();
    // A nameless group next to a good one does not kill the good one.
    const mixed = JSON.stringify({
      groups: [
        { photoIndexes: [0], title: "  ", category: "Other", description: "" },
        { photoIndexes: [1], title: "Good", category: "Other", description: "" },
      ],
    });
    expect(parseAiCatalogueResponse(mixed, 2)?.[0]?.title).toBe("Good");
  });

  it("maps unknown categories to Other and caps text lengths", () => {
    const raw = JSON.stringify({
      groups: [
        {
          photoIndexes: [0],
          title: "A".repeat(120),
          category: "Spaceships",
          description: "B".repeat(5000),
        },
      ],
    });
    const groups = parseAiCatalogueResponse(raw, 1);
    expect(groups?.[0]?.category).toBe("Other");
    expect(groups?.[0]?.title).toHaveLength(80);
    expect(groups?.[0]?.description).toHaveLength(4000);
  });
});

describe("extractGeminiText", () => {
  it("reads the text part and returns null on odd bodies", () => {
    expect(extractGeminiText(geminiBody("hello"))).toBe("hello");
    expect(extractGeminiText(null)).toBeNull();
    expect(extractGeminiText({ candidates: [] })).toBeNull();
  });

  it("ignores thinking parts and blocked replies", () => {
    const withThought = {
      candidates: [
        {
          content: {
            parts: [
              { text: "let me think about these cakes", thought: true },
              { text: GOOD_JSON },
            ],
          },
        },
      ],
    };
    expect(extractGeminiText(withThought)).toBe(GOOD_JSON);
    const safety = {
      candidates: [{ finishReason: "SAFETY", content: { parts: [{ text: GOOD_JSON }] } }],
    };
    expect(extractGeminiText(safety)).toBeNull();
    const blocked = { promptFeedback: { blockReason: "SAFETY" }, candidates: [] };
    expect(extractGeminiText(blocked)).toBeNull();
  });
});

describe("geminiFailureDetail", () => {
  it("names blocks and abnormal finishes, stays quiet on STOP", () => {
    expect(geminiFailureDetail({ promptFeedback: { blockReason: "SAFETY" } })).toContain("SAFETY");
    expect(
      geminiFailureDetail({ candidates: [{ finishReason: "MAX_TOKENS" }] }),
    ).toContain("MAX_TOKENS");
    expect(geminiFailureDetail({ candidates: [{ finishReason: "STOP" }] })).toBeNull();
    expect(geminiFailureDetail(null)).not.toBeNull();
  });
});

describe("thinkingConfigFor + buildGeminiRequestBody", () => {
  it("leads with the cheaper 3.1 Flash-Lite, 3.5 Flash-Lite as fallback", () => {
    expect([...GEMINI_MODELS]).toEqual(["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]);
  });

  it("turns thinking down per model family", () => {
    expect(thinkingConfigFor("gemini-3.1-flash-lite")).toEqual({ thinkingLevel: "minimal" });
    expect(thinkingConfigFor("gemini-3.5-flash-lite")).toEqual({ thinkingLevel: "minimal" });
    expect(thinkingConfigFor("gemini-3.5-flash")).toEqual({ thinkingLevel: "minimal" });
    expect(thinkingConfigFor("gemini-2.5-flash")).toEqual({ thinkingBudget: 0 });
    expect(thinkingConfigFor("some-other-model")).toBeUndefined();
  });

  it("sends the response schema, output cap and thinking config", () => {
    const body = JSON.parse(
      buildGeminiRequestBody({
        model: "gemini-3.5-flash-lite",
        images: [img(0)],
        existingTitles: [],
      }),
    ) as {
      generationConfig: {
        responseMimeType: string;
        maxOutputTokens: number;
        thinkingConfig?: unknown;
        responseSchema: {
          properties: {
            groups: {
              items: { properties: { category: { enum: string[] } } };
            };
          };
        };
      };
    };
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.maxOutputTokens).toBeGreaterThan(0);
    expect(body.generationConfig["thinkingConfig"]).toEqual({ thinkingLevel: "minimal" });
    expect(
      body.generationConfig.responseSchema.properties.groups.items.properties.category.enum,
    ).toContain("Food & bakery");
  });

  it("omits the thinking config when asked (400 retry path)", () => {
    const body = JSON.parse(
      buildGeminiRequestBody({
        model: "gemini-3.5-flash-lite",
        images: [img(0)],
        existingTitles: [],
        withThinking: false,
      }),
    ) as { generationConfig: Record<string, unknown> };
    expect(body.generationConfig["thinkingConfig"]).toBeUndefined();
  });
});

describe("fetchAiCatalogueGroups (mocked fetch, no network)", () => {
  it("menu categories reach the request schema and the parsed draft", async () => {
    const menuJson = JSON.stringify({
      groups: [
        { photoIndexes: [0], title: "Paneer Tikka", category: "Starters", description: "" },
      ],
    });
    const fetchImpl = okFetch(menuJson);
    const result = await fetchAiCatalogueGroups({
      apiKey: "test-key",
      images: [img(0)],
      existingTitles: [],
      categories: MENU_CATEGORIES,
      fetchImpl,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.groups[0]?.category).toBe("Starters");
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(init.body)).toContain("Main Course");
    expect(String(init.body)).not.toContain("Clothes");
  });

  it("returns not_configured without a key and never calls fetch", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    const result = await fetchAiCatalogueGroups({
      apiKey: undefined,
      images: [img(0)],
      existingTitles: [],
      fetchImpl,
    });
    expect(result).toEqual({ ok: false, reason: "not_configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns groups on a good reply, sending every photo in one request", async () => {
    const fetchImpl = okFetch(GOOD_JSON);
    const result = await fetchAiCatalogueGroups({
      apiKey: "test-key",
      images: [img(0), img(1), img(2)],
      existingTitles: ["Vanilla Cake 1kg"],
      fetchImpl,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.groups).toHaveLength(2);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as {
      contents: { parts: { text?: string; inlineData?: unknown }[] }[];
    };
    expect(body.contents[0]?.parts.filter((p) => p.inlineData)).toHaveLength(3);
    expect(body.contents[0]?.parts[0]?.text).toContain("Vanilla Cake 1kg");
  });

  it("falls back on HTTP errors, bad JSON and network failures", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const httpError = vi.fn(async () => new Response("no", { status: 500 }));
    await expect(
      fetchAiCatalogueGroups({ apiKey: "k", images: [img(0)], existingTitles: [], fetchImpl: httpError }),
    ).resolves.toEqual({
      ok: false,
      reason: "busy",
      detail: expect.stringContaining("HTTP 500"),
    });
    // The failure is logged with its HTTP status so production logs
    // show why a draft failed instead of swallowing it silently.
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("HTTP 500"));
    errorSpy.mockRestore();

    const badJson = okFetch("this is not json");
    await expect(
      fetchAiCatalogueGroups({ apiKey: "k", images: [img(0)], existingTitles: [], fetchImpl: badJson }),
    ).resolves.toEqual({
      ok: false,
      reason: "invalid",
      detail: expect.any(String),
    });

    const networkDown = vi.fn(async () => {
      throw new Error("offline");
    });
    await expect(
      fetchAiCatalogueGroups({ apiKey: "k", images: [img(0)], existingTitles: [], fetchImpl: networkDown }),
    ).resolves.toEqual({
      ok: false,
      reason: "unavailable",
      detail: expect.stringContaining("offline"),
    });
  });

  it("falls back to the second pinned model when the first is busy (HTTP 503)", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let calls = 0;
    const fetchImpl = vi.fn(async (url: string) => {
      calls += 1;
      if (calls === 1) {
        return new Response("high demand", { status: 503 });
      }
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: GOOD_JSON }] } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    const result = await fetchAiCatalogueGroups({
      apiKey: "k",
      images: [img(0), img(1), img(2)],
      existingTitles: [],
      fetchImpl,
    });
    expect(result.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const urls = fetchImpl.mock.calls.map((c) => String(c[0]));
    expect(urls[0]).toContain("gemini-3.1-flash-lite");
    expect(urls[1]).toContain("gemini-3.5-flash-lite");
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("HTTP 503"));
    errorSpy.mockRestore();
  });

  it("retries the same model without thinking config after HTTP 400", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let calls = 0;
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      calls += 1;
      if (calls === 1) return new Response("bad thinking config", { status: 400 });
      const body = JSON.parse(String(init?.body)) as {
        generationConfig: Record<string, unknown>;
      };
      expect(body.generationConfig["thinkingConfig"]).toBeUndefined();
      return new Response(JSON.stringify(geminiBody(GOOD_JSON)), { status: 200 });
    });
    const result = await fetchAiCatalogueGroups({
      apiKey: "k",
      images: [img(0), img(1), img(2)],
      existingTitles: [],
      fetchImpl,
    });
    expect(result.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });

  it("stops at the overall deadline instead of starting a doomed attempt", async () => {
    const fetchImpl = okFetch(GOOD_JSON);
    const result = await fetchAiCatalogueGroups({
      apiKey: "k",
      images: [img(0)],
      existingTitles: [],
      fetchImpl,
      deadlineAt: Date.now() - 1,
    });
    expect(result).toEqual({
      ok: false,
      reason: "timeout",
      detail: expect.any(String),
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects empty and oversized photo batches before calling fetch", async () => {
    const fetchImpl = okFetch(GOOD_JSON);
    await expect(
      fetchAiCatalogueGroups({ apiKey: "k", images: [], existingTitles: [], fetchImpl }),
    ).resolves.toEqual({ ok: false, reason: "invalid" });
    const many = Array.from({ length: 21 }, (_, i) => img(i));
    await expect(
      fetchAiCatalogueGroups({ apiKey: "k", images: many, existingTitles: [], fetchImpl }),
    ).resolves.toEqual({ ok: false, reason: "invalid" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
