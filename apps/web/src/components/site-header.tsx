"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { signIn, signOut, useSession } from "@/lib/auth-client";

export function SiteHeader() {
  const { data: session, isPending } = useSession();

  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-semibold tracking-tight">
          MTG Deck Builder
        </Link>

        <nav className="flex items-center gap-4">
          {session?.user && (
            <>
              <Link href="/decks" className="text-sm text-muted-foreground hover:text-foreground">
                My Decks
              </Link>
              <Link
                href="/trending"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                Trending
              </Link>
            </>
          )}

          {isPending ? null : session?.user ? (
            <div className="flex items-center gap-3">
              <Avatar className="size-7">
                <AvatarImage src={session.user.image ?? undefined} alt={session.user.name} />
                <AvatarFallback>{session.user.name?.[0] ?? "?"}</AvatarFallback>
              </Avatar>
              <Button variant="outline" size="sm" onClick={() => signOut()}>
                Sign out
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => signIn.social({ provider: "discord", callbackURL: "/decks" })}>
              Sign in with Discord
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
