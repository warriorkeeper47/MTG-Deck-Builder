const SCRYFALL_API_BASE = process.env.SCRYFALL_API_BASE ?? "https://api.scryfall.com";

// Scryfall asks API consumers to identify themselves — see https://scryfall.com/docs/api
const REQUEST_HEADERS = {
  "User-Agent": "MTG-Deck-Builder/1.0 (github.com/warriorkeeper47/MTG-Deck-Builder)",
  Accept: "application/json",
};

export interface ScryfallCard {
  id: string;
  name: string;
  set: string;
  mana_cost?: string;
  type_line?: string;
  oracle_text?: string;
  image_uris?: {
    small?: string;
    normal?: string;
    large?: string;
  };
  prices: {
    usd: string | null;
    usd_foil: string | null;
  };
}

export interface ScryfallSearchResult {
  object: "list";
  total_cards: number;
  has_more: boolean;
  next_page?: string;
  data: ScryfallCard[];
}

export class ScryfallError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "ScryfallError";
  }
}

export async function searchCards(query: string): Promise<ScryfallSearchResult> {
  const url = `${SCRYFALL_API_BASE}/cards/search?q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: REQUEST_HEADERS });

  if (!res.ok) {
    if (res.status === 404) {
      return { object: "list", total_cards: 0, has_more: false, data: [] };
    }
    throw new ScryfallError(`Scryfall search failed: ${res.statusText}`, res.status);
  }

  return (await res.json()) as ScryfallSearchResult;
}

export async function getCardById(scryfallId: string): Promise<ScryfallCard> {
  const url = `${SCRYFALL_API_BASE}/cards/${scryfallId}`;
  const res = await fetch(url, { headers: REQUEST_HEADERS });

  if (!res.ok) {
    throw new ScryfallError(`Scryfall card lookup failed: ${res.statusText}`, res.status);
  }

  return (await res.json()) as ScryfallCard;
}
