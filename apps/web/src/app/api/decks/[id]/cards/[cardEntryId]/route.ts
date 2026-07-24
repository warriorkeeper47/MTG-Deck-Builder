import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mtg/db";
import { requireUser } from "@/lib/require-user";

async function loadOwnedDeckCard(deckId: string, cardEntryId: string, userId: string) {
  return prisma.deckCard.findFirst({
    where: { id: cardEntryId, deckId, deck: { userId } },
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; cardEntryId: string }> },
) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: deckId, cardEntryId } = await params;
  const existing = await loadOwnedDeckCard(deckId, cardEntryId, user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { quantity } = await req.json();
  if (typeof quantity !== "number" || quantity < 1) {
    return NextResponse.json({ error: "quantity must be a positive number" }, { status: 400 });
  }

  const deckCard = await prisma.deckCard.update({
    where: { id: cardEntryId },
    data: { quantity },
  });

  return NextResponse.json({ deckCard });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; cardEntryId: string }> },
) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: deckId, cardEntryId } = await params;
  const existing = await loadOwnedDeckCard(deckId, cardEntryId, user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.deckCard.delete({ where: { id: cardEntryId } });

  return NextResponse.json({ ok: true });
}
