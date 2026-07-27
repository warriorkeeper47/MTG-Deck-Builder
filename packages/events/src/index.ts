import { Kafka, type Producer, type EachMessagePayload } from "kafkajs";
import { TOPICS } from "./topics";
import type { CardEvent } from "./topics";

export { TOPICS } from "./topics";
export type { CardEvent, CardAddedEvent, CardRemovedEvent, PriceChangedEvent } from "./topics";

function getKafka(clientId: string) {
  const brokers = process.env.KAFKA_BROKERS;
  if (!brokers) throw new Error("KAFKA_BROKERS is not set");
  return new Kafka({ clientId, brokers: brokers.split(",") });
}

let producerPromise: Promise<Producer> | null = null;

function getProducer(): Promise<Producer> {
  if (!producerPromise) {
    producerPromise = (async () => {
      const producer = getKafka("mtg-producer").producer();
      await producer.connect();
      return producer;
    })().catch((err) => {
      producerPromise = null;
      throw err;
    });
  }
  return producerPromise;
}

export async function publishEvent(event: CardEvent): Promise<void> {
  const producer = await getProducer();
  await producer.send({
    topic: TOPICS.CARD_EVENTS,
    messages: [{ key: event.scryfallCardId, value: JSON.stringify(event) }],
  });
}

export async function consumeEvents(
  groupId: string,
  handler: (event: CardEvent) => Promise<void>,
): Promise<void> {
  const consumer = getKafka(groupId).consumer({ groupId });
  await consumer.connect();
  await consumer.subscribe({ topic: TOPICS.CARD_EVENTS, fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ message }: EachMessagePayload) => {
      if (!message.value) return;

      try {
        const event = JSON.parse(message.value.toString()) as CardEvent;
        await handler(event);
      } catch (err) {
        // kafkajs auto-commits the offset once eachMessage returns, so a handler error here
        // means the message is skipped rather than retried — same drop-on-failure tradeoff as
        // the RabbitMQ worker, and consistent for a project this size (no dead-letter topic).
        console.error(`[events] handler failed for "${groupId}":`, err);
      }
    },
  });
}
