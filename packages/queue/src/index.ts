import amqplib, { type ChannelModel, type Channel, type ConsumeMessage } from "amqplib";
import type { QueueName } from "./queues";

export { QUEUES } from "./queues";
export type { PriceSyncJob } from "./queues";

let connectionPromise: Promise<ChannelModel> | null = null;

function getConnection(): Promise<ChannelModel> {
  const url = process.env.RABBITMQ_URL;
  if (!url) throw new Error("RABBITMQ_URL is not set");

  if (!connectionPromise) {
    connectionPromise = amqplib.connect(url).catch((err) => {
      connectionPromise = null;
      throw err;
    });
  }
  return connectionPromise;
}

async function getChannel(): Promise<Channel> {
  const connection = await getConnection();
  return connection.createChannel();
}

export async function publishJob<T>(queue: QueueName, payload: T): Promise<void> {
  const channel = await getChannel();
  try {
    await channel.assertQueue(queue, { durable: true });
    channel.sendToQueue(queue, Buffer.from(JSON.stringify(payload)), { persistent: true });
  } finally {
    await channel.close();
  }
}

export async function consumeQueue<T>(
  queue: QueueName,
  handler: (payload: T) => Promise<void>,
): Promise<void> {
  const channel = await getChannel();
  await channel.assertQueue(queue, { durable: true });
  await channel.prefetch(1);

  await channel.consume(queue, async (msg: ConsumeMessage | null) => {
    if (!msg) return;

    try {
      const payload = JSON.parse(msg.content.toString()) as T;
      await handler(payload);
      channel.ack(msg);
    } catch (err) {
      console.error(`[queue] handler failed for "${queue}":`, err);
      // Drop the message rather than requeue — no dead-letter queue in this project's scope,
      // and blind requeueing would spin forever on a poison message.
      channel.nack(msg, false, false);
    }
  });
}
