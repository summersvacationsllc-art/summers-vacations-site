import { NextResponse } from "next/server";
import { getWifiCredentials } from "@/lib/guidebook-secrets.server";
import { rateLimited, wifiPayload, wifiPhase } from "@/lib/guidebook-wifi";
import { isGateSlug } from "@/lib/guidebook-gate-core";
import { cookieName, openSession, readCookie } from "@/lib/guidebook-gate-session";

// Wi-Fi for a pilot unit after the name-and-phone gate has verified the stay.
// The session cookie is scoped to /api/guidebook-gate, so this route lives under that path.
// No cookie, a bad cookie, or a home with no Wi-Fi details is a generic 404.
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex" };
const hits = new Map<string, { n: number; at: number }>();

function miss() {
  return NextResponse.json({ ok: false }, { status: 404, headers: NO_STORE });
}

export async function GET(req: Request) {
  const property = (new URL(req.url).searchParams.get("property") || "").slice(0, 80);
  if (!isGateSlug(property)) return miss();
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
  if (rateLimited(hits, ip, Date.now())) {
    return NextResponse.json({ ok: false }, { status: 429, headers: NO_STORE });
  }
  const sess = openSession(readCookie(req.headers.get("cookie"), cookieName(property)), property);
  if (!sess) return miss();
  const phase = wifiPhase(sess.ci, sess.co, Date.now());
  const body = phase ? wifiPayload(phase, getWifiCredentials(property)) : null;
  if (!body) return miss();
  return NextResponse.json(body, { headers: NO_STORE });
}
