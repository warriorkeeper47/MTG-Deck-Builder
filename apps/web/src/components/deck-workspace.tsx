"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CardSearch } from "@/components/card-search";
import { DeckCardList, type DeckCardWithCard, type PriceInfo } from "@/components/deck-card-list";
import { Button } from "@/components/ui/button";
import type { ScryfallCard } from "@mtg/scryfall-client";

const POLL_ATTEMPTS = 8;
const POLL_DELAY_MS = 1000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function DeckWorkspace({
  deckId,
  initialCards,
  initialPrices,
}: {
  deckId: string;
  initialCards: DeckCardWithCard[];
  initialPrices: Record<string, PriceInfo>;
}) {
  const [cards, setCards] = useState(initialCards);
  const [prices, setPrices] = useState(initialPrices);
  const [refreshingAll, setRefreshingAll] = useState(false);

  const totalCount = cards.reduce((sum, c) => sum + c.quantity, 0);
  const totalValue = cards.reduce((sum, c) => {
    const priceUsd = prices[c.scryfallCardId]?.priceUsd;
    return sum + (priceUsd != null ? Number(priceUsd) * c.quantity : 0);
  }, 0);

  async function handleAdd(card: ScryfallCard) {
    const res = await fetch(`/api/decks/${deckId}/cards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scryfallCardId: card.id,
        quantity: 1,
        priceUsd: card.prices?.usd ?? null,
        priceUsdFoil: card.prices?.usd_foil ?? null,
      }),
    });
    if (!res.ok) throw new Error("Failed to add card");
    const { deckCard } = (await res.json()) as { deckCard: DeckCardWithCard };

    setCards((prev) => {
      const exists = prev.some((c) => c.id === deckCard.id);
      return exists ? prev.map((c) => (c.id === deckCard.id ? deckCard : c)) : [...prev, deckCard];
    });

    if (card.prices?.usd != null || card.prices?.usd_foil != null) {
      setPrices((prev) => ({
        ...prev,
        [card.id]: {
          priceUsd: card.prices.usd,
          priceUsdFoil: card.prices.usd_foil,
          recordedAt: new Date().toISOString(),
        },
      }));
    }
  }

  async function handleQuantityChange(entryId: string, quantity: number) {
    const res = await fetch(`/api/decks/${deckId}/cards/${entryId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity }),
    });
    if (!res.ok) throw new Error("Failed to update quantity");
    setCards((prev) => prev.map((c) => (c.id === entryId ? { ...c, quantity } : c)));
  }

  async function handleRemove(entryId: string) {
    const res = await fetch(`/api/decks/${deckId}/cards/${entryId}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Failed to remove card");
    setCards((prev) => prev.filter((c) => c.id !== entryId));
  }

  async function pollForPriceUpdate(entry: DeckCardWithCard): Promise<boolean> {
    const before = prices[entry.scryfallCardId]?.recordedAt ?? null;

    for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt++) {
      await sleep(POLL_DELAY_MS);
      const priceRes = await fetch(`/api/decks/${deckId}/cards/${entry.id}/price`);
      if (!priceRes.ok) continue;

      const { price } = (await priceRes.json()) as { price: PriceInfo | null };
      if (price && price.recordedAt !== before) {
        setPrices((prev) => ({ ...prev, [entry.scryfallCardId]: price }));
        return true;
      }
    }
    return false;
  }

  async function handleRefreshPrice(entry: DeckCardWithCard): Promise<boolean> {
    const res = await fetch(`/api/decks/${deckId}/cards/${entry.id}/refresh-price`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Failed to queue price refresh");
    return pollForPriceUpdate(entry);
  }

  async function handleRefreshAllPrices() {
    if (cards.length === 0) return;

    setRefreshingAll(true);
    try {
      const res = await fetch(`/api/decks/${deckId}/refresh-prices`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to queue price refresh");

      const results = await Promise.all(cards.map((entry) => pollForPriceUpdate(entry)));
      const updated = results.filter(Boolean).length;

      if (updated === cards.length) {
        toast.success(`Updated prices for all ${cards.length} cards`);
      } else if (updated > 0) {
        toast.message(`Updated ${updated} of ${cards.length} card prices — some are still syncing.`);
      } else {
        toast.message("Still syncing prices — try again shortly.");
      }
    } catch {
      toast.error("Couldn't refresh prices.");
    } finally {
      setRefreshingAll(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">Search cards</h2>
        <CardSearch onAdd={handleAdd} />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-muted-foreground">
            Deck ({totalCount} card{totalCount === 1 ? "" : "s"}) · ${totalValue.toFixed(2)} total
          </h2>
          <Button
            size="sm"
            variant="outline"
            disabled={refreshingAll || cards.length === 0}
            onClick={handleRefreshAllPrices}
          >
            {refreshingAll ? "Refreshing…" : "Refresh All Prices"}
          </Button>
        </div>
        <DeckCardList
          cards={cards}
          prices={prices}
          disableRefresh={refreshingAll}
          onQuantityChange={handleQuantityChange}
          onRemove={handleRemove}
          onRefreshPrice={handleRefreshPrice}
        />
      </div>
    </div>
  );
}
