import { del, get, put } from "@/lib/blob";
import {
  inquiryPath,
  invitePath,
  isPhotoPath,
  type ContractInvite,
  type OwnerInquiry,
} from "@/lib/owner-inquiries";

export const SIGNED_DELETE_BLOCKED =
  "This owner has a signed contract on file and can't be deleted here";

export type DeleteInquiryResult =
  | { ok: true; id: string }
  | { ok: false; status: number; error: string };

type BackupPhoto = {
  pathname: string;
  backupPathname: string;
  contentType: string;
};

type DeletedInquiryBackup = {
  deletedAt: string;
  inquiry: OwnerInquiry;
  invite: ContractInvite | null;
  archives: {
    json: string | null;
    md: string | null;
    txt: string | null;
  };
  photos: BackupPhoto[];
  missingPhotos: string[];
};

/** Same charset as getInquiry, plus a ban on `..` so ids cannot walk out of inquiries/. */
export function isSafeInquiryId(id: string): boolean {
  return typeof id === "string" && id.length > 0 && id.length <= 200 && /^[A-Za-z0-9._-]+$/.test(id) && !id.includes("..");
}

function isSafeInviteToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{16,80}$/.test(token);
}

function archivePaths(id: string): { json: string; md: string; txt: string } {
  const base = `archives/owner-reviews/${id}`;
  return { json: `${base}.json`, md: `${base}.md`, txt: `${base}.txt` };
}

function backupRoot(id: string): string {
  return `archives/deleted-inquiries/${id}`;
}

function ownedPhotoPath(id: string, pathname: string): boolean {
  return (
    isPhotoPath(pathname) &&
    pathname.startsWith(`inquiries/photos/${id}/`) &&
    !pathname.includes("..") &&
    !pathname.includes("*")
  );
}

function photoBackupPath(id: string, pathname: string): string | null {
  const base = pathname.split("/").pop() || "";
  if (!/^[A-Za-z0-9._-]+$/.test(base)) return null;
  return `${backupRoot(id)}/photos/${base}`;
}

function inviteIsUnused(inv: ContractInvite): boolean {
  return !inv.usedAt && !inv.contractId;
}

function inquiryIsSigned(rec: OwnerInquiry): boolean {
  return rec.status === "signed" || Boolean(rec.contractId && String(rec.contractId).trim());
}

async function readBytes(pathname: string): Promise<{ body: Buffer; contentType: string } | null> {
  const res = await get(pathname, { access: "private" });
  if (!res || res.statusCode !== 200) return null;
  const body = Buffer.from(await new Response(res.stream).arrayBuffer());
  const contentType = res.headers.get("content-type") || "application/octet-stream";
  return { body, contentType };
}

async function readText(pathname: string): Promise<string | null> {
  const file = await readBytes(pathname);
  return file ? file.body.toString("utf8") : null;
}

async function readJson<T>(pathname: string): Promise<T | null> {
  const text = await readText(pathname);
  if (text == null) return null;
  return JSON.parse(text) as T;
}

async function writeBackupFile(pathname: string, body: string | Buffer, contentType: string): Promise<void> {
  await put(pathname, body, {
    access: "private",
    contentType,
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

/**
 * PIN-authenticated callers delete one owner inquiry after a full backup.
 * Pathnames come only from the stored record (plus archive names derived from the validated id).
 */
export async function deleteOwnerInquiry(id: string): Promise<DeleteInquiryResult> {
  if (!isSafeInquiryId(id)) {
    return { ok: false, status: 400, error: "Invalid id." };
  }

  let rec: OwnerInquiry | null = null;
  try {
    rec = await readJson<OwnerInquiry>(inquiryPath(id));
  } catch {
    rec = null;
  }
  if (!rec || rec.id !== id) {
    return { ok: false, status: 404, error: "Not found." };
  }
  if (inquiryIsSigned(rec)) {
    return { ok: false, status: 409, error: SIGNED_DELETE_BLOCKED };
  }

  const photos = (rec.photoPathnames || []).filter((p) => ownedPhotoPath(id, p));
  const archives = archivePaths(id);
  const token = rec.inviteToken && isSafeInviteToken(rec.inviteToken) ? rec.inviteToken : null;
  const invitePathname = token ? invitePath(token) : null;

  let invite: ContractInvite | null = null;
  if (invitePathname) {
    try {
      invite = await readJson<ContractInvite>(invitePathname);
    } catch {
      invite = null;
    }
    if (invite && invite.inquiryId && invite.inquiryId !== id) {
      invite = null;
    }
  }

  const archiveJson = await readText(archives.json);
  const archiveMd = await readText(archives.md);
  const archiveTxt = await readText(archives.txt);

  const copiedPhotos: BackupPhoto[] = [];
  const missingPhotos: string[] = [];
  const photoBodies: { backupPathname: string; body: Buffer; contentType: string }[] = [];

  for (const pathname of photos) {
    const backupPathname = photoBackupPath(id, pathname);
    if (!backupPathname) {
      return { ok: false, status: 500, error: "Could not back up this review card." };
    }
    const file = await readBytes(pathname);
    if (!file) {
      missingPhotos.push(pathname);
      continue;
    }
    copiedPhotos.push({ pathname, backupPathname, contentType: file.contentType });
    photoBodies.push({ backupPathname, body: file.body, contentType: file.contentType });
  }

  const deletedAt = new Date().toISOString();
  const backup: DeletedInquiryBackup = {
    deletedAt,
    inquiry: rec,
    invite,
    archives: { json: archiveJson, md: archiveMd, txt: archiveTxt },
    photos: copiedPhotos,
    missingPhotos,
  };

  const root = backupRoot(id);
  try {
    await writeBackupFile(`${root}/backup.json`, JSON.stringify(backup, null, 2), "application/json");
    await writeBackupFile(`${root}/inquiry.json`, JSON.stringify(rec, null, 2), "application/json");
    if (invite) {
      await writeBackupFile(`${root}/invite.json`, JSON.stringify(invite, null, 2), "application/json");
    }
    if (archiveJson != null) {
      await writeBackupFile(`${root}/archive.json`, archiveJson, "application/json");
    }
    if (archiveMd != null) {
      await writeBackupFile(`${root}/archive.md`, archiveMd, "text/markdown; charset=utf-8");
    }
    if (archiveTxt != null) {
      await writeBackupFile(`${root}/archive.txt`, archiveTxt, "text/plain; charset=utf-8");
    }
    for (const photo of photoBodies) {
      await writeBackupFile(photo.backupPathname, photo.body, photo.contentType);
    }
  } catch {
    return { ok: false, status: 500, error: "Could not back up this review card." };
  }

  const toDelete: string[] = [
    ...photos,
    archives.json,
    archives.md,
    archives.txt,
    inquiryPath(id),
  ];
  if (invite && invitePathname && inviteIsUnused(invite) && (!invite.inquiryId || invite.inquiryId === id)) {
    toDelete.push(invitePathname);
  }

  for (const pathname of toDelete) {
    if (pathname.startsWith("contracts/") || pathname.startsWith("contracts/executed/")) {
      return { ok: false, status: 500, error: "Could not delete this review card." };
    }
  }

  try {
    await del(toDelete);
  } catch {
    return { ok: false, status: 500, error: "Could not delete this review card." };
  }

  return { ok: true, id };
}
