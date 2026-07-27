import "dotenv/config";
import { consumeEvents } from "@mtg/events";
import { handleCardEvent } from "./trending";

async function main() {
  console.log("[analytics-consumer] connecting to Kafka...");
  await consumeEvents("analytics-consumer", handleCardEvent);
  console.log('[analytics-consumer] listening on topic "card-events"');
}

main().catch((err) => {
  console.error("[analytics-consumer] fatal error:", err);
  process.exit(1);
});
