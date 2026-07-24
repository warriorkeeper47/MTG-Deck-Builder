"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { ScryfallCard } from "@mtg/scryfall-client";

export function CardSearch({ deckId }: { deckId: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ScryfallCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);

  useEffect(() => {
    if (!query.trim()) return;

    const timeout = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/cards/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setResults(data.cards ?? []);
      } catch {
        toast.error("Card search failed.");
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => clearTimeout(timeout);
  }, [query]);

  const visibleResults = query.trim() ? results : [];

  async function addCard(card: ScryfallCard) {
    setAddingId(card.id);
    try {
      const res = await fetch(`/api/decks/${deckId}/cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scryfallCardId: card.id, quantity: 1 }),
      });
      if (!res.ok) throw new Error("Failed to add card");
      toast.success(`Added ${card.name}`);
      // Reload to reflect the new deck list from the server component.
      window.location.reload();
    } catch {
      toast.error(`Couldn't add ${card.name}.`);
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search for a card (e.g. Lightning Bolt)"
      />

      <div className="flex max-h-[32rem] flex-col gap-2 overflow-y-auto">
        {loading && <p className="text-sm text-muted-foreground">Searching...</p>}

        {!loading &&
          visibleResults.map((card) => (
            <div key={card.id} className="flex items-center gap-3 rounded-md border p-2">
              {card.image_uris?.small && (
                <Image
                  src={card.image_uris.small}
                  alt={card.name}
                  width={40}
                  height={56}
                  className="rounded-sm"
                  unoptimized
                />
              )}
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium">{card.name}</p>
                <p className="truncate text-xs text-muted-foreground">{card.type_line}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={addingId === card.id}
                onClick={() => addCard(card)}
              >
                Add
              </Button>
            </div>
          ))}
      </div>
    </div>
  );
}
