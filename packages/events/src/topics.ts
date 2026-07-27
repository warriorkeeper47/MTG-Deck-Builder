export const TOPICS = {
  // A single topic for the whole card-activity domain, keyed by scryfallCardId so Kafka
  // preserves per-card ordering across partitions. A small, related event catalog like this
  // doesn't earn its own topic per event type — that split pays off at a much larger scale.
  CARD_EVENTS: "card-events",
} as const;

interface BaseEvent {
  scryfallCardId: string;
  occurredAt: string;
}

export interface CardAddedEvent extends BaseEvent {
  type: "card.added";
  deckId: string;
  quantity: number;
}

export interface CardRemovedEvent extends BaseEvent {
  type: "card.removed";
  deckId: string;
  quantity: number;
}

export interface PriceChangedEvent extends BaseEvent {
  type: "price.changed";
  priceUsd: string | null;
  priceUsdFoil: string | null;
}

export type CardEvent = CardAddedEvent | CardRemovedEvent | PriceChangedEvent;
