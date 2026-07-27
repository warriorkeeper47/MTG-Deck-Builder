import { prisma } from "@mtg/db";
import type { CardEvent } from "@mtg/events";

// A single cumulative "all-time" window rather than rolling time-boxed windows (e.g. daily,
// via a k8s CronJob opening a new window each day) — the simplest thing that satisfies the
// unique(scryfallCardId, windowStart, windowEnd) constraint. Time-boxing trending data is a
// reasonable future extension, not needed to demonstrate the event-driven read-model pattern.
const ALL_TIME_WINDOW_START = new Date(0);
const ALL_TIME_WINDOW_END = new Date("9999-12-31T23:59:59.999Z");

export async function handleCardEvent(event: CardEvent): Promise<void> {
  switch (event.type) {
    case "card.added":
      await bumpTrending(event.scryfallCardId, { timesAdded: 1, netChange: 1 });
      console.log(`[analytics] card.added -> ${event.scryfallCardId}`);
      break;
    case "card.removed":
      await bumpTrending(event.scryfallCardId, { timesRemoved: 1, netChange: -1 });
      console.log(`[analytics] card.removed -> ${event.scryfallCardId}`);
      break;
    case "price.changed":
      // Doesn't drive the trending read-model — logged only, to show the consumer genuinely
      // subscribes to the whole card-events domain rather than filtering server-side.
      console.log(`[analytics] price.changed -> ${event.scryfallCardId} (ignored for trending)`);
      break;
  }
}

async function bumpTrending(
  scryfallCardId: string,
  delta: { timesAdded?: number; timesRemoved?: number; netChange: number },
): Promise<void> {
  await prisma.analyticsTrendingCard.upsert({
    where: {
      scryfallCardId_windowStart_windowEnd: {
        scryfallCardId,
        windowStart: ALL_TIME_WINDOW_START,
        windowEnd: ALL_TIME_WINDOW_END,
      },
    },
    create: {
      scryfallCardId,
      windowStart: ALL_TIME_WINDOW_START,
      windowEnd: ALL_TIME_WINDOW_END,
      timesAdded: delta.timesAdded ?? 0,
      timesRemoved: delta.timesRemoved ?? 0,
      netChange: delta.netChange,
    },
    update: {
      ...(delta.timesAdded ? { timesAdded: { increment: delta.timesAdded } } : {}),
      ...(delta.timesRemoved ? { timesRemoved: { increment: delta.timesRemoved } } : {}),
      netChange: { increment: delta.netChange },
    },
  });
}
