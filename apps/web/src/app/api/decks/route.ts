import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@mtg/db";
import { requireUser } from "@/lib/require-user";

export async function GET() {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const decks = await prisma.deck.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { cards: true } } },
  });

  return NextResponse.json({ decks });
}

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { name, format, description } = body;

  if (!name || typeof name !== "string") {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const deck = await prisma.deck.create({
    data: {
      userId: user.id,
      name,
      format: format ?? "commander",
      description,
    },
  });

  return NextResponse.json({ deck }, { status: 201 });
}
