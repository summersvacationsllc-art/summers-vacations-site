import { NextResponse } from "next/server";
import { pinMatches, setAuthCookieHeader, clearAuthCookieHeader } from "@/lib/contracts-auth";
import { clearPinFailures, pinAttemptBlocked, recordPinFailure } from "@/lib/contracts-pin-limit";

export async function POST(req: Request) {
  try {
    if (await pinAttemptBlocked(req, "login")) {
      return NextResponse.json({ ok: false, error: "Too many tries. Wait 15 minutes." }, { status: 429 });
    }
    const body = await req.json();
    const pin = typeof body.pin === "string" ? body.pin : "";
    if (!pinMatches(pin)) {
      await recordPinFailure(req, "login");
      return NextResponse.json({ ok: false, error: "Wrong PIN." }, { status: 401 });
    }
    await clearPinFailures(req, "login");
    const res = NextResponse.json({ ok: true });
    res.headers.set("Set-Cookie", setAuthCookieHeader());
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: "Failed." }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", clearAuthCookieHeader());
  return res;
}
