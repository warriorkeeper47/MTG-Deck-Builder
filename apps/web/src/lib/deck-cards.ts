import { prisma } from "@mtg/db";

export async function loadOwnedDeckCard(deckId: string, cardEntryId: string, userId: string) {
  return prisma.deckCard.findFirst({
    where: { id: cardEntryId, deckId, deck: { userId } },
  });
}
