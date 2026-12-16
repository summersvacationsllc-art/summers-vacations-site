/**
 * Server-only: find ONE guest's stay dates for the guidebook page.
 *
 * Data source: Guesty Open API GET /v1/reservations-v3/search (existing GUESTY_CLIENT_ID/SECRET),
 * because the daily guest sync (guest-today.json) only covers today's in-house
 * guests, while guidebook links go out at booking and 3 days before arrival.
 *
 * Returns only {checkin, checkout} for a single unambiguous match. Never returns
 * names, phones, emails or other reservations.
 */
import { guestyGet, guestySend } from "@/lib/guesty";
import { guidebooks, getGuidebook } from "@/data/guidebooks";
import { PROPERTIES } from "@/lib/site";
import { todayCT } from "@/lib/live-report-json";
import { limitGuestyReads, loadGuestProfiles, searchReservations, type ParsedReservation } from "@/lib/reservations-v3";

type Res = {
  slug: string | null;
  checkin: string;
  checkout: string;
  conf: string[];
  phoneLast4: string[];
  first: string;
};

const DEAD = new Set(["canceled", "cancelled", "declined", "expired", "inquiry", "closed", "awaiting_payment_canceled"]);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const CACHE_MS = 5 * 60_000;
let cache: { at: number; rows: Res[] } | null = null;
let listingCache: { at: number; map: Map<string, string | null> } | null = null;

function slugify(t: string) {
  return t.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Guesty listing (id/title/nickname) -> guidebook slug, same rules as /api/listings. */
export function slugForListing(id: string, title: string, nickname: string): string | null {
  const byId = Object.values(guidebooks).find((gb) => gb.guestyListingId === id);
  if (byId) return byId.slug;
  for (const n of [nickname, title]) {
    if (!n) continue;
    const gb = getGuidebook(n.trim());
    if (gb) return gb.slug;
  }
  const t = title.toLowerCase().trim();
  const n = nickname.toLowerCase().trim();
  const prop = PROPERTIES.find((p) => {
    const aliases = (p.guestyAliases || []).map((a) => a.toLowerCase().trim());
    return p.name.toLowerCase() === t || p.name.toLowerCase() === n ||
      p.slug === slugify(title) || p.slug === slugify(nickname) || aliases.includes(t) || aliases.includes(n);
  });
  if (prop && guidebooks[prop.slug]) return prop.slug;
  const s = slugify(nickname || title);
  return guidebooks[s] ? s : null;
}

function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function last4(p: unknown): string | null {
  const digits = String(p ?? "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : null;
}

function firstToken(s: unknown): string {
  return String(s ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z\s'-]/g, "").trim().split(/[\s'-]+/)[0] || "";
}

async function listingSlugs(): Promise<Map<string, string | null>> {
  if (listingCache && Date.now() - listingCache.at < 6 * 3600_000) return listingCache.map;
  const map = new Map<string, string | null>();
  let skip = 0;
  for (let page = 0; page < 5; page++) {
    const json = await guestyGet(`/v1/listings?limit=100&skip=${skip}&fields=${encodeURIComponent("title nickname")}`);
    const results = (json.results as Record<string, unknown>[]) || [];
    for (const r of results) {
      const id = String(r._id ?? r.id ?? "");
      if (id) map.set(id, slugForListing(id, String(r.title ?? ""), String(r.nickname ?? "")));
    }
    skip += 100;
    if (results.length < 100 || skip >= Number(json.count ?? 0)) break;
  }
  listingCache = { at: Date.now(), map };
  return map;
}

let loading: Promise<Res[]> | null = null;
function loadReservations(): Promise<Res[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return Promise.resolve(cache.rows);
  if (!loading) loading = fetchReservations().finally(() => { loading = null; });
  return loading;
}

async function guestByPath(path: string): Promise<unknown> {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) await limitGuestyReads();
    const res = await guestySend("GET", path);
    if (res.status === 429) {
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
      continue;
    }
    if (res.status < 200 || res.status >= 300) return null;
    return res.body;
  }
  return null;
}

function stayRows(r: ParsedReservation, slugs: Map<string, string | null>, first: string, phoneLast4: string[]): Res[] {
  const conf = [r.confirmationCode, r.reservationId].filter((c): c is string => !!c).map((c) => c.trim().toLowerCase());
  const segments = r.stays.length
    ? r.stays
    : [{ listingId: r.listingId, checkIn: r.checkIn, checkOut: r.checkOut }];
  const rows: Res[] = [];
  for (const stay of segments) {
    const ci = ISO.test(stay.checkIn) ? stay.checkIn : r.checkIn;
    const co = ISO.test(stay.checkOut) ? stay.checkOut : r.checkOut;
    if (!ISO.test(ci) || !ISO.test(co) || co <= ci) continue;
    rows.push({
      slug: slugs.get(stay.listingId) ?? null,
      checkin: ci,
      checkout: co,
      conf,
      phoneLast4,
      first,
    });
  }
  return rows;
}

async function fetchReservations(): Promise<Res[]> {
  const slugs = await listingSlugs();
  const today = todayCT();
  const parsed = await searchReservations((path) => guestyGet(path), {
    checkOutGte: addDays(today, -2),
    checkInLte: addDays(today, 550),
    sort: "checkIn",
    limit: 100,
    maxPages: 10,
  }, limitGuestyReads);
  const live = parsed.filter((r) => !DEAD.has(r.status.toLowerCase()));
  const guests = await loadGuestProfiles(
    live.flatMap((r) => (r.guestId ? [r.guestId] : [])),
    guestByPath,
  );
  const rows: Res[] = [];
  for (const r of live) {
    const guest = r.guestId ? guests.get(r.guestId) : undefined;
    const phones = (guest?.phones ?? [])
      .map((p) => last4(p))
      .filter((x): x is string => !!x);
    rows.push(...stayRows(r, slugs, firstToken(guest?.firstName || guest?.fullName), [...new Set(phones)]));
  }
  cache = { at: Date.now(), rows };
  // Diagnostics without guest data: counts per property only.
  const per: Record<string, number> = {};
  for (const r of rows) per[r.slug ?? "unmapped"] = (per[r.slug ?? "unmapped"] || 0) + 1;
  console.log("guidebook-stay: loaded", rows.length, "stays", JSON.stringify(per),
    "withPhone", rows.filter((r) => r.phoneLast4.length).length,
    "withName", rows.filter((r) => r.first).length,
    "listings", slugs.size,
    "upcoming", rows.filter((r) => r.checkin > today).length,
    "inHouse", rows.filter((r) => r.checkin <= today && r.checkout >= today).length);
  return rows;
}

export type StayQuery = { property: string; code?: string; name?: string; conf?: string };
export type StayMatch = { checkin: string; checkout: string };

export async function findGuidebookStay(q: StayQuery): Promise<StayMatch | null> {
  const gb = getGuidebook(q.property);
  if (!gb) return null;
  const code = ""; // door/phone-digit matching removed: codes are no longer accepted from links
  const conf = (q.conf || "").trim().toLowerCase();
  const name = firstToken(q.name);
  if (!conf && code.length < 4 && name.length < 2) return null;
  const rows = (await loadReservations()).filter((r) => r.slug === gb.slug);
  const byName = (list: Res[]) => (name ? list.filter((r) => r.first && r.first === name) : list);

  let hits: Res[] = [];
  if (conf) hits = byName(rows.filter((r) => r.conf.includes(conf)));
  // {{guest_access_code}} is made by Guesty Locks Manager, not stored on the
  // reservation: it is the last 4 digits of the booking phone (random when the
  // booking has no phone, which then falls back to conf/name or old behavior).
  if (!hits.length && code.length >= 4) hits = byName(rows.filter((r) => r.phoneLast4.includes(code.slice(-4))));
  // Name-only links (e.g. Scott's unit has no code param): property + first name, must be unique.
  if (!hits.length && !conf && code.length < 4 && name.length >= 2) {
    hits = byName(rows);
    if (hits.length !== 1) return null;
  }
  if (!hits.length) return null;
  // Ambiguous (door-code collision across different stays) -> no match.
  const keys = new Set(hits.map((h) => `${h.checkin}|${h.checkout}`));
  if (keys.size !== 1) return null;
  return { checkin: hits[0].checkin, checkout: hits[0].checkout };
}
