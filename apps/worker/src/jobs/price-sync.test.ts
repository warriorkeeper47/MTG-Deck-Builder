import { describe, it, expect, vi, beforeEach } from "vitest";

const priceHistoryCreate = vi.fn();
vi.mock("@mtg/db", () => ({
  prisma: { priceHistory: { create: (...args: unknown[]) => priceHistoryCreate(...args) } },
}));

const getCardById = vi.fn();
vi.mock("@mtg/scryfall-client", () => ({
  getCardById: (...args: unknown[]) => getCardById(...args),
}));

const publishEvent = vi.fn();
vi.mock("@mtg/events", () => ({
  publishEvent: (...args: unknown[]) => publishEvent(...args),
}));

const { syncCardPrice } = await import("./price-sync");

describe("syncCardPrice", () => {
  beforeEach(() => {
    priceHistoryCreate.mockReset();
    getCardById.mockReset();
    publishEvent.mockReset().mockResolvedValue(undefined);
  });

  it("writes usd and foil prices to price_history", async () => {
    getCardById.mockResolvedValue({
      name: "Lightning Bolt",
      prices: { usd: "1.50", usd_foil: "12.00" },
    });

    await syncCardPrice("card-1");

    expect(priceHistoryCreate).toHaveBeenCalledWith({
      data: { scryfallCardId: "card-1", priceUsd: 1.5, priceUsdFoil: 12 },
    });
    expect(publishEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "price.changed",
        scryfallCardId: "card-1",
        priceUsd: "1.50",
        priceUsdFoil: "12.00",
      }),
    );
  });

  it("writes null prices when Scryfall has no pricing for a card", async () => {
    getCardById.mockResolvedValue({ name: "Alchemy-only Card", prices: { usd: null, usd_foil: null } });

    await syncCardPrice("card-2");

    expect(priceHistoryCreate).toHaveBeenCalledWith({
      data: { scryfallCardId: "card-2", priceUsd: null, priceUsdFoil: null },
    });
  });
});
