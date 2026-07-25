"use client";

import { useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Board, CardCache, DeckCard } from "@mtg/db";

export type DeckCardWithCard = DeckCard & { card: CardCache };
export type PriceInfo = { priceUsd: string | null; priceUsdFoil: string | null; recordedAt: string };

const BOARD_LABEL: Record<Board, string> = {
  MAIN: "Main",
  SIDEBOARD: "Sideboard",
};

export function DeckCardList({
  cards,
  prices,
  disableRefresh = false,
  onQuantityChange,
  onRemove,
  onRefreshPrice,
}: {
  cards: DeckCardWithCard[];
  prices: Record<string, PriceInfo>;
  disableRefresh?: boolean;
  onQuantityChange: (entryId: string, quantity: number) => Promise<void>;
  onRemove: (entryId: string) => Promise<void>;
  onRefreshPrice: (entry: DeckCardWithCard) => Promise<boolean>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  async function handleQuantityChange(entryId: string, quantity: number) {
    if (quantity < 1) return handleRemove(entryId);

    setBusyId(entryId);
    try {
      await onQuantityChange(entryId, quantity);
    } catch {
      toast.error("Couldn't update quantity.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(entryId: string) {
    setBusyId(entryId);
    try {
      await onRemove(entryId);
    } catch {
      toast.error("Couldn't remove card.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRefresh(entry: DeckCardWithCard) {
    setRefreshingId(entry.id);
    try {
      const updated = await onRefreshPrice(entry);
      if (updated) {
        toast.success(`Updated price for ${entry.card.name}`);
      } else {
        toast.message(`Still syncing ${entry.card.name}'s price — try again shortly.`);
      }
    } catch {
      toast.error(`Couldn't queue price refresh for ${entry.card.name}.`);
    } finally {
      setRefreshingId(null);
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
            <p className="text-xs text-muted-foreground">
              {BOARD_LABEL[entry.board]}
              {prices[entry.scryfallCardId]?.priceUsd != null && (
                <> · ${prices[entry.scryfallCardId].priceUsd}</>
              )}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              disabled={busyId === entry.id}
              onClick={() => handleQuantityChange(entry.id, entry.quantity - 1)}
            >
              −
            </Button>
            <span className="w-6 text-center text-sm">{entry.quantity}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={busyId === entry.id}
              onClick={() => handleQuantityChange(entry.id, entry.quantity + 1)}
            >
              +
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={refreshingId === entry.id || disableRefresh}
              onClick={() => handleRefresh(entry)}
            >
              Refresh Price
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive"
              disabled={busyId === entry.id}
              onClick={() => handleRemove(entry.id)}
            >
              Remove
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
