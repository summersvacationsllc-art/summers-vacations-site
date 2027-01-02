import { test } from "node:test";
import assert from "node:assert/strict";
import { chmod, mkdtemp, mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { ContractInvite, OwnerInquiry } from "./owner-inquiries.ts";

process.env.CONTRACTS_LOG_PIN = "desk-test-pin";
delete process.env.VERCEL;

const { cookieToken } = await import("./contracts-auth.ts");
const { SIGNED_DELETE_BLOCKED, deleteOwnerInquiry, inquiryBlockedForSigning, inquiryHasDeleteClaim } = await import(
  "./inquiry-delete.ts"
);
const { DELETE } = await import("../app/api/owner-inquiries/[id]/delete/route.ts");
const { POST: CANCEL } = await import("../app/api/owner-inquiries/[id]/delete/cancel/route.ts");
const { POST: LOGIN } = await import("../app/api/contracts/log/login/route.ts");
const { isSameOriginRequest } = await import("./contracts-pin-limit.ts");

const ID = "2026-12-01T12-00-00-000Z-jane-owner-abcd1234";
const OTHER_ID = "2026-12-02T12-00-00-000Z-other-owner-ffff9999";
const TOKEN = "a".repeat(32);
const OTHER_TOKEN = "b".repeat(32);
const PIN = "desk-test-pin";

function inquiry(partial: Partial<OwnerInquiry> & Pick<OwnerInquiry, "id" | "name">): OwnerInquiry {
  return {
    submittedAt: "2026-12-01T12:00:00.000Z",
    source: "website",
    email: "jane@example.com",
    phone: "4175550100",
    address: "123 Lake Rd",
    area: "Branson",
    listingUrl: "",
    sleeps: "6",
    beds: "3",
    notes: "deck",
    photoPathnames: [],
    status: "pending",
    inviteToken: null,
    declinedNote: "",
    ip: "",
    ...partial,
  };
}

function inviteFor(rec: OwnerInquiry, token: string, extra?: Partial<ContractInvite>): ContractInvite {
  return {
    token,
    inquiryId: rec.id,
    name: rec.name,
    email: rec.email,
    phone: rec.phone,
    address: rec.address,
    createdAt: rec.submittedAt,
    usedAt: null,
    contractId: null,
    ...extra,
  };
}

async function withStore(fn: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(path.join(tmpdir(), "inq-del-"));
  const prevDir = process.env.LOCAL_BLOB_DIR;
  process.env.LOCAL_BLOB_DIR = dir;
  try {
    await fn(dir);
  } finally {
    if (prevDir === undefined) delete process.env.LOCAL_BLOB_DIR;
    else process.env.LOCAL_BLOB_DIR = prevDir;
  }
}

async function putFile(dir: string, pathname: string, body: string | Buffer, contentType = "application/json") {
  const full = path.join(dir, pathname);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, body);
  await writeFile(`${full}.ctype`, contentType);
}

async function seedCard(
  dir: string,
  rec: OwnerInquiry,
  opts?: { invite?: ContractInvite; photoBytes?: string; archives?: boolean },
) {
  await putFile(dir, `inquiries/${rec.id}.json`, JSON.stringify(rec));
  if (opts?.archives !== false) {
    await putFile(dir, `archives/owner-reviews/${rec.id}.json`, JSON.stringify(rec, null, 2));
    await putFile(dir, `archives/owner-reviews/${rec.id}.md`, `# ${rec.name}\n`, "text/markdown");
    await putFile(dir, `archives/owner-reviews/${rec.id}.txt`, `${rec.name}\n`, "text/plain");
  }
  if (opts?.invite) {
    await putFile(dir, `invites/${opts.invite.token}.json`, JSON.stringify(opts.invite));
  }
  for (const photo of rec.photoPathnames) {
    await putFile(dir, photo, Buffer.from(opts?.photoBytes || "photo-bytes"), "image/jpeg");
  }
}

function originHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    host: "localhost",
    origin: "http://localhost",
    "sec-fetch-site": "same-origin",
    cookie: `sv_contracts_log=${cookieToken()}`,
    "content-type": "application/json",
    ...extra,
  };
}

function authedReq(id: string, body: unknown = { pin: PIN, confirmation: "DELETE" }): Request {
  return new Request(`http://localhost/api/owner-inquiries/${id}/delete`, {
    method: "DELETE",
    headers: originHeaders(),
    body: JSON.stringify(body),
  });
}

async function findManifest(dir: string, id: string): Promise<string | null> {
  const root = path.join(dir, "archives/deleted-inquiries", id);
  if (!existsSync(root)) return null;
  const ops = await readdir(root);
  for (const op of ops) {
    const manifest = path.join(root, op, "manifest.json");
    if (existsSync(manifest)) return manifest;
  }
  return null;
}

test("PIN required", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner" });
    await seedCard(dir, rec);
    const res = await DELETE(
      new Request(`http://localhost/api/owner-inquiries/${ID}/delete`, {
        method: "DELETE",
        headers: { host: "localhost", origin: "http://localhost", "sec-fetch-site": "same-origin", "content-type": "application/json" },
        body: JSON.stringify({ pin: PIN, confirmation: "DELETE" }),
      }),
      { params: Promise.resolve({ id: ID }) },
    );
    assert.equal(res.status, 401);
    const data = await res.json();
    assert.equal(data.error, "PIN required.");
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
  });
});

test("bare authenticated DELETE is rejected", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner" });
    await seedCard(dir, rec);
    const res = await DELETE(
      new Request(`http://localhost/api/owner-inquiries/${ID}/delete`, {
        method: "DELETE",
        headers: originHeaders(),
      }),
      { params: Promise.resolve({ id: ID }) },
    );
    assert.equal(res.status, 400);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
  });
});

test("signed record is blocked and nothing is deleted", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({
      id: ID,
      name: "Jane Owner",
      status: "signed",
      contractId: "contract-1",
      inviteToken: TOKEN,
    });
    await seedCard(dir, rec, { invite: inviteFor(rec, TOKEN, { usedAt: rec.submittedAt, contractId: "contract-1" }) });
    await putFile(dir, "contracts/contract-1.json", JSON.stringify({ id: "contract-1", inquiryId: ID }));
    await putFile(dir, "contracts/executed/contract-1.pdf", Buffer.from("%PDF"), "application/pdf");

    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.status, 409);
      assert.equal(result.error, SIGNED_DELETE_BLOCKED);
    }
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
    assert.equal(existsSync(path.join(dir, `invites/${TOKEN}.json`)), true);
    assert.equal(existsSync(path.join(dir, "contracts/contract-1.json")), true);
    assert.equal(existsSync(path.join(dir, "contracts/executed/contract-1.pdf")), true);

    const routeRes = await DELETE(authedReq(ID), { params: Promise.resolve({ id: ID }) });
    assert.equal(routeRes.status, 409);
    const body = await routeRes.json();
    assert.equal(body.error, "This owner has a signed contract on file and can't be deleted here");
  });
});

test("invite-only signed inquiry is blocked", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner", status: "approved", inviteToken: TOKEN });
    await seedCard(dir, rec, { invite: inviteFor(rec, TOKEN, { usedAt: "2026-12-02T00:00:00.000Z", contractId: "contract-1" }) });
    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 409);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
    const routeRes = await DELETE(authedReq(ID), { params: Promise.resolve({ id: ID }) });
    assert.equal(routeRes.status, 409);
  });
});

test("contract-only reference is blocked", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner", status: "approved" });
    await seedCard(dir, rec);
    await putFile(dir, "contracts/executed/orphan.json", JSON.stringify({ id: "orphan", inquiryId: ID }));
    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 409);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
    assert.equal(existsSync(path.join(dir, "contracts/executed/orphan.json")), true);
  });
});

test("corrupt invite fails closed", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner", inviteToken: TOKEN });
    await seedCard(dir, rec);
    await putFile(dir, `invites/${TOKEN}.json`, "{not-json");
    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 500);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
    const routeRes = await DELETE(authedReq(ID), { params: Promise.resolve({ id: ID }) });
    assert.notEqual(routeRes.status, 200);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
  });
});

test("signedAt alone is blocked", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner", signedAt: "2026-12-02T00:00:00.000Z" });
    await seedCard(dir, rec);
    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 409);
  });
});

test("backup is written before delete, and a backup failure leaves the card", async () => {
  await withStore(async (dir) => {
    const photo = `inquiries/photos/${ID}/0-abcd1234.jpg`;
    const rec = inquiry({ id: ID, name: "Jane Owner", photoPathnames: [photo], inviteToken: TOKEN });
    await seedCard(dir, rec, { photoBytes: "jpeg-bytes", invite: inviteFor(rec, TOKEN) });

    await mkdir(path.join(dir, "archives"), { recursive: true });
    await writeFile(path.join(dir, "archives/deleted-inquiries"), "not-a-directory");
    const blocked = await deleteOwnerInquiry(ID);
    assert.equal(blocked.ok, false);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
    assert.equal(existsSync(path.join(dir, photo)), true);
    assert.equal(existsSync(path.join(dir, `invites/${TOKEN}.json`)), true);
    assert.equal(existsSync(path.join(dir, `archives/owner-reviews/${ID}.json`)), true);
  });

  await withStore(async (dir) => {
    const photo = `inquiries/photos/${ID}/0-abcd1234.jpg`;
    const rec = inquiry({ id: ID, name: "Jane Owner", photoPathnames: [photo], inviteToken: TOKEN });
    await seedCard(dir, rec, { photoBytes: "jpeg-bytes", invite: inviteFor(rec, TOKEN) });
    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    const manifestPath = await findManifest(dir, ID);
    assert.ok(manifestPath);
    const backup = JSON.parse(await readFile(manifestPath, "utf8"));
    assert.equal(typeof backup.deletedAt, "string");
    assert.equal(backup.inquiryId, ID);
    assert.equal(await readFile(path.join(dir, result.backupPath, "photos/0-abcd1234.jpg"), "utf8"), "jpeg-bytes");
    assert.equal(existsSync(path.join(dir, result.backupPath, "inquiry.json")), true);
    assert.equal(existsSync(path.join(dir, result.backupPath, "invite.json")), true);
  });
});

test("missing listed photo is not deleted", async () => {
  await withStore(async (dir) => {
    const photo = `inquiries/photos/${ID}/0-abcd1234.jpg`;
    const rec = inquiry({ id: ID, name: "Jane Owner", photoPathnames: [photo] });
    await seedCard(dir, rec, { archives: true });
    await unlink(path.join(dir, photo));
    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, false);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
    assert.equal(await inquiryHasDeleteClaim(ID), false);
    assert.equal(await inquiryBlockedForSigning(ID), null);
  });
});

async function plantCompletedBackup(
  dir: string,
  rec: OwnerInquiry,
  invite: ContractInvite | null,
  operationId: string,
) {
  const root = `archives/deleted-inquiries/${rec.id}/${operationId}`;
  const objects: { source: string; backup: string; size: number }[] = [];
  const deletePathnames: string[] = [];
  const add = async (source: string, backup: string) => {
    const body = await readFile(path.join(dir, source));
    await putFile(dir, backup, body);
    objects.push({ source, backup, size: body.length });
    deletePathnames.push(source);
  };
  if (invite) await add(`invites/${invite.token}.json`, `${root}/invite.json`);
  await add(`archives/owner-reviews/${rec.id}.json`, `${root}/archive.json`);
  await add(`archives/owner-reviews/${rec.id}.md`, `${root}/archive.md`);
  await add(`archives/owner-reviews/${rec.id}.txt`, `${root}/archive.txt`);
  for (const photo of rec.photoPathnames) {
    await add(photo, `${root}/photos/${photo.split("/").pop()}`);
  }
  await add(`inquiries/${rec.id}.json`, `${root}/inquiry.json`);
  await putFile(
    dir,
    `${root}/manifest.json`,
    JSON.stringify({
      operationId,
      inquiryId: rec.id,
      deletedAt: rec.submittedAt,
      completedAt: rec.submittedAt,
      inquiryName: rec.name,
      inviteToken: rec.inviteToken,
      objects,
      deletePathnames,
    }),
  );
  await putFile(
    dir,
    `deleting/${rec.id}.json`,
    JSON.stringify({ inquiryId: rec.id, operationId, startedAt: "2020-01-01T00:00:00.000Z" }),
  );
  return root;
}

test("retry finishes when only the inquiry JSON is already gone", async () => {
  await withStore(async (dir) => {
    const photo = `inquiries/photos/${ID}/0-abcd1234.jpg`;
    const rec = inquiry({ id: ID, name: "Jane Owner", photoPathnames: [photo], inviteToken: TOKEN });
    const invite = inviteFor(rec, TOKEN);
    await seedCard(dir, rec, { invite, photoBytes: "jpeg-bytes" });
    await plantCompletedBackup(dir, rec, invite, "op-legacy");
    await unlink(path.join(dir, `inquiries/${ID}.json`));
    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, true);
    assert.equal(existsSync(path.join(dir, photo)), false);
    assert.equal(existsSync(path.join(dir, `invites/${TOKEN}.json`)), false);
    assert.equal(existsSync(path.join(dir, `archives/owner-reviews/${ID}.json`)), false);
    assert.equal(await inquiryHasDeleteClaim(ID), false);
  });
});

test("retry finishes when everything but the inquiry JSON is already gone", async () => {
  await withStore(async (dir) => {
    const photo = `inquiries/photos/${ID}/0-abcd1234.jpg`;
    const rec = inquiry({ id: ID, name: "Jane Owner", photoPathnames: [photo], inviteToken: TOKEN });
    const invite = inviteFor(rec, TOKEN);
    await seedCard(dir, rec, { invite, photoBytes: "jpeg-bytes" });
    await plantCompletedBackup(dir, rec, invite, "op-rest");
    await unlink(path.join(dir, photo));
    await unlink(path.join(dir, `invites/${TOKEN}.json`));
    await unlink(path.join(dir, `archives/owner-reviews/${ID}.json`));
    await unlink(path.join(dir, `archives/owner-reviews/${ID}.md`));
    await unlink(path.join(dir, `archives/owner-reviews/${ID}.txt`));
    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, true);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), false);
  });
});

test("retry finishes after a photo delete fails midway", async () => {
  await withStore(async (dir) => {
    const photoA = `inquiries/photos/${ID}/0-abcd1234.jpg`;
    const photoB = `inquiries/photos/${ID}/1-abcd1234.jpg`;
    const rec = inquiry({ id: ID, name: "Jane Owner", photoPathnames: [photoA, photoB] });
    await seedCard(dir, rec, { photoBytes: "jpeg-bytes" });
    await plantCompletedBackup(dir, rec, null, "op-mid");
    const photoDir = path.join(dir, `inquiries/photos/${ID}`);
    await chmod(photoDir, 0o555);
    const first = await deleteOwnerInquiry(ID);
    await chmod(photoDir, 0o755);
    assert.equal(first.ok, false);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
    const second = await deleteOwnerInquiry(ID);
    assert.equal(second.ok, true);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), false);
    assert.equal(existsSync(path.join(dir, photoB)), false);
  });
});

test("delete claim blocks signing", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner", inviteToken: TOKEN });
    await seedCard(dir, rec, { invite: inviteFor(rec, TOKEN) });
    await putFile(
      dir,
      `deleting/${ID}.json`,
      JSON.stringify({ inquiryId: ID, operationId: "op-1", startedAt: rec.submittedAt }),
    );
    assert.equal(await inquiryBlockedForSigning(ID), "This agreement link is no longer valid.");
  });
});

test("delete removes exactly the expected pathnames", async () => {
  await withStore(async (dir) => {
    const photo = `inquiries/photos/${ID}/0-abcd1234.jpg`;
    const otherPhoto = `inquiries/photos/${OTHER_ID}/0-ffff9999.jpg`;
    const rec = inquiry({ id: ID, name: "Jane Owner", photoPathnames: [photo], inviteToken: TOKEN });
    const other = inquiry({
      id: OTHER_ID,
      name: "Other Owner",
      photoPathnames: [otherPhoto],
      inviteToken: OTHER_TOKEN,
    });
    await seedCard(dir, rec, { invite: inviteFor(rec, TOKEN) });
    await seedCard(dir, other, { invite: inviteFor(other, OTHER_TOKEN) });
    await putFile(dir, "contracts/keep-me.json", JSON.stringify({ id: "keep-me" }));
    await putFile(dir, "contracts/executed/keep-me.pdf", Buffer.from("%PDF"), "application/pdf");

    const res = await DELETE(authedReq(ID), { params: Promise.resolve({ id: ID }) });
    assert.equal(res.status, 200);

    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), false);
    assert.equal(existsSync(path.join(dir, photo)), false);
    assert.equal(existsSync(path.join(dir, `invites/${TOKEN}.json`)), false);
    assert.equal(existsSync(path.join(dir, `archives/owner-reviews/${ID}.json`)), false);
    assert.equal(existsSync(path.join(dir, `archives/owner-reviews/${ID}.md`)), false);
    assert.equal(existsSync(path.join(dir, `archives/owner-reviews/${ID}.txt`)), false);

    assert.equal(existsSync(path.join(dir, `inquiries/${OTHER_ID}.json`)), true);
    assert.equal(existsSync(path.join(dir, otherPhoto)), true);
    assert.equal(existsSync(path.join(dir, `invites/${OTHER_TOKEN}.json`)), true);
    assert.equal(existsSync(path.join(dir, `archives/owner-reviews/${OTHER_ID}.json`)), true);
    assert.equal(existsSync(path.join(dir, "contracts/keep-me.json")), true);
    assert.equal(existsSync(path.join(dir, "contracts/executed/keep-me.pdf")), true);
    assert.ok(await findManifest(dir, ID));
  });
});

test("bad id is rejected", async () => {
  await withStore(async (dir) => {
    await putFile(dir, "contracts/secret.json", JSON.stringify({ id: "secret" }));
    for (const id of ["../contracts/secret", "*", "foo/bar", "foo..bar", ""]) {
      const result = await deleteOwnerInquiry(id);
      assert.equal(result.ok, false);
      if (!result.ok) assert.equal(result.status, 400);
      const res = await DELETE(authedReq(id), { params: Promise.resolve({ id }) });
      assert.equal(res.status, 400);
    }
    assert.equal(existsSync(path.join(dir, "contracts/secret.json")), true);
  });
});

test("already-deleted id returns not found", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner" });
    await seedCard(dir, rec);
    const first = await DELETE(authedReq(ID), { params: Promise.resolve({ id: ID }) });
    assert.equal(first.status, 200);
    const second = await DELETE(authedReq(ID), { params: Promise.resolve({ id: ID }) });
    assert.equal(second.status, 404);
    const data = await second.json();
    assert.equal(data.ok, false);
    assert.equal(data.error, "Not found.");
  });
});

test("wrong delete PIN stays on the desk and does not delete", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner" });
    await seedCard(dir, rec);
    const res = await DELETE(authedReq(ID, { pin: "wrong-pin", confirmation: "DELETE" }), {
      params: Promise.resolve({ id: ID }),
    });
    assert.equal(res.status, 403);
    const data = await res.json();
    assert.equal(data.error, "Wrong PIN.");
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
  });
});

test("unauthenticated delete does not write a blob audit", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner" });
    await seedCard(dir, rec);
    const res = await DELETE(
      new Request(`http://localhost/api/owner-inquiries/${ID}/delete`, {
        method: "DELETE",
        headers: { host: "localhost", origin: "http://localhost", "sec-fetch-site": "same-origin", "content-type": "application/json" },
        body: JSON.stringify({ pin: PIN, confirmation: "DELETE" }),
      }),
      { params: Promise.resolve({ id: ID }) },
    );
    assert.equal(res.status, 401);
    assert.equal(existsSync(path.join(dir, "archives/delete-audit")), false);
  });
});

test("origin allowlist accepts the live host and rejects a foreign origin", async () => {
  const ok = new Request("https://mybransonvacation.com/api/owner-inquiries/x/delete", {
    headers: {
      host: "mybransonvacation.com",
      origin: "https://mybransonvacation.com",
      "sec-fetch-site": "same-origin",
    },
  });
  const preview = new Request("https://summers-vacations-site-git-delete.vercel.app/api/owner-inquiries/x/delete", {
    headers: {
      host: "summers-vacations-site-git-delete.vercel.app",
      origin: "https://summers-vacations-site-git-delete.vercel.app",
      "sec-fetch-site": "same-origin",
    },
  });
  const bad = new Request("https://mybransonvacation.com/api/owner-inquiries/x/delete", {
    headers: {
      host: "mybransonvacation.com",
      origin: "https://evil.example",
      "sec-fetch-site": "same-origin",
    },
  });
  assert.equal(isSameOriginRequest(ok), true);
  assert.equal(isSameOriginRequest(preview), true);
  assert.equal(isSameOriginRequest(bad), false);
});

test("cancel releases a stuck claim when nothing was deleted", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner" });
    await seedCard(dir, rec);
    await putFile(
      dir,
      `deleting/${ID}.json`,
      JSON.stringify({ inquiryId: ID, operationId: "op-stuck", startedAt: "2020-01-01T00:00:00.000Z" }),
    );
    assert.equal(await inquiryBlockedForSigning(ID), "This agreement link is no longer valid.");
    const res = await CANCEL(
      new Request(`http://localhost/api/owner-inquiries/${ID}/delete/cancel`, {
        method: "POST",
        headers: originHeaders(),
        body: JSON.stringify({ pin: PIN }),
      }),
      { params: Promise.resolve({ id: ID }) },
    );
    assert.equal(res.status, 200);
    assert.equal(await inquiryHasDeleteClaim(ID), false);
    assert.equal(existsSync(path.join(dir, `inquiries/${ID}.json`)), true);
  });
});

test("login PIN is rate-limited after 5 failures", async () => {
  await withStore(async () => {
    for (let i = 0; i < 5; i++) {
      const res = await LOGIN(
        new Request("http://local/api/contracts/log/login", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9" },
          body: JSON.stringify({ pin: "wrong" }),
        }),
      );
      assert.equal(res.status, 401);
    }
    const blocked = await LOGIN(
      new Request("http://local/api/contracts/log/login", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9" },
        body: JSON.stringify({ pin: "wrong" }),
      }),
    );
    assert.equal(blocked.status, 429);
  });
});
