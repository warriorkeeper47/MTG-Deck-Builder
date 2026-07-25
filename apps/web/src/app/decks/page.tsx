import Link from "next/link";
import { redirect } from "next/navigation";
import { Prisma, prisma } from "@mtg/db";
import { requireUser } from "@/lib/require-user";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateDeckDialog } from "@/components/create-deck-dialog";

export default async function DecksPage() {
  const user = await requireUser();
  if (!user) redirect("/");

  const decks = await prisma.deck.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { cards: true } } },
  });

  const deckIds = decks.map((d) => d.id);
  const totalRows = deckIds.length
    ? await prisma.$queryRaw<{ deckId: string; total: string | null }[]>(Prisma.sql`
        SELECT dc."deckId" AS "deckId", SUM(dc.quantity * latest."priceUsd") AS total
        FROM deck_cards dc
        JOIN LATERAL (
          SELECT "priceUsd"
          FROM price_history ph
          WHERE ph."scryfallCardId" = dc."scryfallCardId"
          ORDER BY ph."recordedAt" DESC
          LIMIT 1
        ) latest ON true
        WHERE dc."deckId" IN (${Prisma.join(deckIds)})
        GROUP BY dc."deckId"
      `)
    : [];
  const deckTotals = Object.fromEntries(totalRows.map((row) => [row.deckId, row.total]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">My Decks</h1>
        <CreateDeckDialog />
      </div>

      {decks.length === 0 ? (
        <p className="text-muted-foreground">
          No decks yet. Create one to start searching for cards.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {decks.map((deck) => (
            <Link key={deck.id} href={`/decks/${deck.id}`}>
              <Card className="h-full transition-colors hover:border-foreground/30">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>{deck.name}</CardTitle>
                    <Badge variant="secondary">{deck.format}</Badge>
                  </div>
                  <CardDescription>
                    {deck._count.cards} card{deck._count.cards === 1 ? "" : "s"}
                    {deckTotals[deck.id] != null && ` · $${Number(deckTotals[deck.id]).toFixed(2)}`}
                    {deck.description ? ` · ${deck.description}` : ""}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
