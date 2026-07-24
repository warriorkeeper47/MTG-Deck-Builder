"use client";

import { useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Board, CardCache, DeckCard } from "@mtg/db";

type DeckCardWithCard = DeckCard & { card: CardCache };

const BOARD_LABEL: Record<Board, string> = {
  MAIN: "Main",
  SIDEBOARD: "Sideboard",
};

export function DeckCardList({
  deckId,
  initialCards,
}: {
  deckId: string;
  initialCards: DeckCardWithCard[];
}) {
  const [cards, setCards] = useState(initialCards);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function updateQuantity(entryId: string, quantity: number) {
    if (quantity < 1) return removeCard(entryId);

    setBusyId(entryId);
    try {
      const res = await fetch(`/api/decks/${deckId}/cards/${entryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
      });
      if (!res.ok) throw new Error("Failed to update quantity");
      setCards((prev) => prev.map((c) => (c.id === entryId ? { ...c, quantity } : c)));
      // Reload so the server-rendered deck card count on the page header stays in sync.
      window.location.reload();
    } catch {
      toast.error("Couldn't update quantity.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeCard(entryId: string) {
    setBusyId(entryId);
    try {
      const res = await fetch(`/api/decks/${deckId}/cards/${entryId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to remove card");
      setCards((prev) => prev.filter((c) => c.id !== entryId));
      window.location.reload();
    } catch {
      toast.error("Couldn't remove card.");
    } finally {
      setBusyId(null);
    }
  }

  if (cards.length === 0) {
    return <p className="text-sm text-muted-foreground">No cards yet — search and add some.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {cards.map((entry) => (
        <div key={entry.id} className="flex items-center gap-3 rounded-md border p-2">
          {entry.card.imageUrl && (
            <Image
              src={entry.card.imageUrl}
              alt={entry.card.name}
              width={40}
              height={56}
              className="rounded-sm"
              unoptimized
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{entry.card.name}</p>
            <p className="text-xs text-muted-foreground">{BOARD_LABEL[entry.board]}</p>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              disabled={busyId === entry.id}
              onClick={() => updateQuantity(entry.id, entry.quantity - 1)}
            >
              −
            </Button>
            <span className="w-6 text-center text-sm">{entry.quantity}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={busyId === entry.id}
              onClick={() => updateQuantity(entry.id, entry.quantity + 1)}
            >
              +
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive"
              disabled={busyId === entry.id}
              onClick={() => removeCard(entry.id)}
            >
              Remove
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
