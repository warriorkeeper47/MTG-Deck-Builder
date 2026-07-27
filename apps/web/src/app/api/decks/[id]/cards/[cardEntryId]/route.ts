import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mtg/db";
import { publishEvent, type CardRemovedEvent } from "@mtg/events";
import { requireUser } from "@/lib/require-user";
import { loadOwnedDeckCard } from "@/lib/deck-cards";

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

  publishEvent({
    type: "card.removed",
    scryfallCardId: existing.scryfallCardId,
    deckId,
    quantity: existing.quantity,
    occurredAt: new Date().toISOString(),
  } satisfies CardRemovedEvent).catch((err) =>
    console.error("[events] publish card.removed failed:", err),
  );

  return NextResponse.json({ ok: true });
}
