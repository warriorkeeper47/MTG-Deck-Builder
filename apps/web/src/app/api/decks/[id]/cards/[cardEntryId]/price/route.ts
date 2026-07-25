import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mtg/db";
import { requireUser } from "@/lib/require-user";
import { loadOwnedDeckCard } from "@/lib/deck-cards";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; cardEntryId: string }> },
) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: deckId, cardEntryId } = await params;
  const existing = await loadOwnedDeckCard(deckId, cardEntryId, user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const latest = await prisma.priceHistory.findFirst({
    where: { scryfallCardId: existing.scryfallCardId },
    orderBy: { recordedAt: "desc" },
  });

  return NextResponse.json({
    price: latest
      ? {
          priceUsd: latest.priceUsd?.toString() ?? null,
          priceUsdFoil: latest.priceUsdFoil?.toString() ?? null,
          recordedAt: latest.recordedAt.toISOString(),
        }
      : null,
  });
}
