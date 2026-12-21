// Run: node --experimental-test-module-mocks --test scripts/tests/kiosk-heartbeat.test.ts
// Uses an in-memory stand-in for @vercel/blob, so nothing touches the real store.
import assert from "node:assert/strict";
import * as nodeModule from "node:module";
import { mock, test } from "node:test";
import { pathToFileURL } from "node:url";

// Resolve the app's "@/..." alias and Next's extensionless "next/server" so the
// real route handlers can be imported and called directly.
// (registerHooks needs Node 22.15+; the repo's @types/node predates it.)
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

// Node 24 mock.module ("exports" option; newer than the repo's @types/node).
(mock as unknown as { module: (spec: string, opts: { exports: Record<string, unknown> }) => void }).module("@vercel/blob", {
  exports: {
    put: async (pathname: string, body: string) => {
      store.set(pathname, { pathname, body, uploadedAt: new Date() });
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

const { parseHeartbeat, saveHeartbeat, kioskStatus, KIOSK_UNITS } = (await import(
  new URL("lib/kiosk-heartbeat.ts", SRC).href
)) as typeof import("../../src/lib/kiosk-heartbeat");

const heartbeatRoute = await import(
  pathToFileURL(new URL("app/api/kiosk-heartbeat/route.ts", SRC).pathname).href
);
const statusRoute = await import(pathToFileURL(new URL("app/api/kiosk-status/route.ts", SRC).pathname).href);

const beat = (unit: string, deviceId: string) => ({
  unit,
  unitSource: "url",
  deviceId,
  probe: false,
  version: "abc123",
  reason: "load",
  battery: { level: 87, charging: true, src: "fully" },
  fully: true,
  uptimeSec: 12,
});

test("The Whistle Stop is a monitored kiosk unit", () => {
  assert.ok(KIOSK_UNITS.some((u: { slug: string }) => u.slug === "the-whistle-stop"));
});

test("beats under the-whistle-stop and the whistle-stop / whistlestop aliases are accepted and canonicalized", () => {
  for (const unit of ["the-whistle-stop", "whistle-stop", "whistlestop"]) {
    const rec = parseHeartbeat(beat(unit, "dev-test-0001"), "test-ua");
    assert.ok(rec, `${unit} should be accepted`);
    assert.equal(rec.unit, "the-whistle-stop");
    assert.equal(rec.probe, false);
  }
});

test("unknown units are still rejected unless marked as a probe", () => {
  assert.equal(parseHeartbeat(beat("not-a-unit", "dev-test-0002"), ""), null);
  const probe = parseHeartbeat({ ...beat("not-a-unit", "dev-test-0002"), probe: true }, "");
  assert.ok(probe);
  assert.equal(probe.probe, true);
});

test("existing units are unchanged", () => {
  const rec = parseHeartbeat(beat("the-penthouse", "dev-test-0003"), "");
  assert.ok(rec);
  assert.equal(rec.unit, "the-penthouse");
});

test("a stored Whistle Stop beat shows in kiosk status with battery and charging", async () => {
  store.clear();
  const a = parseHeartbeat(beat("whistle-stop", "dev-test-ws-alias"), "");
  assert.ok(a);
  const { stored, path } = await saveHeartbeat(a);
  assert.equal(stored, true);
  assert.equal(path, "kiosk-heartbeats/the-whistle-stop/dev-test-ws-alias.json");

  const status = await kioskStatus();
  const ws = status.units.find((u: { unit: string }) => u.unit === "the-whistle-stop");
  assert.ok(ws, "the-whistle-stop listed in status");
  assert.equal(ws.name, "The Whistle Stop at Notch");
  assert.equal(ws.neverSeen, false);
  assert.equal(ws.status, "online");
  assert.deepEqual(ws.battery, { level: 87, charging: true, src: "fully" });
  assert.equal(status.probes.length, 0);
});

test("route: POST /api/kiosk-heartbeat returns 200 for the-whistle-stop and whistle-stop, and GET /api/kiosk-status lists it", async () => {
  store.clear();
  for (const [unit, deviceId] of [
    ["the-whistle-stop", "dev-route-canonical"],
    ["whistle-stop", "dev-route-alias"],
  ]) {
    const res = await heartbeatRoute.POST(
      new Request("http://localhost/api/kiosk-heartbeat", {
        method: "POST",
        headers: { "content-type": "application/json", "user-agent": "test" },
        body: JSON.stringify(beat(unit, deviceId)),
      }),
    );
    assert.equal(res.status, 200, `${unit} should be accepted`);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.stored, true);
    assert.equal(body.unit, "the-whistle-stop");
    assert.equal(body.probe, false);
  }

  const res = await statusRoute.GET(new Request("http://localhost/api/kiosk-status"));
  assert.equal(res.status, 200);
  const status = await res.json();
  const ws = status.units.find((u: { unit: string }) => u.unit === "the-whistle-stop");
  assert.ok(ws, "the-whistle-stop listed");
  assert.equal(ws.status, "online");
  assert.equal(ws.battery.level, 87);
  assert.equal(ws.battery.charging, true);
  // Both beats are filed under the one canonical unit (latest + one other device).
  assert.equal(1 + ws.otherDevices.length, 2);
  assert.ok(!status.units.some((u: { unit: string }) => u.unit === "whistle-stop"));
});

test("route: an unknown, non-probe unit still gets 400", async () => {
  const res = await heartbeatRoute.POST(
    new Request("http://localhost/api/kiosk-heartbeat", {
      method: "POST",
      body: JSON.stringify(beat("not-a-unit", "dev-route-unknown")),
    }),
  );
  assert.equal(res.status, 400);
});
