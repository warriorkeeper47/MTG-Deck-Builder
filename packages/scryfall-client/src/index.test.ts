import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { searchCards, getCardById, ScryfallError } from "./index";

describe("searchCards", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns an empty result set on a 404 (no matches)", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(null, { status: 404, statusText: "Not Found" }),
    );

    const result = await searchCards("this card does not exist");

    expect(result).toEqual({ object: "list", total_cards: 0, has_more: false, data: [] });
  });

  it("throws a ScryfallError on other non-ok responses", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(null, { status: 500, statusText: "Internal Server Error" }),
    );

    await expect(searchCards("bolt")).rejects.toBeInstanceOf(ScryfallError);
  });

  it("returns parsed JSON on success", async () => {
    const payload = { object: "list", total_cards: 1, has_more: false, data: [{ id: "abc" }] };
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }));

    const result = await searchCards("lightning bolt");

    expect(result).toEqual(payload);
  });
});

describe("getCardById", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("throws a ScryfallError when the card is not found", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 404, statusText: "Not Found" }));

    await expect(getCardById("missing-id")).rejects.toBeInstanceOf(ScryfallError);
  });
});
