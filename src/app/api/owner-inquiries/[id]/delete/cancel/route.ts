import { NextResponse } from "next/server";
import { isContractsAuthed, pinMatches } from "@/lib/contracts-auth";
import {
  clearPinFailures,
  isSameOriginRequest,
  pinAttemptBlocked,
  recordPinFailure,
} from "@/lib/contracts-pin-limit";
import { cancelStuckDelete, isSafeInquiryId, writeDeleteAudit } from "@/lib/inquiry-delete";
import { getInquiry } from "@/lib/owner-inquiries";

export const runtime = "nodejs";

/** Owner desk: release a delete claim when nothing has been deleted yet. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let inquiryName = "";
  const audit = async (outcome: string, backupPath: string | null = null) => {
    try {
      await writeDeleteAudit({ inquiryId: id, inquiryName, backupPath, outcome });
    } catch {
      /* best-effort */
    }
  };

  if (!isSameOriginRequest(req)) {
    console.log("contracts-delete-cancel rejected-origin", id);
    return NextResponse.json({ ok: false, error: "Same-origin request required." }, { status: 403 });
  }
  if (!isContractsAuthed(req)) {
    console.log("contracts-delete-cancel rejected-unauthenticated", id);
    return NextResponse.json({ ok: false, error: "PIN required." }, { status: 401 });
  }
  if (await pinAttemptBlocked(req, "delete")) {
    await audit("cancel-rejected-rate-limit");
    return NextResponse.json({ ok: false, error: "Too many tries. Wait 15 minutes." }, { status: 429 });
  }

  let pin = "";
  try {
    const body = (await req.json()) as { pin?: unknown };
    pin = typeof body.pin === "string" ? body.pin : "";
  } catch {
    await audit("cancel-rejected-missing-body");
    return NextResponse.json({ ok: false, error: "PIN is required." }, { status: 400 });
  }
  if (!pin) {
    await audit("cancel-rejected-missing-body");
    return NextResponse.json({ ok: false, error: "PIN is required." }, { status: 400 });
  }
  if (!pinMatches(pin)) {
    await recordPinFailure(req, "delete");
    await audit("cancel-rejected-wrong-pin");
    return NextResponse.json({ ok: false, error: "Wrong PIN." }, { status: 403 });
  }
  await clearPinFailures(req, "delete");

  if (!isSafeInquiryId(id)) {
    await audit("cancel-rejected-bad-id");
    return NextResponse.json({ ok: false, error: "Invalid id." }, { status: 400 });
  }

  const rec = await getInquiry(id);
  inquiryName = rec?.name || "";
  await audit("cancel-intent");
  const result = await cancelStuckDelete(id);
  if (!result.ok) {
    await audit(`cancel-failed-${result.status}`, result.backupPath || null);
    return NextResponse.json(
      { ok: false, error: result.error, backupPath: result.backupPath || null },
      { status: result.status },
    );
  }
  await audit("cancel-released", result.backupPath);
  return NextResponse.json({ ok: true, id: result.id });
}
