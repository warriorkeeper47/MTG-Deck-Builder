import { describe, it, expect, vi, beforeEach } from "vitest";

const upsert = vi.fn();
vi.mock("@mtg/db", () => ({
  prisma: { analyticsTrendingCard: { upsert: (...args: unknown[]) => upsert(...args) } },
}));

const { handleCardEvent } = await import("./trending");

describe("handleCardEvent", () => {
  beforeEach(() => {
    upsert.mockReset();
  });

  it("increments timesAdded and netChange on card.added", async () => {
    await handleCardEvent({
      type: "card.added",
      scryfallCardId: "card-1",
      deckId: "deck-1",
      quantity: 1,
      occurredAt: new Date().toISOString(),
    });

    expect(upsert).toHaveBeenCalledTimes(1);
    const call = upsert.mock.calls[0][0];
    expect(call.create).toMatchObject({ scryfallCardId: "card-1", timesAdded: 1, netChange: 1 });
    expect(call.update).toMatchObject({
      timesAdded: { increment: 1 },
      netChange: { increment: 1 },
    });
  });

  it("increments timesRemoved and decrements netChange on card.removed", async () => {
    await handleCardEvent({
      type: "card.removed",
      scryfallCardId: "card-2",
      deckId: "deck-1",
      quantity: 1,
      occurredAt: new Date().toISOString(),
    });

    const call = upsert.mock.calls[0][0];
    expect(call.create).toMatchObject({ scryfallCardId: "card-2", timesRemoved: 1, netChange: -1 });
    expect(call.update).toMatchObject({
      timesRemoved: { increment: 1 },
      netChange: { increment: -1 },
    });
  });

  it("ignores price.changed for the trending read-model", async () => {
    await handleCardEvent({
      type: "price.changed",
      scryfallCardId: "card-3",
      priceUsd: "1.00",
      priceUsdFoil: null,
      occurredAt: new Date().toISOString(),
    });

    expect(upsert).not.toHaveBeenCalled();
  });
});
