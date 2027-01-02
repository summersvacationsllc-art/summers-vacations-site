import { copy, del, get, head, list, put } from "@/lib/blob";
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
  | { ok: true; id: string; backupPath: string }
  | { ok: false; status: number; error: string; backupPath?: string };

type BackupObject = {
  source: string;
  backup: string;
  size: number;
};

type DeleteManifest = {
  operationId: string;
  inquiryId: string;
  deletedAt: string;
  completedAt: string;
  inquiryName: string;
  objects: BackupObject[];
  deletePathnames: string[];
};

type DeleteClaim = {
  inquiryId: string;
  operationId: string;
  startedAt: string;
};

const NO_CACHE = { access: "private" as const, useCache: false };

/** Same charset as getInquiry, plus a ban on `..` so ids cannot walk out of inquiries/. */
export function isSafeInquiryId(id: string): boolean {
  return typeof id === "string" && id.length > 0 && id.length <= 200 && /^[A-Za-z0-9._-]+$/.test(id) && !id.includes("..");
}

export function deleteClaimPath(id: string): string {
  return `deleting/${id}.json`;
}

export function confirmationMatches(typed: string, ownerName: string): boolean {
  const got = typed.trim().toLowerCase();
  return got === "delete" || got === ownerName.trim().toLowerCase();
}

function isSafeInviteToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{16,80}$/.test(token);
}

function archivePaths(id: string): { json: string; md: string; txt: string } {
  const base = `archives/owner-reviews/${id}`;
  return { json: `${base}.json`, md: `${base}.md`, txt: `${base}.txt` };
}

function backupRoot(id: string, operationId: string): string {
  return `archives/deleted-inquiries/${id}/${operationId}`;
}

function ownedPhotoPath(id: string, pathname: string): boolean {
  return (
    isPhotoPath(pathname) &&
    pathname.startsWith(`inquiries/photos/${id}/`) &&
    !pathname.includes("..") &&
    !pathname.includes("*")
  );
}

function photoBackupName(pathname: string): string | null {
  const base = pathname.split("/").pop() || "";
  if (!/^[A-Za-z0-9._-]+$/.test(base)) return null;
  return base;
}

function inquiryLooksSigned(rec: OwnerInquiry): boolean {
  return (
    rec.status === "signed" ||
    Boolean(rec.contractId && String(rec.contractId).trim()) ||
    Boolean(rec.signedAt && String(rec.signedAt).trim())
  );
}

function inviteLooksUsed(inv: ContractInvite): boolean {
  return Boolean(inv.usedAt) || Boolean(inv.contractId && String(inv.contractId).trim());
}

async function readText(pathname: string): Promise<string | null> {
  const res = await get(pathname, NO_CACHE);
  if (!res || res.statusCode !== 200) return null;
  return new Response(res.stream).text();
}

async function readJson<T>(pathname: string): Promise<T | null> {
  const text = await readText(pathname);
  if (text == null) return null;
  return JSON.parse(text) as T;
}

async function writeJson(pathname: string, data: unknown, overwrite: boolean): Promise<void> {
  await put(pathname, JSON.stringify(data, null, 2), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: overwrite,
  });
}

export async function readDeleteClaim(id: string): Promise<DeleteClaim | null> {
  if (!isSafeInquiryId(id)) return null;
  try {
    return await readJson<DeleteClaim>(deleteClaimPath(id));
  } catch {
    return { inquiryId: id, operationId: "unreadable", startedAt: new Date().toISOString() };
  }
}

export async function inquiryHasDeleteClaim(id: string): Promise<boolean> {
  const claim = await readDeleteClaim(id);
  return Boolean(claim);
}

/** Signing must stop if the review card is gone or a delete is in progress. */
export async function inquiryBlockedForSigning(inquiryId: string): Promise<string | null> {
  if (!isSafeInquiryId(inquiryId)) return "This agreement link is no longer valid.";
  if (await inquiryHasDeleteClaim(inquiryId)) {
    return "This agreement link is no longer valid.";
  }
  try {
    const rec = await readJson<OwnerInquiry>(inquiryPath(inquiryId));
    if (!rec || rec.id !== inquiryId) return "This agreement link is no longer valid.";
  } catch {
    return "This agreement link is no longer valid.";
  }
  return null;
}

async function listContractJsonPathnames(): Promise<string[]> {
  const out: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "contracts/", cursor, limit: 100 });
    for (const blob of page.blobs) {
      if (blob.pathname.endsWith(".json")) out.push(blob.pathname);
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

async function contractReferencesInquiry(inquiryId: string): Promise<boolean> {
  const paths = await listContractJsonPathnames();
  for (const pathname of paths) {
    const rec = await readJson<{ inquiryId?: string | null }>(pathname);
    if (!rec) {
      throw new Error("Could not read a stored contract.");
    }
    if (rec.inquiryId === inquiryId) return true;
  }
  return false;
}

async function loadInviteForDelete(rec: OwnerInquiry): Promise<ContractInvite | null> {
  if (!rec.inviteToken) return null;
  if (!isSafeInviteToken(rec.inviteToken)) {
    throw new Error("Invite token is invalid.");
  }
  const invite = await readJson<ContractInvite>(invitePath(rec.inviteToken));
  if (!invite) {
    throw new Error("Invite record could not be read.");
  }
  if (invite.inquiryId && invite.inquiryId !== rec.id) {
    throw new Error("Invite record does not match this review card.");
  }
  return invite;
}

async function signedBlockReason(rec: OwnerInquiry): Promise<string | null> {
  if (inquiryLooksSigned(rec)) return SIGNED_DELETE_BLOCKED;
  const invite = await loadInviteForDelete(rec);
  if (invite && inviteLooksUsed(invite)) return SIGNED_DELETE_BLOCKED;
  if (await contractReferencesInquiry(rec.id)) return SIGNED_DELETE_BLOCKED;
  return null;
}

async function verifyCopy(source: string, backup: string): Promise<BackupObject> {
  const src = await head(source);
  const dst = await head(backup);
  if (!src || !dst || src.size !== dst.size) {
    throw new Error("Backup verification failed.");
  }
  return { source, backup, size: dst.size };
}

async function copyAndVerify(source: string, backup: string, contentType: string): Promise<BackupObject> {
  const existing = await head(backup);
  if (!existing) {
    await copy(source, backup, {
      access: "private",
      contentType,
      addRandomSuffix: false,
      allowOverwrite: false,
    });
  }
  return verifyCopy(source, backup);
}

async function findExistingManifest(id: string, operationId: string): Promise<DeleteManifest | null> {
  const pathname = `${backupRoot(id, operationId)}/manifest.json`;
  try {
    return await readJson<DeleteManifest>(pathname);
  } catch {
    throw new Error("Existing backup manifest could not be read.");
  }
}

async function writeBackup(
  rec: OwnerInquiry,
  invite: ContractInvite | null,
  operationId: string,
): Promise<DeleteManifest> {
  const root = backupRoot(rec.id, operationId);
  const objects: BackupObject[] = [];
  const deletePathnames: string[] = [];

  const inquirySrc = inquiryPath(rec.id);
  objects.push(await copyAndVerify(inquirySrc, `${root}/inquiry.json`, "application/json"));
  deletePathnames.push(inquirySrc);

  if (invite && rec.inviteToken) {
    const inviteSrc = invitePath(rec.inviteToken);
    objects.push(await copyAndVerify(inviteSrc, `${root}/invite.json`, "application/json"));
    if (!inviteLooksUsed(invite)) deletePathnames.push(inviteSrc);
  }

  const archives = archivePaths(rec.id);
  for (const [kind, src, ctype] of [
    ["json", archives.json, "application/json"],
    ["md", archives.md, "text/markdown; charset=utf-8"],
    ["txt", archives.txt, "text/plain; charset=utf-8"],
  ] as const) {
    const meta = await head(src);
    if (!meta) continue;
    objects.push(await copyAndVerify(src, `${root}/archive.${kind}`, ctype));
    deletePathnames.push(src);
  }

  for (const photo of rec.photoPathnames || []) {
    if (!ownedPhotoPath(rec.id, photo)) {
      throw new Error("Photo path is not owned by this review card.");
    }
    const name = photoBackupName(photo);
    if (!name) throw new Error("Photo path is not safe to back up.");
    const meta = await head(photo);
    if (!meta) {
      throw new Error("A listed photo could not be backed up.");
    }
    objects.push(await copyAndVerify(photo, `${root}/photos/${name}`, meta.contentType));
    deletePathnames.push(photo);
  }

  const manifest: DeleteManifest = {
    operationId,
    inquiryId: rec.id,
    deletedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    inquiryName: rec.name,
    objects,
    deletePathnames,
  };
  await writeJson(`${root}/manifest.json`, manifest, false);
  const written = await readJson<DeleteManifest>(`${root}/manifest.json`);
  if (!written || written.operationId !== operationId) {
    throw new Error("Backup manifest could not be verified.");
  }
  return written;
}

async function remainingDeletes(manifest: DeleteManifest): Promise<string[]> {
  const left: string[] = [];
  for (const pathname of manifest.deletePathnames) {
    if (pathname.startsWith("contracts/")) continue;
    if (await head(pathname)) left.push(pathname);
  }
  return left;
}

/**
 * PIN-authenticated callers delete one owner inquiry after a verified backup.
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
    return { ok: false, status: 500, error: "Could not read this review card." };
  }
  if (!rec || rec.id !== id) {
    return { ok: false, status: 404, error: "Not found." };
  }

  let blocked: string | null;
  try {
    blocked = await signedBlockReason(rec);
  } catch {
    return { ok: false, status: 500, error: "Could not confirm whether this owner has a signed contract." };
  }
  if (blocked) return { ok: false, status: 409, error: blocked };

  let claim = await readDeleteClaim(id);
  if (!claim) {
    claim = {
      inquiryId: id,
      operationId: crypto.randomUUID(),
      startedAt: new Date().toISOString(),
    };
    try {
      await writeJson(deleteClaimPath(id), claim, false);
    } catch {
      claim = await readDeleteClaim(id);
      if (!claim) return { ok: false, status: 500, error: "Could not start delete." };
    }
  }

  const backupPath = backupRoot(id, claim.operationId);
  let manifest: DeleteManifest | null = null;
  try {
    manifest = await findExistingManifest(id, claim.operationId);
    if (!manifest) {
      const invite = await loadInviteForDelete(rec);
      manifest = await writeBackup(rec, invite, claim.operationId);
    }
  } catch {
    return {
      ok: false,
      status: 500,
      error: "Could not back up this review card.",
      backupPath,
    };
  }

  let latest: OwnerInquiry | null = null;
  try {
    latest = await readJson<OwnerInquiry>(inquiryPath(id));
    if (!latest || latest.id !== id) {
      return { ok: false, status: 409, error: "This review card changed before it could be deleted.", backupPath };
    }
    const again = await signedBlockReason(latest);
    if (again) return { ok: false, status: 409, error: again, backupPath };
    if (JSON.stringify(latest) !== JSON.stringify(rec)) {
      return { ok: false, status: 409, error: "This review card changed before it could be deleted.", backupPath };
    }
  } catch {
    return {
      ok: false,
      status: 500,
      error: "Could not confirm whether this owner has a signed contract.",
      backupPath,
    };
  }

  const toDelete = await remainingDeletes(manifest);
  for (const pathname of toDelete) {
    if (pathname.startsWith("contracts/")) {
      return { ok: false, status: 500, error: "Could not delete this review card.", backupPath };
    }
  }

  try {
    if (toDelete.length) await del(toDelete);
  } catch {
    return {
      ok: false,
      status: 500,
      error: "Could not delete this review card.",
      backupPath,
    };
  }

  const stillThere = await remainingDeletes(manifest);
  if (stillThere.length) {
    return {
      ok: false,
      status: 500,
      error: "Could not delete this review card.",
      backupPath,
    };
  }

  return { ok: true, id, backupPath };
}

export async function writeDeleteAudit(entry: {
  inquiryId: string;
  inquiryName: string;
  backupPath: string | null;
  outcome: string;
}): Promise<void> {
  const at = new Date().toISOString();
  const stamp = at.replace(/[:.]/g, "-");
  const safeId = isSafeInquiryId(entry.inquiryId) ? entry.inquiryId : "invalid";
  const pathname = `archives/delete-audit/${stamp}-${safeId}-${crypto.randomUUID().slice(0, 8)}.json`;
  await writeJson(
    pathname,
    {
      at,
      inquiryId: entry.inquiryId,
      inquiryName: entry.inquiryName,
      backupPath: entry.backupPath,
      outcome: entry.outcome,
    },
    false,
  );
}
