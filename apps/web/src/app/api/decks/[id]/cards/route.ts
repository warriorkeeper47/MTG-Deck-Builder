import { NextRequest, NextResponse } from "next/server";
import { Board, prisma } from "@mtg/db";
import { publishEvent, type CardAddedEvent } from "@mtg/events";
import { requireUser } from "@/lib/require-user";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: deckId } = await params;
  const deck = await prisma.deck.findFirst({ where: { id: deckId, userId: user.id } });
  if (!deck) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const { scryfallCardId, quantity = 1, board = Board.MAIN, priceUsd, priceUsdFoil } = body;

  if (!scryfallCardId) {
    return NextResponse.json({ error: "scryfallCardId is required" }, { status: 400 });
  }

  const deckCard = await prisma.deckCard.upsert({
    where: { deckId_scryfallCardId_board: { deckId, scryfallCardId, board } },
    create: { deckId, scryfallCardId, board, quantity },
    update: { quantity: { increment: quantity } },
    include: { card: true },
  });

  await prisma.deck.update({ where: { id: deckId }, data: { updatedAt: new Date() } });

  // Record the price the client already fetched from Scryfall's search response,
  // so a freshly-added card shows a price immediately without a round trip through the queue.
  if (priceUsd != null || priceUsdFoil != null) {
    await prisma.priceHistory.create({
      data: {
        scryfallCardId,
        priceUsd: priceUsd != null ? Number(priceUsd) : null,
        priceUsdFoil: priceUsdFoil != null ? Number(priceUsdFoil) : null,
      },
    });
  }

  // Best-effort: a dropped event just means this add-to-deck won't be reflected in
  // trending analytics — not worth failing the request over (no outbox table in this project).
  publishEvent({
    type: "card.added",
    scryfallCardId,
    deckId,
    quantity,
    occurredAt: new Date().toISOString(),
  } satisfies CardAddedEvent).catch((err) => console.error("[events] publish card.added failed:", err));

  return NextResponse.json({ deckCard }, { status: 201 });
}
