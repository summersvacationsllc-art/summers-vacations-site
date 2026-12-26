import { NextResponse } from "next/server";
import { runDoorbell } from "@/lib/kiosk-doorbell";

// Zero-AI kiosk offline doorbell (Vercel Cron, see vercel.json).
//   GET /api/cron/kiosk-doorbell            check all unit kiosks; webhook only on a state change
//   GET /api/cron/kiosk-doorbell?dryRun=1   report what would happen; no webhook, no state write
// Auth: Authorization: Bearer $CRON_SECRET (Vercel Cron sends this automatically).
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex" };

function authorized(req: Request): boolean | null {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return null;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  const auth = authorized(req);
  if (auth === null) return NextResponse.json({ ok: false, error: "CRON_SECRET not configured" }, { status: 503, headers: NO_STORE });
  if (!auth) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
  const dryRun = new URL(req.url).searchParams.get("dryRun") === "1";
  try {
    const result = await runDoorbell({ dryRun });
    return NextResponse.json(result, { status: result.ok ? 200 : 502, headers: NO_STORE });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "doorbell failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
