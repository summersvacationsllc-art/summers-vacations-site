/**
 * Server-only, read-only Guesty lookup for the test guidebook.
 * Resolves ?t=<token> to one reservation on this page's unit, then (only inside
 * the door-code window) GETs /v1/guest-code. The code is returned to the caller
 * and nowhere else: not logged, not stored, not cached.
 *
 * Does not import the token-write job. Does not PUT, POST, or PATCH.
 */
import { guestyGetOptional } from "@/lib/guesty";
import { todayCT } from "@/lib/live-report-json";
import { limitGuestyReads, searchReservations } from "@/lib/reservations-v3";
import { readRusticReservationRows, readTokenFieldId, tokensEqual, type MintRow } from "./token-job";
import { codePhase, pickGuestCode, type CodePhase } from "./display";
import type { TestUnit } from "./units";

const DEAD = new Set([
  "canceled",
  "cancelled",
  "declined",
  "expired",
  "inquiry",
  "closed",
  "awaiting_payment_canceled",
]);

const RES_ID = /^[0-9a-f]{24}$/i;

export type ResolvedStay = {
  reservationId: string;
  checkIn: string;
  checkOut: string;
  phase: CodePhase;
  /** Present only inside the window, and only when a single GUEST code came back. */
  code: string | null;
  lookupFailed: boolean;
};

export type LookupResult =
  | { kind: "none" }
  | { kind: "guesty-error" }
  | { kind: "stay"; stay: ResolvedStay };

type Row = {
  id: string;
  listingId: string;
  checkIn: string;
  checkOut: string;
  fields: { fieldId: string; value: string }[];
  fieldsLoaded: boolean;
};

function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function readFields(raw: unknown): { fieldId: string; value: string }[] {
  if (!Array.isArray(raw)) return [];
  const out: { fieldId: string; value: string }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const fieldId = String(o.fieldId ?? "");
    if (!fieldId || o.value == null) continue;
    out.push({ fieldId, value: String(o.value) });
  }
  return out;
}

function rowMatches(row: Row, token: string, fieldId: string): boolean {
  for (const field of row.fields) {
    if (field.fieldId !== fieldId) continue;
    if (field.value.length === token.length && tokensEqual(field.value, token)) return true;
  }
  return false;
}

async function listRows(listingId: string): Promise<Row[]> {
  const today = todayCT();
  const parsed = await searchReservations(async (path) => {
    const json = await guestyGetOptional(path);
    if (!json) throw new Error("empty reservation list");
    return json;
  }, {
    checkOutGte: addDays(today, -3),
    checkInLte: addDays(today, 400),
    sort: "checkIn",
    limit: 100,
    maxPages: 8,
  }, limitGuestyReads);
  const rows: Row[] = [];
  for (const r of parsed) {
    if (DEAD.has(r.status.toLowerCase())) continue;
    const stay = r.stays.find((segment) => segment.listingId === listingId);
    if (!stay || !RES_ID.test(r.reservationId)) continue;
    const checkIn = stay.checkIn || r.checkIn;
    const checkOut = stay.checkOut || r.checkOut;
    if (!checkIn || !checkOut || checkOut <= checkIn) continue;
    const fieldsLoaded = r.customFields != null;
    rows.push({
      id: r.reservationId,
      listingId: stay.listingId,
      checkIn,
      checkOut,
      fields: fieldsLoaded ? readFields(r.customFields) : [],
      fieldsLoaded,
    });
  }
  return rows;
}

async function ensureFields(row: Row, fieldId: string): Promise<void> {
  if (row.fieldsLoaded && row.fields.some((field) => field.fieldId === fieldId)) return;
  // Same resource the mint PUT writes, so a token saved moments ago is visible
  // even when the reservation list has not echoed customFields yet.
  await limitGuestyReads();
  const json = await guestyGetOptional(`/v1/reservations-v3/${row.id}/custom-fields`);
  const fresh = readFields(json?.customFields ?? json);
  const rest = row.fields.filter((field) => field.fieldId !== fieldId);
  row.fields = [...rest, ...fresh.filter((field) => field.fieldId === fieldId)];
  row.fieldsLoaded = true;
}

async function guestCode(reservationId: string): Promise<string | null> {
  await limitGuestyReads();
  const json = await guestyGetOptional(
    `/v1/guest-code?reservationId=${encodeURIComponent(reservationId)}`,
  );
  return json ? pickGuestCode(json) : null;
}

/**
 * `none` = token is not this unit's stay (show the ordinary guidebook).
 * `guesty-error` = the read failed before we could decide (safe sentence, no code).
 * `stay` = one reservation on this unit. `lookupFailed` means the code itself
 * could not be read; the dates are still the reservation's dates.
 */
export async function lookupStay(
  unit: TestUnit,
  token: string,
  now = Date.now(),
  options?: { includeCode?: boolean },
): Promise<LookupResult> {
  const fieldId = readTokenFieldId();
  if (!fieldId) return { kind: "none" };
  if (!process.env.GUESTY_CLIENT_ID || !process.env.GUESTY_CLIENT_SECRET) {
    console.log("guidebook-test: guesty credentials unavailable");
    return { kind: "guesty-error" };
  }
  let rows: Row[];
  try {
    rows = await listRows(unit.listingId);
  } catch (e) {
    console.log("guidebook-test: reservation read failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    return { kind: "guesty-error" };
  }

  const hits: Row[] = [];
  try {
    for (const row of rows) {
      if (row.listingId !== unit.listingId) continue;
      await ensureFields(row, fieldId);
      if (rowMatches(row, token, fieldId)) hits.push(row);
    }
  } catch (e) {
    console.log("guidebook-test: custom-field read failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    return { kind: "guesty-error" };
  }

  console.log(`guidebook-test: scanned=${rows.length} matched=${hits.length}`);
  if (hits.length !== 1) return { kind: "none" };

  const hit = hits[0];
  if (hit.listingId !== unit.listingId) return { kind: "none" };
  const phase = codePhase(hit.checkIn, hit.checkOut, now);
  if (!phase) return { kind: "none" };

  if (phase !== "window" || options?.includeCode === false) {
    return {
      kind: "stay",
      stay: { reservationId: hit.id, checkIn: hit.checkIn, checkOut: hit.checkOut, phase, code: null, lookupFailed: false },
    };
  }

  try {
    const code = await guestCode(hit.id);
    console.log(`guidebook-test: code-lookup ${code ? "ok" : "empty"}`);
    return {
      kind: "stay",
      stay: {
        reservationId: hit.id,
        checkIn: hit.checkIn,
        checkOut: hit.checkOut,
        phase,
        code,
        lookupFailed: !code,
      },
    };
  } catch (e) {
    console.log("guidebook-test: guest-code read failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    return {
      kind: "stay",
      stay: { reservationId: hit.id, checkIn: hit.checkIn, checkOut: hit.checkOut, phase, code: null, lookupFailed: true },
    };
  }
}

export type VerifyCounts = { tokensFound: number; resolved: number; failed: number };

/**
 * For each confirmed Rustic stay that still has a checkout today or later and
 * already has a token, run the same token-to-reservation lookup the page uses.
 * Counts only. The token is not returned or logged. No Guesty writes.
 */
export async function verifyRusticGuidebookTokens(options?: {
  rows?: MintRow[];
  today?: string;
  now?: number;
  lookup?: (token: string) => Promise<LookupResult>;
}): Promise<VerifyCounts> {
  const unit = { slug: "rustic-ozark-retreat", place: "Building 9, Unit 7", listingId: "68eeb5866f48330013c65a7a" };
  let rows = options?.rows;
  let today = options?.today;
  if (!rows || !today) {
    const loaded = await readRusticReservationRows();
    if (!loaded.ok) return { tokensFound: 0, resolved: 0, failed: 1 };
    rows = loaded.rows;
    today = loaded.today;
  }
  const lookup = options?.lookup ?? ((token: string) => lookupStay(unit, token, options?.now ?? Date.now(), { includeCode: false }));
  let tokensFound = 0;
  let resolved = 0;
  let failed = 0;
  for (const row of rows) {
    if (row.listingId !== unit.listingId) continue;
    if (row.status.toLowerCase() !== "confirmed") continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.checkOut) || row.checkOut < today) continue;
    if (row.fieldValue === "unreadable") {
      failed += 1;
      continue;
    }
    if (!row.fieldValue || !row.fieldValue.trim()) continue;
    tokensFound += 1;
    try {
      const found = await lookup(row.fieldValue);
      if (found.kind === "stay" && found.stay.reservationId === row.id) resolved += 1;
      else failed += 1;
    } catch {
      failed += 1;
    }
  }
  return { tokensFound, resolved, failed };
}
