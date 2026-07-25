export const QUEUES = {
  PRICE_SYNC: "price-sync",
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export interface PriceSyncJob {
  scryfallCardId: string;
}
