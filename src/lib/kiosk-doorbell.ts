import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { get, put } from "@vercel/blob";
import { fmtCT, kioskStatus, type UnitStatus } from "@/lib/kiosk-heartbeat";

/**
 * Zero-AI Kiosk Offline Doorbell.
 *
 * Runs on a timer (Vercel Cron, see vercel.json), reads the same heartbeat
 * records as GET /api/kiosk-status, compares each unit kiosk with the state the
 * doorbell last reported, and POSTs ONE webhook to a Grok Bot webhook routine
 * only when at least one kiosk changed state (online -> offline, or
 * offline/never seen -> online). No change = no webhook = no bot wake-up.
 *
 * State lives in the existing private Vercel Blob store:
 *   kiosk-doorbell/state.json
 *
 * Threshold: STR Management's "Kiosk offline alert (all units)" routine was set
 * up (Nov 24, 2026) to alert when a kiosk "misses check-ins for more than 20
 * minutes", checking every 30 min from 7 AM to 10:30 PM CT daily. Default here
 * is therefore 20 minutes, configurable with KIOSK_DOORBELL_OFFLINE_MINUTES.
 * (The /api/kiosk-status page itself labels >60 min as "offline" and 10-60 as
 * "quiet"; that label is not what the alert routine used.)
 */

export const STATE_PATH = "kiosk-doorbell/state.json";
export const DEFAULT_OFFLINE_MINUTES = 20;
export const ALERT_WINDOW = { startMinute: 7 * 60, endMinute: 22 * 60 + 30 }; // 7:00 AM - 10:30 PM CT

/** Names safe to put in alerts (never old internal names). */
const DISPLAY_NAMES: Record<string, string> = {
  "scotts-unit": "Silver Dollar Hideaway",
  "silver-dollar-city-adventure-escape": "Silver Dollar Adventure Escape",
};
/** Public ids for alerts; map the stored internal slug to a public id. */
const PUBLIC_IDS: Record<string, string> = { "scotts-unit": "silver-dollar-hideaway" };
export function publicUnitId(slug: string): string {
  return PUBLIC_IDS[slug] ?? slug;
}

export function displayName(u: { unit: string; name: string }): string {
  return DISPLAY_NAMES[u.unit] ?? u.name.replace(/\s*\(Klein's unit\)\s*/i, "").trim();
}

export type Reported = "online" | "offline";

export type PendingEvent = {
  unit: string;
  name: string;
  event: "offline" | "recovered";
  from: Reported;
  to: Reported;
  detectedAt: string;
  lastSeen: string | null;
  lastSeenCT: string | null;
  ageMinutes: number | null;
  neverSeen: boolean;
  battery: { level: number; charging: boolean | null } | null;
};

export type DoorbellState = {
  version: 1;
  units: Record<string, { reported: Reported; since: string; lastSeen: string | null }>;
  pending: PendingEvent[];
  updatedAt: string;
  lastDelivery?: { at: string; ok: boolean; status: number | null; events: number; error?: string };
};

export function offlineMinutes(): number {
  const n = Number(process.env.KIOSK_DOORBELL_OFFLINE_MINUTES);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_OFFLINE_MINUTES;
}

/** Observed state for one unit: offline when never seen or silent longer than the threshold. */
export function observe(u: Pick<UnitStatus, "neverSeen" | "ageMinutes">, thresholdMin: number): Reported {
  if (u.neverSeen || u.ageMinutes == null) return "offline";
  return u.ageMinutes > thresholdMin ? "offline" : "online";
}

export function ctMinuteOfDay(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return h * 60 + m;
}

export function inAlertWindow(now: Date): boolean {
  if ((process.env.KIOSK_DOORBELL_ALERT_HOURS || "").trim().toLowerCase() === "always") return true;
  const m = ctMinuteOfDay(now);
  return m >= ALERT_WINDOW.startMinute && m <= ALERT_WINDOW.endMinute;
}

async function readState(): Promise<DoorbellState | null> {
  try {
    const res = await get(STATE_PATH, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return null;
    const parsed = JSON.parse(await new Response(res.stream).text()) as DoorbellState;
    return parsed && parsed.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

async function writeState(state: DoorbellState): Promise<void> {
  await put(STATE_PATH, JSON.stringify(state), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 0,
  });
}

export type WebhookConfig = { url: string; bearer: string; secret: string };

export function webhookConfig(): WebhookConfig | null {
  const url = (process.env.KIOSK_DOORBELL_WEBHOOK_URL || "").trim();
  if (!url) return null;
  return {
    url,
    bearer: (process.env.KIOSK_DOORBELL_WEBHOOK_BEARER || "").trim(),
    secret: (process.env.KIOSK_DOORBELL_WEBHOOK_SECRET || "").trim(),
  };
}

/** Standard Webhooks HMAC-SHA256: base64(HMAC(key, "<id>.<timestamp>.<body>")). */
export function signStandardWebhook(secret: string, id: string, timestamp: string, body: string): string {
  const key = secret.startsWith("whsec_") ? Buffer.from(secret.slice(6), "base64") : Buffer.from(secret, "utf8");
  return "v1," + createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64");
}

/** Hex HMAC-SHA256 of the raw body with the plain secret (GitHub-style "sha256=<hex>"). */
export function signBodyHex(secret: string, body: string): string {
  return "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
}

export function verifyBodyHex(secret: string, body: string, header: string): boolean {
  const a = Buffer.from(signBodyHex(secret, body));
  const b = Buffer.from(header || "");
  return a.length === b.length && timingSafeEqual(a, b);
}

export type WebhookPayload = {
  source: "kiosk-offline-doorbell";
  sentAt: string;
  sentAtCT: string;
  offlineAfterMinutes: number;
  summary: string;
  events: PendingEvent[];
  statusUrl: string;
};

export function buildPayload(events: PendingEvent[], now: Date, threshold: number): WebhookPayload {
  const summary = events
    .map((e) => `${e.name} ${e.event === "offline" ? "went offline" : "is back online"}`)
    .join("; ");
  return {
    source: "kiosk-offline-doorbell",
    sentAt: now.toISOString(),
    sentAtCT: fmtCT(now),
    offlineAfterMinutes: threshold,
    summary,
    events: events.map((e) => ({ ...e, unit: publicUnitId(e.unit) })),
    statusUrl: "https://www.mybransonvacation.com/reports/kiosks",
  };
}

export async function deliver(
  cfg: WebhookConfig,
  payload: WebhookPayload,
  now: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; status: number | null; error?: string }> {
  const body = JSON.stringify(payload);
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "user-agent": "summers-vacations-kiosk-doorbell/1",
  };
  if (cfg.bearer) headers.authorization = `Bearer ${cfg.bearer}`;
  if (cfg.secret) {
    const id = `msg_${randomUUID().replace(/-/g, "")}`;
    const ts = Math.floor(now.getTime() / 1000).toString();
    headers["webhook-id"] = id;
    headers["webhook-timestamp"] = ts;
    headers["webhook-signature"] = signStandardWebhook(cfg.secret, id, ts, body);
    headers["x-kiosk-doorbell-signature"] = signBodyHex(cfg.secret, body);
  }
  try {
    const res = await fetchImpl(cfg.url, { method: "POST", headers, body, signal: AbortSignal.timeout(15_000) });
    return { ok: res.ok, status: res.status, error: res.ok ? undefined : `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, status: null, error: e instanceof Error ? e.message : "fetch failed" };
  }
}

export type DoorbellResult = {
  ok: boolean;
  checkedAt: string;
  checkedAtCT: string;
  offlineAfterMinutes: number;
  baseline: boolean;
  dryRun: boolean;
  units: { unit: string; name: string; observed: Reported; reported: Reported; ageMinutes: number | null }[];
  newEvents: PendingEvent[];
  pendingEvents: PendingEvent[];
  delivery: "none" | "sent" | "failed" | "held-quiet-hours" | "skipped-no-webhook" | "dry-run";
  deliveryStatus?: number | null;
  deliveryError?: string;
};

export async function runDoorbell(
  opts: { now?: Date; dryRun?: boolean; fetchImpl?: typeof fetch } = {},
): Promise<DoorbellResult> {
  const now = opts.now ?? new Date();
  const threshold = offlineMinutes();
  const status = await kioskStatus(now);
  const prev = await readState();
  const baseline = !prev;
  const state: DoorbellState = prev ?? { version: 1, units: {}, pending: [], updatedAt: now.toISOString() };

  const newEvents: PendingEvent[] = [];
  const units: DoorbellResult["units"] = [];

  for (const u of status.units) {
    const observed = observe(u, threshold);
    const known = state.units[u.unit];
    const name = displayName(u);
    if (!known) {
      // First sight (or a newly added unit): record, never alert.
      state.units[u.unit] = { reported: observed, since: now.toISOString(), lastSeen: u.lastSeen };
    } else if (observed !== known.reported) {
      newEvents.push({
        unit: u.unit, // internal slug; mapped to the public id in buildPayload
        name,
        event: observed === "offline" ? "offline" : "recovered",
        from: known.reported,
        to: observed,
        detectedAt: now.toISOString(),
        lastSeen: u.lastSeen,
        lastSeenCT: u.lastSeenCT,
        ageMinutes: u.ageMinutes,
        neverSeen: u.neverSeen,
        battery: u.battery ? { level: u.battery.level, charging: u.battery.charging } : null,
      });
    }
    state.units[u.unit].lastSeen = u.lastSeen;
    units.push({ unit: u.unit, name, observed, reported: state.units[u.unit].reported, ageMinutes: u.ageMinutes });
  }

  // Queue: keep only the latest un-delivered transition per unit. If a unit
  // flapped back to what was already reported, drop it (nothing to announce).
  const queue = new Map<string, PendingEvent>();
  for (const e of state.pending) queue.set(e.unit, e);
  for (const e of newEvents) queue.set(e.unit, e);
  const observedNow = new Map(units.map((u) => [u.unit, u.observed]));
  for (const [unit, e] of queue) {
    const known = state.units[unit];
    // Drop if it announces what was already reported, or if the kiosk has
    // since flipped back (e.g. went offline and recovered overnight).
    if (!known || known.reported === e.to || observedNow.get(unit) !== e.to) queue.delete(unit);
  }
  state.pending = [...queue.values()];

  const result: DoorbellResult = {
    ok: true,
    checkedAt: now.toISOString(),
    checkedAtCT: fmtCT(now),
    offlineAfterMinutes: threshold,
    baseline,
    dryRun: !!opts.dryRun,
    units,
    newEvents,
    pendingEvents: state.pending,
    delivery: "none",
  };

  if (opts.dryRun) {
    result.delivery = "dry-run";
    return result;
  }

  const commit = (events: PendingEvent[]) => {
    for (const e of events) {
      state.units[e.unit] = { reported: e.to, since: now.toISOString(), lastSeen: e.lastSeen };
    }
    const done = new Set(events.map((e) => e.unit));
    state.pending = state.pending.filter((e) => !done.has(e.unit));
  };

  if (state.pending.length) {
    const cfg = webhookConfig();
    if (!cfg) {
      // No webhook configured: behave like a plain state tracker, never fail.
      commit(state.pending);
      result.delivery = "skipped-no-webhook";
    } else if (!inAlertWindow(now)) {
      result.delivery = "held-quiet-hours";
    } else {
      const d = await deliver(cfg, buildPayload(state.pending, now, threshold), now, opts.fetchImpl ?? fetch);
      state.lastDelivery = { at: now.toISOString(), ok: d.ok, status: d.status, events: state.pending.length, error: d.error };
      if (d.ok) {
        commit(state.pending);
        result.delivery = "sent";
      } else {
        // Keep pending + old reported state so the next tick retries.
        result.delivery = "failed";
        result.ok = false;
      }
      result.deliveryStatus = d.status;
      result.deliveryError = d.error;
    }
  }

  state.updatedAt = now.toISOString();
  await writeState(state);
  result.pendingEvents = state.pending;
  for (const r of result.units) r.reported = state.units[r.unit].reported;
  return result;
}
