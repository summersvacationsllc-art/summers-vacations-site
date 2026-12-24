// Run: node --experimental-test-module-mocks --test scripts/tests/kiosk-doorbell.test.ts
// In-memory @vercel/blob stand-in + mock webhook receiver; nothing touches real stores or networks.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import * as nodeModule from "node:module";
import { mock, test, beforeEach } from "node:test";
import { pathToFileURL } from "node:url";

type Next = (spec: string, ctx: unknown) => unknown;
const { registerHooks } = nodeModule as unknown as {
  registerHooks: (hooks: { resolve: (spec: string, ctx: unknown, next: Next) => unknown }) => void;
};
const SRC = new URL("../../src/", import.meta.url);
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@/")) return next(new URL(spec.slice(2) + ".ts", SRC).href, ctx);
    if (spec === "next/server") return next("next/server.js", ctx);
    return next(spec, ctx);
  },
});

type Blob = { pathname: string; body: string; uploadedAt: Date };
const store = new Map<string, Blob>();

(mock as unknown as { module: (spec: string, opts: { exports: Record<string, unknown> }) => void }).module("@vercel/blob", {
  exports: {
    put: async (pathname: string, body: string) => {
      const prev = store.get(pathname);
      store.set(pathname, { pathname, body, uploadedAt: prev?.uploadedAt ?? new Date() });
      // keep uploadedAt as "now" on overwrite, like a real heartbeat write
      store.get(pathname)!.uploadedAt = new Date();
      return { pathname };
    },
    list: async ({ prefix }: { prefix: string }) => ({
      blobs: [...store.values()]
        .filter((b) => b.pathname.startsWith(prefix))
        .map((b) => ({ pathname: b.pathname, uploadedAt: b.uploadedAt })),
      hasMore: false,
    }),
    get: async (pathname: string) => {
      const b = store.get(pathname);
      if (!b) return null;
      return { statusCode: 200, stream: new Response(b.body).body };
    },
    del: async (paths: string[]) => {
      for (const p of paths) store.delete(p);
    },
  },
});

const db = (await import(new URL("lib/kiosk-doorbell.ts", SRC).href)) as typeof import("../../src/lib/kiosk-doorbell");
const { KIOSK_UNITS } = (await import(new URL("lib/kiosk-heartbeat.ts", SRC).href)) as typeof import("../../src/lib/kiosk-heartbeat");
const route = await import(pathToFileURL(new URL("app/api/cron/kiosk-doorbell/route.ts", SRC).pathname).href);

const MIN = 60_000;
// Noon CT on a winter day (18:00 UTC) = inside the 7 AM-10:30 PM alert window.
const T0 = new Date("2026-12-20T18:00:00Z");
const at = (minutes: number, base = T0) => new Date(base.getTime() + minutes * MIN);

/** Put a heartbeat record for a unit whose last beat was `ageMin` before `now`. */
function beat(unit: string, now: Date, ageMin: number) {
  const pathname = `kiosk-heartbeats/${unit}/dev-${unit}.json`;
  store.set(pathname, {
    pathname,
    uploadedAt: new Date(now.getTime() - ageMin * MIN),
    body: JSON.stringify({ unit, deviceId: `dev-${unit}`, battery: { level: 100, charging: true, src: "web" } }),
  });
}

const ages = new Map<string, number>();
/** Ages are "minutes since last beat" at the moment of the tick. */
function setAges(now: Date, overrides: Record<string, number> = {}) {
  for (const u of KIOSK_UNITS) {
    const a = overrides[u.slug] ?? ages.get(u.slug) ?? 2;
    beat(u.slug, now, a);
  }
}

type Call = { url: string; headers: Record<string, string>; body: string };
let calls: Call[] = [];
let respond = 200;
const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
  calls.push({ url: String(url), headers: init!.headers as Record<string, string>, body: String(init!.body) });
  return new Response("ok", { status: respond });
}) as typeof fetch;

beforeEach(() => {
  store.clear();
  ages.clear();
  calls = [];
  respond = 200;
  process.env.KIOSK_DOORBELL_WEBHOOK_URL = "https://webhook.example.test/routine";
  process.env.KIOSK_DOORBELL_WEBHOOK_BEARER = "test-bearer-key";
  process.env.KIOSK_DOORBELL_WEBHOOK_SECRET = "test-signing-secret";
  delete process.env.KIOSK_DOORBELL_OFFLINE_MINUTES;
  delete process.env.KIOSK_DOORBELL_ALERT_HOURS;
});

async function baseline(now = T0) {
  setAges(now);
  const r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(r.baseline, true);
  assert.equal(calls.length, 0, "baseline never alerts");
  return r;
}

test("default offline threshold matches the alert routine: more than 20 minutes", () => {
  assert.equal(db.offlineMinutes(), 20);
  assert.equal(db.observe({ neverSeen: false, ageMinutes: 20 }, 20), "online");
  assert.equal(db.observe({ neverSeen: false, ageMinutes: 20.5 }, 20), "offline");
  assert.equal(db.observe({ neverSeen: true, ageMinutes: null }, 20), "offline");
});

test("first run records a baseline (including already-dark units) and sends nothing", async () => {
  setAges(T0, { "double-condo": 5000, "silver-dollar-city-adventure-escape": 99999 });
  store.delete("kiosk-heartbeats/the-whistle-stop/dev-the-whistle-stop.json");
  const r = await db.runDoorbell({ now: T0, fetchImpl: fakeFetch });
  assert.equal(r.baseline, true);
  assert.equal(calls.length, 0);
  assert.equal(r.units.length, KIOSK_UNITS.length);
  assert.equal(r.units.find((u) => u.unit === "double-condo")!.reported, "offline");
  assert.equal(r.units.find((u) => u.unit === "the-whistle-stop")!.reported, "offline");
});

test("all online = no alert", async () => {
  await baseline();
  for (let i = 1; i <= 4; i++) {
    const now = at(15 * i);
    setAges(now);
    const r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
    assert.equal(r.delivery, "none");
  }
  assert.equal(calls.length, 0);
});

test("transition to offline = single alert; repeated offline ticks = no duplicate", async () => {
  await baseline();
  const t1 = at(30);
  setAges(t1, { "the-penthouse": 25 });
  const r1 = await db.runDoorbell({ now: t1, fetchImpl: fakeFetch });
  assert.equal(r1.delivery, "sent");
  assert.equal(calls.length, 1);
  const p = JSON.parse(calls[0].body);
  assert.equal(p.events.length, 1);
  assert.equal(p.events[0].unit, "the-penthouse");
  assert.equal(p.events[0].event, "offline");
  assert.equal(p.events[0].name, "The Penthouse");

  for (let i = 1; i <= 5; i++) {
    const now = at(30 + 15 * i);
    setAges(now, { "the-penthouse": 25 + 15 * i });
    const r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
    assert.equal(r.delivery, "none");
  }
  assert.equal(calls.length, 1, "no duplicate offline alerts");
});

test("transition back online = one recovery alert, then silence", async () => {
  await baseline();
  let now = at(30);
  setAges(now, { "rustic-ozark-retreat": 40 });
  await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(calls.length, 1);

  now = at(60);
  setAges(now, { "rustic-ozark-retreat": 1 });
  const r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(r.delivery, "sent");
  assert.equal(calls.length, 2);
  const p = JSON.parse(calls[1].body);
  assert.equal(p.events[0].event, "recovered");
  assert.equal(p.events[0].from, "offline");

  now = at(75);
  setAges(now);
  await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(calls.length, 2);
});

test("quiet (10-20 min) is not offline; several units changing in one tick share one webhook", async () => {
  await baseline();
  const now = at(15);
  setAges(now, { "woodland-retreat": 15, "the-penthouse": 22, "branson-family-haven": 31 });
  const r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(calls.length, 1);
  const units = JSON.parse(calls[0].body).events.map((e: { unit: string }) => e.unit).sort();
  assert.deepEqual(units, ["branson-family-haven", "the-penthouse"]);
  assert.equal(r.newEvents.length, 2);
});

test("missing webhook env = graceful no-op that still tracks state", async () => {
  delete process.env.KIOSK_DOORBELL_WEBHOOK_URL;
  await baseline();
  let now = at(30);
  setAges(now, { "the-penthouse": 25 });
  const r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(r.ok, true);
  assert.equal(r.delivery, "skipped-no-webhook");
  assert.equal(calls.length, 0);

  process.env.KIOSK_DOORBELL_WEBHOOK_URL = "https://webhook.example.test/routine";
  now = at(45);
  setAges(now, { "the-penthouse": 40 });
  await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(calls.length, 0, "no backlog burst once the webhook is configured");
});

test("valid HMAC signatures (Standard Webhooks + hex body signature) and bearer header", async () => {
  await baseline();
  const now = at(30);
  setAges(now, { "the-penthouse": 25 });
  await db.runDoorbell({ now, fetchImpl: fakeFetch });
  const c = calls[0];
  assert.equal(c.headers.authorization, "Bearer test-bearer-key");
  const id = c.headers["webhook-id"];
  const ts = c.headers["webhook-timestamp"];
  assert.equal(ts, String(Math.floor(now.getTime() / 1000)));
  const expected = "v1," + createHmac("sha256", "test-signing-secret").update(`${id}.${ts}.${c.body}`).digest("base64");
  assert.equal(c.headers["webhook-signature"], expected);
  const hex = "sha256=" + createHmac("sha256", "test-signing-secret").update(c.body).digest("hex");
  assert.equal(c.headers["x-kiosk-doorbell-signature"], hex);
  assert.equal(db.verifyBodyHex("test-signing-secret", c.body, hex), true);
  assert.equal(db.verifyBodyHex("wrong", c.body, hex), false);

  const whsec = "whsec_" + Buffer.from("binary-key").toString("base64");
  const sig = db.signStandardWebhook(whsec, "msg_1", "1700000000", "{}");
  assert.equal(sig, "v1," + createHmac("sha256", Buffer.from("binary-key")).update("msg_1.1700000000.{}").digest("base64"));
});

test("failed delivery keeps the event pending and retries on the next tick", async () => {
  await baseline();
  respond = 500;
  let now = at(30);
  setAges(now, { "the-penthouse": 25 });
  let r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(r.delivery, "failed");
  assert.equal(r.ok, false);
  assert.equal(r.pendingEvents.length, 1);

  respond = 200;
  now = at(45);
  setAges(now, { "the-penthouse": 40 });
  r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(r.delivery, "sent");
  assert.equal(calls.length, 2);
  assert.equal(JSON.parse(calls[1].body).events[0].event, "offline");

  now = at(60);
  setAges(now, { "the-penthouse": 55 });
  await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(calls.length, 2);
});

test("overnight changes are held until 7 AM CT and cancel out if the kiosk recovered", async () => {
  // 2 AM CT = 08:00 UTC
  const night = new Date("2026-12-21T08:00:00Z");
  setAges(night);
  await db.runDoorbell({ now: night, fetchImpl: fakeFetch });

  let now = new Date(night.getTime() + 30 * MIN);
  setAges(now, { "the-penthouse": 25, "rustic-ozark-retreat": 25 });
  let r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(r.delivery, "held-quiet-hours");
  assert.equal(calls.length, 0);

  now = new Date(now.getTime() + 30 * MIN);
  setAges(now, { "the-penthouse": 55, "rustic-ozark-retreat": 2 }); // Rustic recovered overnight
  r = await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(calls.length, 0);

  const morning = new Date("2026-12-21T13:00:00Z"); // 7:00 AM CT
  setAges(morning, { "the-penthouse": 55 + 120, "rustic-ozark-retreat": 2 });
  r = await db.runDoorbell({ now: morning, fetchImpl: fakeFetch });
  assert.equal(r.delivery, "sent");
  assert.equal(calls.length, 1);
  const ev = JSON.parse(calls[0].body).events;
  assert.equal(ev.length, 1);
  assert.equal(ev[0].unit, "the-penthouse");
});

test("alert names never use old unit names", async () => {
  await baseline();
  const now = at(30);
  setAges(now, { "scotts-unit": 25, "silver-dollar-city-adventure-escape": 25 });
  await db.runDoorbell({ now, fetchImpl: fakeFetch });
  const body = calls[0].body;
  assert.match(body, /Silver Dollar Hideaway/);
  assert.match(body, /Silver Dollar Adventure Escape/);
  assert.match(body, /"unit":"silver-dollar-hideaway"/);
  assert.doesNotMatch(body, /scott|klein|remodeled/i);
  const names = [JSON.parse(body).summary, ...JSON.parse(body).events.map((e: { name: string }) => e.name)].join(" ");
  assert.doesNotMatch(names, /Scott|Klein|Remodeled|unit 8/i);
});

test("dry run reports transitions without sending or saving", async () => {
  await baseline();
  const now = at(30);
  setAges(now, { "the-penthouse": 25 });
  const r = await db.runDoorbell({ now, dryRun: true, fetchImpl: fakeFetch });
  assert.equal(r.delivery, "dry-run");
  assert.equal(r.newEvents.length, 1);
  assert.equal(calls.length, 0);
  const r2 = await db.runDoorbell({ now, fetchImpl: fakeFetch });
  assert.equal(r2.delivery, "sent", "dry run did not consume the transition");
});

test("route: requires CRON_SECRET bearer; 401 otherwise", async () => {
  process.env.CRON_SECRET = "cron-test";
  setAges(new Date());
  let res = await route.GET(new Request("http://localhost/api/cron/kiosk-doorbell"));
  assert.equal(res.status, 401);
  res = await route.GET(new Request("http://localhost/api/cron/kiosk-doorbell?dryRun=1", { headers: { authorization: "Bearer cron-test" } }));
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.dryRun, true);
  assert.equal(j.units.length, KIOSK_UNITS.length);
});

test("mock-server end-to-end: route -> blob heartbeats -> HTTP webhook receiver, verified by signature", async () => {
  const { createServer } = await import("node:http");
  const received: { headers: Record<string, string | string[] | undefined>; body: string }[] = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      received.push({ headers: req.headers, body });
      res.statusCode = 200;
      res.end("ok");
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  const port = (server.address() as { port: number }).port;
  try {
    process.env.KIOSK_DOORBELL_WEBHOOK_URL = "http://127.0.0.1:" + port + "/hook";
    process.env.CRON_SECRET = "cron-test";
    process.env.KIOSK_DOORBELL_ALERT_HOURS = "always"; // test runs at any hour
    const call = () =>
      route.GET(new Request("http://localhost/api/cron/kiosk-doorbell", { headers: { authorization: "Bearer cron-test" } }));

    // Heartbeats are stamped relative to the real clock because the route uses Date.now().
    const tick = async (overrides: Record<string, number> = {}) => {
      setAges(new Date(), overrides);
      const res = await call();
      return { status: res.status, json: await res.json() };
    };

    let r = await tick(); // baseline
    assert.equal(r.status, 200);
    assert.equal(r.json.baseline, true);
    assert.equal(received.length, 0);

    r = await tick(); // all online
    assert.equal(received.length, 0);

    r = await tick({ "woodland-retreat": 30 }); // goes offline
    assert.equal(r.json.delivery, "sent");
    assert.equal(received.length, 1);

    r = await tick({ "woodland-retreat": 45 }); // still offline
    r = await tick({ "woodland-retreat": 60 });
    assert.equal(received.length, 1, "no duplicate while still offline");

    r = await tick({ "woodland-retreat": 1 }); // recovered
    assert.equal(received.length, 2);
    assert.equal(JSON.parse(received[1].body).events[0].event, "recovered");

    for (const got of received) {
      const id = String(got.headers["webhook-id"]);
      const ts = String(got.headers["webhook-timestamp"]);
      const want = "v1," + createHmac("sha256", "test-signing-secret").update(id + "." + ts + "." + got.body).digest("base64");
      assert.equal(got.headers["webhook-signature"], want);
      assert.equal(got.headers.authorization, "Bearer test-bearer-key");
      assert.ok(Math.abs(Date.now() / 1000 - Number(ts)) < 300, "timestamp fresh");
    }
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
});
