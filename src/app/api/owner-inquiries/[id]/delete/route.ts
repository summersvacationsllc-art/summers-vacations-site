import { NextResponse } from "next/server";
import { isContractsAuthed, pinMatches } from "@/lib/contracts-auth";
import {
  clearPinFailures,
  isSameOriginRequest,
  pinAttemptBlocked,
  recordPinFailure,
} from "@/lib/contracts-pin-limit";
import {
  confirmationMatches,
  deleteOwnerInquiry,
  isSafeInquiryId,
  writeDeleteAudit,
} from "@/lib/inquiry-delete";
import { getInquiry } from "@/lib/owner-inquiries";

export const runtime = "nodejs";

/** Owner desk (PIN cookie + PIN re-entry): permanently delete one review card after a backup. */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let inquiryName = "";
  const audit = async (outcome: string, backupPath: string | null = null) => {
    try {
      await writeDeleteAudit({ inquiryId: id, inquiryName, backupPath, outcome });
    } catch {
      /* audit is best-effort after the response decision */
    }
  };

  if (!isSameOriginRequest(req)) {
    console.log("contracts-delete rejected-origin", id);
    return NextResponse.json({ ok: false, error: "Same-origin request required." }, { status: 403 });
  }
  if (!isContractsAuthed(req)) {
    console.log("contracts-delete rejected-unauthenticated", id);
    return NextResponse.json({ ok: false, error: "PIN required." }, { status: 401 });
  }
  if (await pinAttemptBlocked(req, "delete")) {
    await audit("rejected-rate-limit");
    return NextResponse.json({ ok: false, error: "Too many tries. Wait 15 minutes." }, { status: 429 });
  }

  let pin = "";
  let confirmation = "";
  try {
    const body = (await req.json()) as { pin?: unknown; confirmation?: unknown };
    pin = typeof body.pin === "string" ? body.pin : "";
    confirmation = typeof body.confirmation === "string" ? body.confirmation : "";
  } catch {
    await audit("rejected-missing-body");
    return NextResponse.json({ ok: false, error: "PIN and confirmation are required." }, { status: 400 });
  }
  if (!pin || !confirmation) {
    await audit("rejected-missing-body");
    return NextResponse.json({ ok: false, error: "PIN and confirmation are required." }, { status: 400 });
  }
  if (!pinMatches(pin)) {
    await recordPinFailure(req, "delete");
    await audit("rejected-wrong-pin");
    return NextResponse.json({ ok: false, error: "Wrong PIN." }, { status: 403 });
  }
  await clearPinFailures(req, "delete");

  if (!isSafeInquiryId(id)) {
    await audit("rejected-bad-id");
    return NextResponse.json({ ok: false, error: "Invalid id." }, { status: 400 });
  }

  const rec = await getInquiry(id);
  inquiryName = rec?.name || "";
  if (rec && !confirmationMatches(confirmation, rec.name)) {
    await audit("rejected-confirmation");
    return NextResponse.json({ ok: false, error: "Type DELETE or the owner's name to confirm." }, { status: 400 });
  }

  await audit("intent");
  try {
    const result = await deleteOwnerInquiry(id);
    if (!result.ok) {
      await audit(`failed-${result.status}`, result.backupPath || null);
      return NextResponse.json(
        { ok: false, error: result.error, backupPath: result.backupPath || null },
        { status: result.status },
      );
    }
    await audit("deleted", result.backupPath);
    return NextResponse.json({ ok: true, id: result.id, backupPath: result.backupPath });
  } catch {
    await audit("failed-500");
    return NextResponse.json({ ok: false, error: "Could not delete this review card." }, { status: 500 });
  }
}
