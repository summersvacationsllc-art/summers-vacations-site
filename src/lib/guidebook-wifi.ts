/**
 * Pure Wi-Fi gate. No network names, passwords, or Guesty calls.
 * The stay window matches door codes: 7:00 AM America/Chicago on check-in
 * through 10:00 AM America/Chicago on checkout. URL dates are not an input.
 */
import { codePhase, type CodePhase } from "./guidebook-test/display";

export type WifiPhase = CodePhase;

/** Accepted Guesty reservation statuses. In-house stays are checked_in, not only confirmed. */
const BOOKED = new Set(["confirmed", "reserved", "checked_in", "checked_out"]);

export type StayCandidate = {
  checkin: string;
  checkout: string;
  status: string;
  conf: string[];
  phoneLast4: string[];
  first: string;
};

export function isBookedStatus(status: string): boolean {
  return BOOKED.has(String(status || "").toLowerCase());
}

/** Same first-name token the stay lookup uses. */
export function firstToken(s: unknown): string {
  return String(s ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z\s'-]/g, "").trim().split(/[\s'-]+/)[0] || "";
}

/**
 * The public property page links with ?name=Guest. That is not a guest's name
 * and must not verify a stay.
 */
export function nameFromLink(raw: string | undefined): string {
  const token = firstToken(raw);
  return token === "guest" ? "" : String(raw ?? "");
}

/**
 * One unambiguous stay from a confirmation code, or from a first name that
 * matches exactly one row. Door-code / phone matching stays available for the
 * date lookup (the caller passes an empty code). Dates alone never match.
 */
export function matchStayRows(
  rows: StayCandidate[],
  q: { code?: string; conf?: string; name?: string },
): StayCandidate | null {
  const code = String(q.code ?? "").replace(/\D/g, "");
  const conf = String(q.conf ?? "").trim().toLowerCase();
  const name = firstToken(q.name);
  if (!conf && code.length < 4 && name.length < 2) return null;
  const byName = (list: StayCandidate[]) => (name ? list.filter((r) => r.first && r.first === name) : list);

  let hits: StayCandidate[] = [];
  if (conf) hits = byName(rows.filter((r) => r.conf.includes(conf)));
  if (!hits.length && code.length >= 4) hits = byName(rows.filter((r) => r.phoneLast4.includes(code.slice(-4))));
  if (!hits.length && !conf && code.length < 4 && name.length >= 2) {
    hits = byName(rows);
    if (hits.length !== 1) return null;
  }
  if (!hits.length) return null;
  const keys = new Set(hits.map((h) => `${h.checkin}|${h.checkout}`));
  if (keys.size !== 1) return null;
  return hits[0];
}

/** Wi-Fi verification: booked status only, and the public "Guest" placeholder is ignored. */
export function matchBookedStay(
  rows: StayCandidate[],
  q: { conf?: string; name?: string },
): StayCandidate | null {
  return matchStayRows(
    rows.filter((r) => isBookedStatus(r.status)),
    { conf: q.conf, name: nameFromLink(q.name), code: "" },
  );
}

/** Door-code window. Null when the dates are not a real stay. */
export function wifiPhase(checkIn: string, checkOut: string, now: number): WifiPhase | null {
  return codePhase(checkIn, checkOut, now);
}

export type WifiPayload =
  | { ok: true; state: "before" }
  | { ok: true; state: "after" }
  | { ok: true; state: "active"; network: string; password: string };

/** Secrets are attached only inside the window. Anything else is a label. */
export function wifiPayload(
  phase: WifiPhase,
  creds: { network: string; password: string } | null,
): WifiPayload | null {
  if (!creds?.network || !creds.password) return null;
  if (phase === "before") return { ok: true, state: "before" };
  if (phase === "after") return { ok: true, state: "after" };
  return { ok: true, state: "active", network: creds.network, password: creds.password };
}

/** Same budget as /api/guidebook-stay: 30 hits per 10 minutes per IP. */
export function rateLimited(
  hits: Map<string, { n: number; at: number }>,
  ip: string,
  now: number,
  windowMs = 10 * 60_000,
  max = 30,
): boolean {
  const h = hits.get(ip);
  if (!h || now - h.at > windowMs) {
    hits.set(ip, { n: 1, at: now });
    return false;
  }
  h.n += 1;
  return h.n > max;
}
