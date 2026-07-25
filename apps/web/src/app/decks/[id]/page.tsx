import { redirect, notFound } from "next/navigation";
import { Prisma, prisma } from "@mtg/db";
import { requireUser } from "@/lib/require-user";
import { Badge } from "@/components/ui/badge";
import { DeckWorkspace } from "@/components/deck-workspace";
import type { PriceInfo } from "@/components/deck-card-list";

export default async function DeckPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) redirect("/");

  const { id } = await params;
  const deck = await prisma.deck.findFirst({
    where: { id, userId: user.id },
    include: { cards: { include: { card: true }, orderBy: { addedAt: "asc" } } },
  });

  if (!deck) notFound();

  const cardIds = deck.cards.map((c) => c.scryfallCardId);
  const latestPriceRows = cardIds.length
    ? await prisma.$queryRaw<
        { scryfallCardId: string; priceUsd: string | null; priceUsdFoil: string | null; recordedAt: Date }[]
      >(Prisma.sql`
        SELECT DISTINCT ON ("scryfallCardId") "scryfallCardId", "priceUsd", "priceUsdFoil", "recordedAt"
        FROM price_history
        WHERE "scryfallCardId" IN (${Prisma.join(cardIds)})
        ORDER BY "scryfallCardId", "recordedAt" DESC
      `)
    : [];

  const initialPrices: Record<string, PriceInfo> = Object.fromEntries(
    latestPriceRows.map((row) => [
      row.scryfallCardId,
      { priceUsd: row.priceUsd, priceUsdFoil: row.priceUsdFoil, recordedAt: row.recordedAt.toISOString() },
    ]),
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{deck.name}</h1>
        <Badge variant="secondary">{deck.format}</Badge>
      </div>

      <DeckWorkspace deckId={deck.id} initialCards={deck.cards} initialPrices={initialPrices} />
    </div>
  );
}
