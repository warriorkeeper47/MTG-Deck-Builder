import { NextRequest, NextResponse } from "next/server";
import { searchCards } from "@mtg/scryfall-client";
import { prisma } from "@mtg/db";

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q");

  if (!query || query.trim().length === 0) {
    return NextResponse.json({ cards: [] });
  }

  const result = await searchCards(query);

  // Upsert into cards_cache so decks/collection have a stable local FK target.
  await prisma.$transaction(
    result.data.map((card) =>
      prisma.cardCache.upsert({
        where: { scryfallId: card.id },
        create: {
          scryfallId: card.id,
          name: card.name,
          setCode: card.set,
          manaCost: card.mana_cost,
          typeLine: card.type_line,
          imageUrl: card.image_uris?.normal,
          oracleText: card.oracle_text,
        },
        update: {
          name: card.name,
          setCode: card.set,
          manaCost: card.mana_cost,
          typeLine: card.type_line,
          imageUrl: card.image_uris?.normal,
          oracleText: card.oracle_text,
          lastSyncedAt: new Date(),
        },
      }),
    ),
  );

  return NextResponse.json({ cards: result.data, totalCards: result.total_cards });
}
