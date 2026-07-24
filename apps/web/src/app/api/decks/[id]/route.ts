import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mtg/db";
import { requireUser } from "@/lib/require-user";

async function loadOwnedDeck(deckId: string, userId: string) {
  return prisma.deck.findFirst({ where: { id: deckId, userId } });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deck = await prisma.deck.findFirst({
    where: { id, userId: user.id },
    include: { cards: { include: { card: true }, orderBy: { addedAt: "asc" } } },
  });

  if (!deck) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ deck });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await loadOwnedDeck(id, user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const { name, format, description } = body;

  const deck = await prisma.deck.update({
    where: { id },
    data: { name, format, description },
  });

  return NextResponse.json({ deck });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await loadOwnedDeck(id, user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.deck.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
