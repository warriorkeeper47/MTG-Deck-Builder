import { redirect, notFound } from "next/navigation";
import { prisma } from "@mtg/db";
import { requireUser } from "@/lib/require-user";
import { Badge } from "@/components/ui/badge";
import { CardSearch } from "@/components/card-search";
import { DeckCardList } from "@/components/deck-card-list";

export default async function DeckPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) redirect("/");

  const { id } = await params;
  const deck = await prisma.deck.findFirst({
    where: { id, userId: user.id },
    include: { cards: { include: { card: true }, orderBy: { addedAt: "asc" } } },
  });

  if (!deck) notFound();

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{deck.name}</h1>
        <Badge variant="secondary">{deck.format}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">Search cards</h2>
          <CardSearch deckId={deck.id} />
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Deck ({deck.cards.reduce((sum, c) => sum + c.quantity, 0)} cards)
          </h2>
          <DeckCardList deckId={deck.id} initialCards={deck.cards} />
        </div>
      </div>
    </div>
  );
}
