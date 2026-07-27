import { redirect } from "next/navigation";
import Image from "next/image";
import { prisma } from "@mtg/db";
import { requireUser } from "@/lib/require-user";
import { Badge } from "@/components/ui/badge";

export default async function TrendingPage() {
  const user = await requireUser();
  if (!user) redirect("/");

  const trending = await prisma.analyticsTrendingCard.findMany({
    orderBy: { netChange: "desc" },
    take: 25,
    include: { card: true },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Trending Cards</h1>
        <p className="text-sm text-muted-foreground">
          Ranked by net additions across all decks (added − removed), built from Kafka events
          consumed by the analytics-consumer service.
        </p>
      </div>

      {trending.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No trending data yet — add or remove some cards from a deck to see activity here.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {trending.map((entry, index) => (
            <div key={entry.id} className="flex items-center gap-3 rounded-md border p-2">
              <span className="w-6 text-center text-sm font-medium text-muted-foreground">
                {index + 1}
              </span>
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
                  +{entry.timesAdded} / −{entry.timesRemoved}
                </p>
              </div>
              <Badge variant={entry.netChange >= 0 ? "secondary" : "destructive"}>
                {entry.netChange >= 0 ? "+" : ""}
                {entry.netChange}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
