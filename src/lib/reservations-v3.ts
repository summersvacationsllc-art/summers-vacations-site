/**
 * Guesty GET /v1/reservations-v3/search.
 *
 * Replaces the legacy GET /v1/reservations list. Confirmed against
 * https://open-api-docs.guesty.com/docs/reservation-migration and
 * https://open-api-docs.guesty.com/reference/reservationsopenapicontroller_searchreservations
 *
 * Filters use bracket notation. checkIn and checkOut compare localized
 * YYYY-MM-DD dates (checkInDateLocalized / checkOutDateLocalized), not ISO
 * datetimes. The result id is reservationId. listingId, guestsCount, and
 * numberOfGuests are on each stay[] segment. confirmationCode is absent on
 * inquiries. Paging is skip/limit (max 100) plus pagination.hasMore.
 * There is no count and no embedded guest; only guestId.
 *
 * Guest names come from Get guest by id, which the reference documents as
 * GET /v1/guests-crud/{guestId}?fields=... (`fields` is required):
 * https://open-api-docs.guesty.com/reference/guestsopenapicontroller_getguest
 */
import { todayCT } from "./live-report-json";

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const RES_ID = /^[0-9a-f]{24}$/i;
const GUEST_PER_SECOND = 15;
const GUEST_PER_MINUTE = 120;

export const RESERVATION_SEARCH_MAX_LIMIT = 100;

export type GuestCounts = {
  numberOfAdults: number | null;
  numberOfChildren: number | null;
  numberOfInfants: number | null;
  numberOfPets: number | null;
};

export type ParsedStay = {
  listingId: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number | null;
  numberOfGuests: GuestCounts | null;
};

export type ParsedReservation = {
  reservationId: string;
  /** Null when Guesty omits it (inquiries) or sends a non-string. */
  confirmationCode: string | null;
  status: string;
  guestId: string | null;
  checkIn: string;
  checkOut: string;
  /** listingId of the first stay segment. */
  listingId: string;
  stays: ParsedStay[];
  /** Null when the search row did not include customFields. */
  customFields: unknown[] | null;
};

export type ReservationSearchQuery = {
  checkOutGte?: string;
  checkInLte?: string;
  listingId?: string;
  sort?: string;
  limit?: number;
  maxPages?: number;
};

export type GuestName = {
  firstName: string;
  fullName: string;
  phones: string[];
};

function clampLimit(limit: number | undefined): number {
  const n = limit ?? RESERVATION_SEARCH_MAX_LIMIT;
  if (!Number.isFinite(n)) return RESERVATION_SEARCH_MAX_LIMIT;
  return Math.min(RESERVATION_SEARCH_MAX_LIMIT, Math.max(1, Math.floor(n)));
}

/** Localized YYYY-MM-DD. A date-only string is kept as-is; an ISO datetime is the Chicago calendar date. */
export function localizedDate(primary: unknown, isoFallback: unknown): string {
  if (typeof primary === "string" && YMD.test(primary)) return primary;
  if (typeof isoFallback === "string" && YMD.test(isoFallback)) return isoFallback;
  if (typeof isoFallback !== "string") return "";
  const t = Date.parse(isoFallback);
  if (!Number.isFinite(t)) return "";
  return todayCT(new Date(t));
}

function text(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    const s = text(value);
    if (s) return s;
  }
  return "";
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Missing, blank, or non-string confirmation codes become null. Never throws. */
export function optionalConfirmationCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function parseCounts(raw: unknown): GuestCounts | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  return {
    numberOfAdults: finiteNumber(o.numberOfAdults),
    numberOfChildren: finiteNumber(o.numberOfChildren),
    numberOfInfants: finiteNumber(o.numberOfInfants),
    numberOfPets: finiteNumber(o.numberOfPets),
  };
}

function parseStay(raw: unknown): ParsedStay | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  const listingId = firstText(s.listingId, s.unitId, s.unitTypeId);
  const checkIn = localizedDate(s.checkInDateLocalized, s.checkIn);
  const checkOut = localizedDate(s.checkOutDateLocalized, s.checkOut);
  if (!listingId && !checkIn && !checkOut) return null;
  return {
    listingId,
    checkIn,
    checkOut,
    guestsCount: finiteNumber(s.guestsCount),
    numberOfGuests: parseCounts(s.numberOfGuests),
  };
}

export function parseReservation(raw: unknown): ParsedReservation | null {
  try {
    if (!raw || typeof raw !== "object") return null;
    const r = raw as Record<string, unknown>;
    const reservationId = text(r.reservationId);
    if (!RES_ID.test(reservationId)) return null;
    const stays = Array.isArray(r.stay) ? r.stay.map(parseStay).filter((s): s is ParsedStay => !!s) : [];
    return {
      reservationId,
      confirmationCode: optionalConfirmationCode(r.confirmationCode),
      status: text(r.status),
      guestId: text(r.guestId) || null,
      checkIn: localizedDate(r.checkInDateLocalized, r.checkIn),
      checkOut: localizedDate(r.checkOutDateLocalized, r.checkOut),
      listingId: stays[0]?.listingId ?? "",
      stays,
      customFields: Array.isArray(r.customFields) ? r.customFields : null,
    };
  } catch {
    return null;
  }
}

export function readSearchPage(body: unknown): { results: ParsedReservation[]; hasMore: boolean; returned: number } {
  if (!body || typeof body !== "object") return { results: [], hasMore: false, returned: 0 };
  const record = body as Record<string, unknown>;
  const rawResults = Array.isArray(record.results) ? record.results : [];
  const results: ParsedReservation[] = [];
  for (const item of rawResults) {
    const parsed = parseReservation(item);
    if (parsed) results.push(parsed);
  }
  const pagination = record.pagination;
  const hasMore = !!pagination && typeof pagination === "object" && (pagination as Record<string, unknown>).hasMore === true;
  return { results, hasMore, returned: rawResults.length };
}

export function reservationSearchPath(query: ReservationSearchQuery & { skip: number }): string {
  const parts = [`limit=${clampLimit(query.limit)}`, `skip=${Math.max(0, query.skip)}`];
  if (query.sort) parts.push(`sort=${encodeURIComponent(query.sort)}`);
  if (query.listingId) parts.push(`filter[listingId]=${encodeURIComponent(query.listingId)}`);
  if (query.checkOutGte) parts.push(`filter[checkOut][gte]=${encodeURIComponent(query.checkOutGte)}`);
  if (query.checkInLte) parts.push(`filter[checkIn][lte]=${encodeURIComponent(query.checkInLte)}`);
  return `/v1/reservations-v3/search?${parts.join("&")}`;
}

/**
 * Page until pagination.hasMore is false. `fetchPage` is the HTTP GET
 * (tests pass a mock). A null body is a failed read. Rows without a
 * reservationId are skipped and do not stop the scan.
 */
export async function searchReservations(
  fetchPage: (path: string) => Promise<unknown>,
  query: ReservationSearchQuery,
  limitReads: () => Promise<void> = async () => {},
): Promise<ParsedReservation[]> {
  const limit = clampLimit(query.limit);
  const maxPages = query.maxPages ?? 10;
  const rows: ParsedReservation[] = [];
  let skip = 0;
  for (let page = 0; page < maxPages; page++) {
    await limitReads();
    const body = await fetchPage(reservationSearchPath({ ...query, limit, skip }));
    if (body == null) throw new Error("empty reservation search");
    const parsed = readSearchPage(body);
    rows.push(...parsed.results);
    skip += parsed.returned;
    if (!parsed.hasMore || parsed.returned === 0) break;
  }
  return rows;
}

export function emptyGuest(): GuestName {
  return { firstName: "", fullName: "", phones: [] };
}

function onePhone(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!value || typeof value !== "object") return null;
  const o = value as Record<string, unknown>;
  const nested = o.number ?? o.phone;
  return typeof nested === "string" && nested.trim() ? nested.trim() : null;
}

export function parseGuest(body: unknown): GuestName {
  if (!body || typeof body !== "object") return emptyGuest();
  const g = body as Record<string, unknown>;
  const phones: string[] = [];
  const main = onePhone(g.phone);
  if (main) phones.push(main);
  if (Array.isArray(g.phones)) {
    for (const item of g.phones) {
      const phone = onePhone(item);
      if (phone) phones.push(phone);
    }
  }
  return {
    firstName: typeof g.firstName === "string" ? g.firstName : "",
    fullName: typeof g.fullName === "string" ? g.fullName : "",
    phones,
  };
}

/** Documented Get guest by id. `fields` is required. */
export function guestByIdPath(guestId: string): string {
  const fields = encodeURIComponent("firstName fullName phone phones");
  return `/v1/guests-crud/${encodeURIComponent(guestId)}?fields=${fields}`;
}

export function createGuestRateLimiter(
  now: () => number = Date.now,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): () => Promise<void> {
  const second: number[] = [];
  const minute: number[] = [];
  let chain = Promise.resolve();
  const acquire = async () => {
    for (;;) {
      const t = now();
      while (second.length > 0 && t - second[0] >= 1000) second.shift();
      while (minute.length > 0 && t - minute[0] >= 60_000) minute.shift();
      if (second.length < GUEST_PER_SECOND && minute.length < GUEST_PER_MINUTE) {
        second.push(t);
        minute.push(t);
        return;
      }
      const waitSecond = second.length >= GUEST_PER_SECOND ? Math.max(1, 1000 - (t - second[0])) : 0;
      const waitMinute = minute.length >= GUEST_PER_MINUTE ? Math.max(1, 60_000 - (t - minute[0])) : 0;
      await sleep(Math.max(waitSecond, waitMinute));
    }
  };
  return () => {
    const run = chain.then(acquire, acquire);
    chain = run.then(() => undefined, () => undefined);
    return run;
  };
}

/**
 * Shared pace for Guesty reads on this instance.
 * Open API limits are 15/second, 120/minute, and 5,000/hour, across every token.
 */
export const limitGuestyReads = createGuestRateLimiter();

/**
 * One guest profile per id for this call. Later ids reuse the map and do not
 * fetch again. A failed read is cached empty so confirmation-code matching
 * can continue.
 */
export async function loadGuestProfiles(
  guestIds: Iterable<string>,
  fetchGuest: (path: string) => Promise<unknown>,
  limit: () => Promise<void> = limitGuestyReads,
): Promise<Map<string, GuestName>> {
  const cache = new Map<string, GuestName>();
  for (const guestId of guestIds) {
    if (!guestId || cache.has(guestId)) continue;
    await limit();
    try {
      cache.set(guestId, parseGuest(await fetchGuest(guestByIdPath(guestId))));
    } catch {
      cache.set(guestId, emptyGuest());
    }
  }
  return cache;
}
