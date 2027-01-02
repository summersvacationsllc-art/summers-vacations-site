import { createHash } from "crypto";
import { get, put } from "@/lib/blob";
import { clientIp } from "@/lib/contracts-store";

const WINDOW_MS = 15 * 60_000;
const MAX_TRIES = 5;

type AttemptRecord = { n: number; windowStart: number };

function ipKey(ip: string): string {
  return createHash("sha256").update(ip || "anon").digest("hex").slice(0, 32);
}

function attemptPath(kind: "login" | "delete", ip: string): string {
  return `archives/pin-rate/${kind}/${ipKey(ip)}.json`;
}

async function readAttempts(pathname: string): Promise<AttemptRecord | null> {
  const res = await get(pathname, { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) return null;
  try {
    return JSON.parse(await new Response(res.stream).text()) as AttemptRecord;
  } catch {
    return { n: MAX_TRIES, windowStart: Date.now() };
  }
}

async function writeAttempts(pathname: string, rec: AttemptRecord): Promise<void> {
  await put(pathname, JSON.stringify(rec), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

export async function pinAttemptBlocked(req: Request, kind: "login" | "delete"): Promise<boolean> {
  const rec = await readAttempts(attemptPath(kind, clientIp(req)));
  if (!rec) return false;
  if (Date.now() - rec.windowStart >= WINDOW_MS) return false;
  return rec.n >= MAX_TRIES;
}

export async function recordPinFailure(req: Request, kind: "login" | "delete"): Promise<void> {
  const pathname = attemptPath(kind, clientIp(req));
  const now = Date.now();
  const prev = await readAttempts(pathname);
  const rec =
    prev && now - prev.windowStart < WINDOW_MS
      ? { n: prev.n + 1, windowStart: prev.windowStart }
      : { n: 1, windowStart: now };
  await writeAttempts(pathname, rec);
}

export async function clearPinFailures(req: Request, kind: "login" | "delete"): Promise<void> {
  const pathname = attemptPath(kind, clientIp(req));
  await writeAttempts(pathname, { n: 0, windowStart: Date.now() });
}

export function isSameOriginRequest(req: Request): boolean {
  const site = (req.headers.get("sec-fetch-site") || "").toLowerCase();
  if (site && site !== "same-origin") return false;
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      return origin === new URL(req.url).origin;
    } catch {
      return false;
    }
  }
  return site === "same-origin";
}
