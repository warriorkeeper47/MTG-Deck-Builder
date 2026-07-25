import "dotenv/config";
import { consumeQueue, QUEUES, type PriceSyncJob } from "@mtg/queue";
import { syncCardPrice } from "./jobs/price-sync";

async function main() {
  console.log("[worker] connecting to RabbitMQ...");

  await consumeQueue<PriceSyncJob>(QUEUES.PRICE_SYNC, async (job) => {
    console.log(`[worker] price-sync job received for ${job.scryfallCardId}`);
    await syncCardPrice(job.scryfallCardId);
  });

  console.log(`[worker] listening on queue "${QUEUES.PRICE_SYNC}"`);
}

main().catch((err) => {
  console.error("[worker] fatal error:", err);
  process.exit(1);
});
