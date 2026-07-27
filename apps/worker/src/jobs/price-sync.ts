import { prisma } from "@mtg/db";
import { getCardById } from "@mtg/scryfall-client";
import { publishEvent, type PriceChangedEvent } from "@mtg/events";

export async function syncCardPrice(scryfallCardId: string): Promise<void> {
  const card = await getCardById(scryfallCardId);

  await prisma.priceHistory.create({
    data: {
      scryfallCardId,
      priceUsd: card.prices.usd ? Number(card.prices.usd) : null,
      priceUsdFoil: card.prices.usd_foil ? Number(card.prices.usd_foil) : null,
    },
  });

  console.log(`[worker] synced price for ${card.name}: $${card.prices.usd ?? "?"}`);

  await publishEvent({
    type: "price.changed",
    scryfallCardId,
    priceUsd: card.prices.usd,
    priceUsdFoil: card.prices.usd_foil,
    occurredAt: new Date().toISOString(),
  } satisfies PriceChangedEvent);
}
