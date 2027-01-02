import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { ContractInvite, OwnerInquiry } from "./owner-inquiries.ts";

process.env.CONTRACTS_LOG_PIN = "desk-test-pin";
delete process.env.VERCEL;

const { cookieToken } = await import("./contracts-auth.ts");
const { SIGNED_DELETE_BLOCKED, deleteOwnerInquiry } = await import("./inquiry-delete.ts");
const { DELETE } = await import("../app/api/owner-inquiries/[id]/delete/route.ts");

const ID = "2026-12-01T12-00-00-000Z-jane-owner-abcd1234";
const OTHER_ID = "2026-12-02T12-00-00-000Z-other-owner-ffff9999";
const TOKEN = "a".repeat(32);
const OTHER_TOKEN = "b".repeat(32);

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

function authedReq(id: string): Request {
  return new Request(`http://local/api/owner-inquiries/${id}/delete`, {
    method: "DELETE",
    headers: { cookie: `sv_contracts_log=${cookieToken()}` },
  });
}

test("PIN required", async () => {
  await withStore(async (dir) => {
    const rec = inquiry({ id: ID, name: "Jane Owner" });
    await seedCard(dir, rec);
    const res = await DELETE(new Request(`http://local/api/owner-inquiries/${ID}/delete`, { method: "DELETE" }), {
      params: Promise.resolve({ id: ID }),
    });
    assert.equal(res.status, 401);
    const data = await res.json();
    assert.equal(data.error, "PIN required.");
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
    await seedCard(dir, rec, {
      invite: {
        token: TOKEN,
        inquiryId: ID,
        name: rec.name,
        email: rec.email,
        phone: rec.phone,
        address: rec.address,
        createdAt: rec.submittedAt,
        usedAt: rec.submittedAt,
        contractId: "contract-1",
      },
    });
    await putFile(dir, "contracts/contract-1.json", JSON.stringify({ id: "contract-1" }));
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
    assert.equal(existsSync(path.join(dir, `archives/deleted-inquiries/${ID}/backup.json`)), false);

    const routeRes = await DELETE(authedReq(ID), { params: Promise.resolve({ id: ID }) });
    assert.equal(routeRes.status, 409);
    const body = await routeRes.json();
    assert.equal(body.error, "This owner has a signed contract on file and can't be deleted here");
  });
});

test("backup is written before delete, and a backup failure leaves the card", async () => {
  await withStore(async (dir) => {
    const photo = `inquiries/photos/${ID}/0-abcd1234.jpg`;
    const rec = inquiry({ id: ID, name: "Jane Owner", photoPathnames: [photo], inviteToken: TOKEN });
    await seedCard(dir, rec, {
      photoBytes: "jpeg-bytes",
      invite: {
        token: TOKEN,
        inquiryId: ID,
        name: rec.name,
        email: rec.email,
        phone: rec.phone,
        address: rec.address,
        createdAt: rec.submittedAt,
        usedAt: null,
        contractId: null,
      },
    });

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
    await seedCard(dir, rec, {
      photoBytes: "jpeg-bytes",
      invite: {
        token: TOKEN,
        inquiryId: ID,
        name: rec.name,
        email: rec.email,
        phone: rec.phone,
        address: rec.address,
        createdAt: rec.submittedAt,
        usedAt: null,
        contractId: null,
      },
    });
    const result = await deleteOwnerInquiry(ID);
    assert.equal(result.ok, true);
    const backup = JSON.parse(await readFile(path.join(dir, `archives/deleted-inquiries/${ID}/backup.json`), "utf8"));
    assert.equal(typeof backup.deletedAt, "string");
    assert.equal(backup.inquiry.id, ID);
    assert.equal(backup.invite.token, TOKEN);
    assert.equal(backup.archives.md.includes("Jane Owner"), true);
    assert.equal(await readFile(path.join(dir, `archives/deleted-inquiries/${ID}/photos/0-abcd1234.jpg`), "utf8"), "jpeg-bytes");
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
    await seedCard(dir, rec, {
      invite: {
        token: TOKEN,
        inquiryId: ID,
        name: rec.name,
        email: rec.email,
        phone: rec.phone,
        address: rec.address,
        createdAt: rec.submittedAt,
        usedAt: null,
        contractId: null,
      },
    });
    await seedCard(dir, other, {
      invite: {
        token: OTHER_TOKEN,
        inquiryId: OTHER_ID,
        name: other.name,
        email: other.email,
        phone: other.phone,
        address: other.address,
        createdAt: other.submittedAt,
        usedAt: null,
        contractId: null,
      },
    });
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
    assert.equal(existsSync(path.join(dir, `archives/deleted-inquiries/${ID}/backup.json`)), true);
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
