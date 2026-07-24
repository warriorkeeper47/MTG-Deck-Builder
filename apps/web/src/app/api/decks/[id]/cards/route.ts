import { NextRequest, NextResponse } from "next/server";
import { Board, prisma } from "@mtg/db";
import { requireUser } from "@/lib/require-user";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: deckId } = await params;
  console.log("[DEBUG add-card]", { deckId, userId: user.id });
  const deck = await prisma.deck.findFirst({ where: { id: deckId, userId: user.id } });
  console.log("[DEBUG add-card] deck found:", deck);
  if (!deck) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const { scryfallCardId, quantity = 1, board = Board.MAIN } = body;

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

  return NextResponse.json({ deckCard }, { status: 201 });
}
