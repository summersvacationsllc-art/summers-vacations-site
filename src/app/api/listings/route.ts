import { NextResponse } from "next/server";
import { fetchGuestyListings } from "@/lib/guesty";
import { guidebooks } from "@/data/guidebooks";
import { PROPERTIES, type PropertyCard } from "@/lib/site";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function propertySlug(title: string, nickname: string): string {
  const titleLower = title.toLowerCase().trim();
  const nickLower = nickname.toLowerCase().trim();
  const byProp = PROPERTIES.find((p) => {
    const n = p.name.toLowerCase();
    const aliases = (p.guestyAliases || []).map((a) => a.toLowerCase().trim());
    return (
      n === titleLower ||
      n === nickLower ||
      p.slug === slugify(title) ||
      p.slug === slugify(nickname) ||
      aliases.includes(titleLower) ||
      aliases.includes(nickLower)
    );
  });
  return byProp?.slug || "";
}

/**
 * Homepage cards key off PROPERTIES.slug. A guidebook can use a different
 * slug (the-whistle-stop vs whistle-stop). When the guidebook slug is not a
 * property key, keep the property slug so the home still links to /property/whistle-stop.
 * Guidebook slugs that already match a property are unchanged.
 */
function listingSlug(guidebookSlug: string, title: string, nickname: string): string {
  if (PROPERTIES.some((p) => p.slug === guidebookSlug)) return guidebookSlug;
  return propertySlug(title, nickname) || guidebookSlug;
}

function resolveSlug(guestyId: string, title: string, nickname: string): string {
  const byId = Object.values(guidebooks).find((gb) => gb.guestyListingId === guestyId);
  if (byId) return listingSlug(byId.slug, title, nickname);

  const titleLower = title.toLowerCase().trim();
  const nickLower = nickname.toLowerCase().trim();
  const byName = Object.values(guidebooks).find((gb) => {
    const n = gb.name.toLowerCase();
    const s = gb.shortName.toLowerCase();
    return n === titleLower || n === nickLower || s === titleLower || s === nickLower;
  });
  if (byName) return listingSlug(byName.slug, title, nickname);

  return propertySlug(title, nickname) || slugify(nickname || title) || guestyId;
}

export type ListingCard = {
  guesty_id: string;
  name: string;
  nickname: string;
  accommodates: number;
  sleeps: string;
  slug: string;
  photo: string | null;
  photos: string[];
  tag?: string;
  beds?: string;
  area?: string;
  blurb?: string;
  badge?: string;
  bookUrl?: string;
};

function fromCard(p: PropertyCard, guestyId = ""): ListingCard {
  return {
    guesty_id: guestyId,
    name: p.name,
    nickname: p.name,
    accommodates: Number(String(p.sleeps).replace(/[^\d]/g, "")) || 0,
    sleeps: p.sleeps,
    slug: p.slug,
    photo: p.photo,
    photos: p.photo ? [p.photo] : [],
    tag: p.tag,
    beds: p.beds,
    area: p.area,
    blurb: p.blurb,
    badge: p.badge,
    bookUrl: p.bookUrl,
  };
}

function staticListings(): ListingCard[] {
  return PROPERTIES.map((p) => {
    const gb = Object.values(guidebooks).find((g) => g.slug === p.slug);
    return fromCard(p, gb?.guestyListingId || "");
  });
}

let cache: { at: number; listings: ListingCard[] } | null = null;
const CACHE_MS = 30 * 60 * 1000;

/** GET /api/listings — Guesty when it works; static cards on 429 / outage. */
export async function GET() {
  if (cache && Date.now() - cache.at < CACHE_MS) {
    return NextResponse.json({ ok: true, listings: cache.listings, source: "cache" });
  }

  try {
    const listings = await fetchGuestyListings();
    const cards: ListingCard[] = listings
      .filter((listing) => listing.guesty_id)
      .map((listing) => {
        const slug = resolveSlug(listing.guesty_id, listing.title, listing.nickname);
        const hardcoded = PROPERTIES.find((p) => p.slug === slug);
        // Hideaway: Guesty title is the long marketing name; the home card uses
        // the shorter curated name so the grid title does not wrap 2–3 lines.
        const name =
          slug === "remodeled-condo" && hardcoded?.name
            ? hardcoded.name
            : listing.title || listing.nickname || hardcoded?.name || "Untitled";
        const sleeps = listing.accommodates > 0 ? String(listing.accommodates) : hardcoded?.sleeps || "?";
        return {
          guesty_id: listing.guesty_id,
          name,
          nickname: listing.nickname,
          accommodates: listing.accommodates,
          sleeps,
          slug,
          photo: hardcoded?.photo || null,
          photos: hardcoded?.photo ? [hardcoded.photo] : [],
          tag: hardcoded?.tag,
          beds: hardcoded?.beds,
          area: hardcoded?.area,
          blurb: hardcoded?.blurb,
          badge: hardcoded?.badge,
          bookUrl: hardcoded?.bookUrl,
        };
      });

    // One card per home: Guesty can hold two listings for the same house
    // (e.g. "Indian Point" + "Branson Family Haven"); keep the one with a photo.
    const bySlug = new Map<string, ListingCard>();
    for (const c of cards) {
      const prev = bySlug.get(c.slug);
      if (!prev || (!prev.photo && c.photo)) bySlug.set(c.slug, c);
    }
    cards.splice(0, cards.length, ...bySlug.values());

    // Homes with a site page that aren't in Guesty yet still get a homepage card.
    const missing = staticListings().filter((s) => !cards.some((c) => c.slug === s.slug));
    const valid = cards.length ? [...cards, ...missing] : staticListings();
    cache = { at: Date.now(), listings: valid };
    return NextResponse.json({ ok: true, listings: valid, source: "guesty" });
  } catch (e) {
    const fallback = cache?.listings?.length ? cache.listings : staticListings();
    return NextResponse.json({
      ok: true,
      listings: fallback,
      source: cache ? "cache" : "static",
      note: e instanceof Error ? e.message : "Guesty unavailable",
    });
  }
}
