import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { chicagoInstant } from "./stay-window";
import {
  firstToken,
  isBookedStatus,
  matchBookedStay,
  matchStayRows,
  nameFromLink,
  rateLimited,
  wifiPayload,
  wifiPhase,
  type StayCandidate,
} from "./guidebook-wifi";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function stay(partial: Partial<StayCandidate> & Pick<StayCandidate, "checkin" | "checkout" | "first">): StayCandidate {
  return {
    status: "confirmed",
    conf: [],
    phoneLast4: [],
    ...partial,
  };
}

test("wifi window matches the door-code window in Chicago", () => {
  const ci = "2026-11-20";
  const co = "2026-11-23";
  const start = chicagoInstant(ci, "07:00:00");
  const end = chicagoInstant(co, "10:00:00");
  assert.equal(wifiPhase(ci, co, start - 1), "before");
  assert.equal(wifiPhase(ci, co, start), "window");
  assert.equal(wifiPhase(ci, co, end), "window");
  assert.equal(wifiPhase(ci, co, end + 1000), "after");
  assert.equal(wifiPhase(co, ci, start), null);
  const summer = chicagoInstant("2026-07-04", "07:00:00");
  assert.equal(summer, Date.parse("2026-07-04T12:00:00.000Z"));
  assert.equal(wifiPhase("2026-07-04", "2026-07-08", summer - 1), "before");
  assert.equal(wifiPhase("2026-07-04", "2026-07-08", summer), "window");
});

test("wifi payload includes credentials only inside the window", () => {
  const creds = { network: "test-network", password: "test-secret" };
  const before = wifiPayload("before", creds);
  const after = wifiPayload("after", creds);
  const active = wifiPayload("window", creds);
  assert.deepEqual(before, { ok: true, state: "before" });
  assert.deepEqual(after, { ok: true, state: "after" });
  assert.equal(JSON.stringify(before).includes(creds.password), false);
  assert.equal(JSON.stringify(after).includes(creds.password), false);
  assert.deepEqual(active, { ok: true, state: "active", network: creds.network, password: creds.password });
  assert.equal(wifiPayload("window", { network: "", password: "test-secret" }), null);
  assert.equal(wifiPayload("window", null), null);
});

test("confirmation code matches one booked stay and ignores URL dates", () => {
  const rows = [
    stay({ checkin: "2026-12-01", checkout: "2026-12-04", first: "ada", conf: ["gy-abc"], status: "confirmed" }),
    stay({ checkin: "2026-12-10", checkout: "2026-12-12", first: "ada", conf: ["gy-other"], status: "checked_in" }),
  ];
  const hit = matchBookedStay(rows, { conf: "GY-ABC", name: "Ada" });
  assert.equal(hit?.checkin, "2026-12-01");
  assert.equal(matchBookedStay(rows, { conf: "missing" }), null);
  assert.equal(matchBookedStay(rows, { conf: "GY-ABC", name: "Bea" }), null);
});

test("first name verifies only when it matches exactly one booked stay", () => {
  const unique = [
    stay({ checkin: "2026-12-01", checkout: "2026-12-04", first: "ada", status: "checked_in" }),
  ];
  assert.equal(matchBookedStay(unique, { name: "Ada" })?.checkout, "2026-12-04");
  const shared = [
    stay({ checkin: "2026-12-01", checkout: "2026-12-04", first: "ada" }),
    stay({ checkin: "2026-12-08", checkout: "2026-12-10", first: "ada" }),
  ];
  assert.equal(matchBookedStay(shared, { name: "Ada" }), null);
  assert.equal(matchBookedStay(unique, {}), null);
  assert.equal(matchBookedStay(unique, { name: "Guest" }), null);
  assert.equal(nameFromLink("Guest"), "");
  assert.equal(firstToken("Ada Louise"), "ada");
});

test("inquiries and canceled stays never verify, checked-in stays do", () => {
  const rows = [
    stay({ checkin: "2026-12-01", checkout: "2026-12-04", first: "ada", conf: ["gy-abc"], status: "inquiry" }),
    stay({ checkin: "2026-12-01", checkout: "2026-12-04", first: "bea", conf: ["gy-bea"], status: "canceled" }),
    stay({ checkin: "2026-12-02", checkout: "2026-12-05", first: "cam", conf: ["gy-cam"], status: "checked_in" }),
  ];
  assert.equal(isBookedStatus("checked_in"), true);
  assert.equal(isBookedStatus("inquiry"), false);
  assert.equal(matchBookedStay(rows, { conf: "gy-abc" }), null);
  assert.equal(matchBookedStay(rows, { conf: "gy-cam" })?.first, "cam");
  assert.equal(matchStayRows(rows, { conf: "gy-abc" })?.status, "inquiry");
});

test("rate limit matches the guidebook stay budget", () => {
  const hits = new Map<string, { n: number; at: number }>();
  const t = 1_000_000;
  for (let i = 0; i < 30; i++) assert.equal(rateLimited(hits, "1.2.3.4", t), false);
  assert.equal(rateLimited(hits, "1.2.3.4", t), true);
  assert.equal(rateLimited(hits, "1.2.3.4", t + 10 * 60_000 + 1), false);
});

function walk(dir: string, out: string[]) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(js|mjs|cjs|jsx|ts|tsx|html|css|json|map|txt|md)$/.test(entry.name)) out.push(full);
  }
}

test("wifi password literals are not in client source or client chunks", () => {
  const secretFile = path.join(root, "src/lib/guidebook-secrets.server.ts");
  const source = fs.readFileSync(secretFile, "utf8");
  const passwords = [...source.matchAll(/password:\s*"([^"]+)"/g)].map((m) => m[1]).filter(Boolean);
  assert.equal(passwords.length >= 7, true, "expected the server module to list a password for each home that has one");
  const files: string[] = [];
  walk(path.join(root, "src"), files);
  walk(path.join(root, "public"), files);
  walk(path.join(root, ".next/static"), files);
  const skip = new Set([
    path.normalize(secretFile),
    path.normalize(path.join(root, "public/kiosk.html")),
  ]);
  const hits: string[] = [];
  files.forEach((file) => {
    if (skip.has(path.normalize(file))) return;
    const text = fs.readFileSync(file, "utf8");
    passwords.forEach((secret, index) => {
      if (text.includes(secret)) hits.push(`#${index} in ${path.relative(root, file)}`);
    });
  });
  assert.deepEqual(hits, [], hits.length ? `wifi secret leaked: ${hits.join(", ")}` : "");
});
