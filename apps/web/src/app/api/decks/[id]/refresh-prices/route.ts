import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mtg/db";
import { publishJob, QUEUES, type PriceSyncJob } from "@mtg/queue";
import { requireUser } from "@/lib/require-user";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: deckId } = await params;
  const deck = await prisma.deck.findFirst({
    where: { id: deckId, userId: user.id },
    include: { cards: { select: { scryfallCardId: true } } },
  });
  if (!deck) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const uniqueCardIds = [...new Set(deck.cards.map((c) => c.scryfallCardId))];
  await Promise.all(
    uniqueCardIds.map((scryfallCardId) =>
      publishJob<PriceSyncJob>(QUEUES.PRICE_SYNC, { scryfallCardId }),
    ),
  );

  return NextResponse.json({ queued: uniqueCardIds.length }, { status: 202 });
}
