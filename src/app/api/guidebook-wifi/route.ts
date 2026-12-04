import { NextResponse } from "next/server";
import { getGuidebook } from "@/data/guidebooks";
import { findGuidebookStay } from "@/lib/guidebook-stay";
import { getWifiCredentials } from "@/lib/guidebook-secrets.server";
import { nameFromLink, rateLimited, wifiPayload, wifiPhase } from "@/lib/guidebook-wifi";
import { tokenFromQuery } from "@/lib/guidebook-test/access";
import { lookupStay } from "@/lib/guidebook-test/lookup";
import { testUnit } from "@/lib/guidebook-test/units";

// Wi-Fi for one verified stay. Property + confirmation code, the guidebook
// token (where minted), or a first name that matches exactly one booked stay.
// URL dates are ignored. Misses are a generic 404 with no network or password.
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex" };
const hits = new Map<string, { n: number; at: number }>();

function miss() {
  return NextResponse.json({ ok: false }, { status: 404, headers: NO_STORE });
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const p = (k: string) => (u.searchParams.get(k) || "").slice(0, 80);
  const property = p("property");
  const conf = p("conf") || p("confirmation");
  const name = p("name");
  const token = tokenFromQuery(p("t")).token;
  if (!property || (!conf && !name && !token)) return miss();
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";
  if (rateLimited(hits, ip, Date.now())) {
    return NextResponse.json({ ok: false }, { status: 429, headers: NO_STORE });
  }

  const guide = getGuidebook(property);
  if (!guide) return miss();
  const now = Date.now();
  let checkin: string | null = null;
  let checkout: string | null = null;

  if (conf || nameFromLink(name)) {
    try {
      const stay = await findGuidebookStay(
        { property: guide.slug, name, conf },
        { bookedOnly: true, ignorePlaceholderName: true },
      );
      if (stay) {
        checkin = stay.checkin;
        checkout = stay.checkout;
      }
    } catch (e) {
      console.error("guidebook-wifi: lookup failed:", e instanceof Error ? e.message.slice(0, 160) : "error");
    }
  }

  if (!checkin && token) {
    const unit = testUnit(guide.slug);
    if (unit) {
      try {
        const found = await lookupStay(unit, token, now, { includeCode: false });
        if (found.kind === "stay") {
          checkin = found.stay.checkIn;
          checkout = found.stay.checkOut;
        }
      } catch (e) {
        console.error("guidebook-wifi: token lookup failed:", e instanceof Error ? e.message.slice(0, 160) : "error");
      }
    }
  }

  if (!checkin || !checkout) {
    console.log("guidebook-wifi: miss", guide.slug);
    return miss();
  }
  const phase = wifiPhase(checkin, checkout, now);
  const body = phase ? wifiPayload(phase, getWifiCredentials(guide.slug)) : null;
  if (!body) {
    console.log("guidebook-wifi: miss", guide.slug);
    return miss();
  }
  console.log("guidebook-wifi:", guide.slug, body.state);
  return NextResponse.json(body, { headers: NO_STORE });
}
