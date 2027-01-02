import { NextResponse } from "next/server";
import { isContractsAuthed } from "@/lib/contracts-auth";
import { deleteOwnerInquiry } from "@/lib/inquiry-delete";

export const runtime = "nodejs";

/** Owner desk (PIN cookie): permanently delete one review card after a backup. */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isContractsAuthed(req)) {
    return NextResponse.json({ ok: false, error: "PIN required." }, { status: 401 });
  }
  const { id } = await ctx.params;
  try {
    const result = await deleteOwnerInquiry(id);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, id: result.id });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not delete this review card." }, { status: 500 });
  }
}
