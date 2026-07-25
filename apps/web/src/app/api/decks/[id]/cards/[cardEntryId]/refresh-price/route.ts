import { NextRequest, NextResponse } from "next/server";
import { publishJob, QUEUES, type PriceSyncJob } from "@mtg/queue";
import { requireUser } from "@/lib/require-user";
import { loadOwnedDeckCard } from "@/lib/deck-cards";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; cardEntryId: string }> },
) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: deckId, cardEntryId } = await params;
  const existing = await loadOwnedDeckCard(deckId, cardEntryId, user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await publishJob<PriceSyncJob>(QUEUES.PRICE_SYNC, { scryfallCardId: existing.scryfallCardId });

  return NextResponse.json({ queued: true }, { status: 202 });
}
