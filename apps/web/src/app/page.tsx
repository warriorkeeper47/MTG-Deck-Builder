import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/require-user";
import { redirect } from "next/navigation";

export default async function Home() {
  const user = await requireUser();
  if (user) redirect("/decks");

  return (
    <div className="flex flex-col items-center gap-6 py-24 text-center">
      <h1 className="text-4xl font-bold tracking-tight">MTG Deck Builder</h1>
      <p className="max-w-md text-muted-foreground">
        Search cards, build decks, track your collection, and see what&apos;s trending across
        the community.
      </p>
      <Button size="lg" render={<Link href="/decks" />}>
        Get started
      </Button>
    </div>
  );
}
