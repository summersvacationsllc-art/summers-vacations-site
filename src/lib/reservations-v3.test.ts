import assert from "node:assert/strict";
import test from "node:test";
import {
  createGuestRateLimiter,
  guestByIdPath,
  loadGuestProfiles,
  localizedDate,
  optionalConfirmationCode,
  parseReservation,
  searchReservations,
} from "./reservations-v3";

const RES_A = "aaaaaaaaaaaaaaaaaaaaaaaa";
const RES_B = "bbbbbbbbbbbbbbbbbbbbbbbb";
const LISTING = "cccccccccccccccccccccccc";
const OTHER = "dddddddddddddddddddddddd";

function stay(listingId: string, checkIn = "2026-12-20", checkOut = "2026-12-22") {
  return {
    listingId,
    guestsCount: 2,
    numberOfGuests: { numberOfAdults: 2, numberOfChildren: 0, numberOfInfants: 0, numberOfPets: 0 },
    checkInDateLocalized: checkIn,
    checkOutDateLocalized: checkOut,
  };
}

function reservation(overrides: Record<string, unknown> = {}) {
  return {
    reservationId: RES_A,
    status: "confirmed",
    guestId: "eeeeeeeeeeeeeeeeeeeeeeee",
    checkInDateLocalized: "2026-12-20",
    checkOutDateLocalized: "2026-12-22",
    stay: [stay(LISTING)],
    ...overrides,
  };
}

test("a missing confirmationCode does not throw and the id is reservationId", () => {
  assert.equal(optionalConfirmationCode(undefined), null);
  assert.equal(optionalConfirmationCode(null), null);
  assert.equal(optionalConfirmationCode(""), null);
  assert.equal(optionalConfirmationCode({ code: "GY-x" }), null);
  assert.doesNotThrow(() => parseReservation(reservation()));
  const inquiry = parseReservation(reservation({ status: "inquiry", confirmationCode: undefined }));
  assert.ok(inquiry);
  assert.equal(inquiry?.confirmationCode, null);
  assert.equal(inquiry?.reservationId, RES_A);
  assert.equal(inquiry?.listingId, LISTING);
  assert.equal(inquiry?.stays[0]?.listingId, LISTING);
  assert.equal(inquiry?.stays[0]?.guestsCount, 2);
  const blank = parseReservation(reservation({ confirmationCode: null }));
  assert.equal(blank?.confirmationCode, null);
  const legacy = parseReservation({
    _id: RES_B,
    listingId: LISTING,
    confirmationCode: "GY-legacy",
    status: "confirmed",
  });
  assert.equal(legacy, null);
  const fromStay = parseReservation(reservation({
    _id: RES_B,
    listingId: OTHER,
    confirmationCode: " GY-ok ",
  }));
  assert.equal(fromStay?.reservationId, RES_A);
  assert.equal(fromStay?.confirmationCode, "GY-ok");
  assert.equal(fromStay?.listingId, LISTING);
  assert.notEqual(fromStay?.listingId, OTHER);
});

test("localized check-in dates stay on the calendar day", () => {
  assert.equal(localizedDate("2026-01-15", "2026-01-15T05:00:00.000Z"), "2026-01-15");
  assert.equal(localizedDate(undefined, "2026-01-15"), "2026-01-15");
  assert.equal(localizedDate(undefined, "2026-01-15T05:00:00.000Z"), "2026-01-14");
});

test("search pages on pagination.hasMore and reads stay listingId", async () => {
  const calls: string[] = [];
  const pageOne = Array.from({ length: 100 }, (_, i) => reservation({
    reservationId: i.toString(16).padStart(24, "b"),
    confirmationCode: i === 0 ? undefined : `GY-${i}`,
    stay: [stay(i === 3 ? LISTING : OTHER)],
  }));
  const fetchPage = async (path: string) => {
    calls.push(path);
    const skip = Number(new URL(path, "https://open-api.guesty.com").searchParams.get("skip"));
    if (skip === 0) {
      return { results: pageOne, pagination: { skip: 0, limit: 100, hasMore: true } };
    }
    return {
      results: [reservation({
        reservationId: RES_B,
        confirmationCode: "GY-page-2",
        stay: [stay(LISTING, "2026-12-23", "2026-12-25")],
      })],
      pagination: { skip, limit: 100, hasMore: false },
    };
  };
  const rows = await searchReservations(fetchPage, {
    checkOutGte: "2026-12-14",
    checkInLte: "2028-06-18",
    sort: "checkIn",
    limit: 100,
    maxPages: 10,
  });
  assert.equal(calls.length, 2);
  assert.match(calls[0], /^\/v1\/reservations-v3\/search\?/);
  assert.equal(calls.some((path) => path.startsWith("/v1/reservations?")), false);
  assert.match(calls[0], /skip=0/);
  assert.match(calls[0], /limit=100/);
  assert.match(calls[0], /sort=checkIn/);
  assert.match(calls[0], /filter\[checkOut\]\[gte\]=2026-12-14/);
  assert.match(calls[0], /filter\[checkIn\]\[lte\]=2028-06-18/);
  assert.equal(calls[0].includes("T00:00:00"), false);
  assert.match(calls[1], /skip=100/);
  assert.equal(rows.length, 101);
  assert.equal(rows[0]?.confirmationCode, null);
  assert.equal(rows[0]?.reservationId, "0".padStart(24, "b"));
  assert.equal(rows[3]?.listingId, LISTING);
  assert.equal(rows[3]?.stays[0]?.listingId, LISTING);
  assert.equal(rows[100]?.reservationId, RES_B);
  assert.equal(rows[100]?.confirmationCode, "GY-page-2");
  assert.equal(rows[100]?.stays[0]?.listingId, LISTING);
});

test("guest names are cached per request and stay inside 15/s and 120/min", async () => {
  const seen: string[] = [];
  const fetchGuest = async (path: string) => {
    seen.push(path);
    return { firstName: "Ada", fullName: "Ada Lovelace", phone: "+15551234567", phones: ["+15550000000"] };
  };
  const once = await loadGuestProfiles(["guest-1", "guest-1"], fetchGuest, async () => {});
  assert.equal(seen.length, 1);
  assert.equal(seen[0], guestByIdPath("guest-1"));
  assert.match(seen[0], /^\/v1\/guests-crud\/guest-1\?fields=/);
  assert.match(seen[0], /firstName/);
  assert.equal(once.get("guest-1")?.firstName, "Ada");
  assert.deepEqual(once.get("guest-1")?.phones, ["+15551234567", "+15550000000"]);

  let now = 0;
  const sleeps: number[] = [];
  const limit = createGuestRateLimiter(
    () => now,
    async (ms) => {
      sleeps.push(ms);
      now += ms;
    },
  );
  const ids = Array.from({ length: 121 }, (_, i) => `g${i.toString(16).padStart(8, "0")}`);
  let calls = 0;
  await loadGuestProfiles(ids, async () => {
    calls += 1;
    return { firstName: "Bea", fullName: "Bea Example" };
  }, limit);
  assert.equal(calls, 121);
  assert.ok(sleeps.some((ms) => ms >= 1000 && ms < 60_000));
  assert.ok(sleeps.some((ms) => ms >= 50_000));
});
