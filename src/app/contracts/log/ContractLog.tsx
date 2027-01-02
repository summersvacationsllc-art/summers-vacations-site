"use client";

import { useEffect, useState } from "react";
import type { ContractSummary, StoredContract } from "@/lib/contracts-store";
import type { OwnerInquiry } from "@/lib/owner-inquiries";
import { notifyBrianFromBrowser } from "@/lib/browser-mail";
import { ownerContractMailto } from "@/lib/contract-mail-copy";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

function openOwnerMailto(opts: { name: string; email: string; address: string; url: string }) {
  const href = ownerContractMailto(opts);
  window.location.href = href;
}

function statusBadge(status: string) {
  const s = status || "pending";
  const color =
    s === "signed"
      ? "bg-emerald-100 text-emerald-900"
      : s === "approved"
        ? "bg-sky-100 text-sky-900"
        : s === "declined"
          ? "bg-rose-100 text-rose-900"
          : "bg-amber-100 text-amber-900";
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${color}`}>
      {s}
    </span>
  );
}

async function downloadBlob(url: string, fallbackName: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    let msg = "Could not download.";
    try {
      const data = await res.json();
      if (data.error) msg = data.error;
    } catch {
      /* keep */
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const cd = res.headers.get("Content-Disposition") || "";
  const m = cd.match(/filename=\"([^\"]+)\"/);
  const filename = m?.[1] || fallbackName;
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

export function ContractLog() {
  const [pin, setPin] = useState("");
  const [needPin, setNeedPin] = useState(false);
  const [tab, setTab] = useState<"inquiries" | "signed">("inquiries");
  const [reviewFilter, setReviewFilter] = useState<"all" | "pending" | "approved" | "signed" | "declined">("all");
  const [inquiries, setInquiries] = useState<(OwnerInquiry & { deletePending?: boolean })[] | null>(null);
  const [contracts, setContracts] = useState<ContractSummary[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<StoredContract | null>(null);
  const [openInq, setOpenInq] = useState<(OwnerInquiry & { deletePending?: boolean }) | null>(null);
  const [copied, setCopied] = useState("");
  const [mailNote, setMailNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [direct, setDirect] = useState({ name: "", email: "", phone: "", address: "" });
  const [lastInvite, setLastInvite] = useState<{
    url: string;
    name: string;
    email: string;
    address: string;
    emailed: boolean;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<(OwnerInquiry & { deletePending?: boolean }) | null>(null);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteTyped, setDeleteTyped] = useState("");
  const [deletePin, setDeletePin] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteNote, setDeleteNote] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [cancelDeleteMode, setCancelDeleteMode] = useState(false);

  async function load() {
    setError("");
    const res = await fetch("/api/contracts/log", { credentials: "include" });
    if (res.status === 401) {
      setNeedPin(true);
      setInquiries(null);
      setContracts(null);
      return;
    }
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setError(data.error || "Could not load.");
      return;
    }
    setNeedPin(false);
    setInquiries(data.inquiries);
    setContracts(data.contracts);
  }

  useEffect(() => {
    load().catch(() => setError("Could not load."));
  }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/contracts/log/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ pin }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setError(data.error || "Wrong PIN.");
      return;
    }
    setPin("");
    await load();
  }

  async function openOne(id: string) {
    setError("");
    const res = await fetch(`/api/contracts/log/${encodeURIComponent(id)}`, { credentials: "include" });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setError(data.error || "Could not open.");
      return;
    }
    setOpen(data.record);
  }

  async function logout() {
    await fetch("/api/contracts/log/login", { method: "DELETE", credentials: "include" });
    setInquiries(null);
    setContracts(null);
    setOpen(null);
    setOpenInq(null);
    setLastInvite(null);
    setDeleteTarget(null);
    setDeleteStep(1);
    setDeleteTyped("");
    setDeletePin("");
    setDeleteNote("");
    setDeleteError("");
    setCancelDeleteMode(false);
    setNeedPin(true);
  }

  function confirmationReady(typed: string, name: string) {
    const got = typed.trim().toLowerCase();
    return got === "delete" || got === name.trim().toLowerCase();
  }

  function submittedInCentral(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-US", { timeZone: "America/Chicago" }) + " CT";
  }

  function cancelDelete() {
    if (deleteBusy) return;
    setDeleteTarget(null);
    setDeleteStep(1);
    setDeleteTyped("");
    setDeletePin("");
    setDeleteBusy(false);
    setDeleteError("");
    setCancelDeleteMode(false);
  }

  function startDelete(card: OwnerInquiry & { deletePending?: boolean }) {
    setError("");
    setMailNote("");
    setDeleteNote("");
    setDeleteError("");
    setDeleteTarget(card);
    setDeleteStep(1);
    setDeleteTyped("");
    setDeletePin("");
    setCancelDeleteMode(false);
  }

  async function permanentlyDelete() {
    if (!deleteTarget) return;
    if (!confirmationReady(deleteTyped, deleteTarget.name) || !deletePin.trim()) return;
    setError("");
    setDeleteError("");
    setDeleteBusy(true);
    try {
      const res = await fetch(`/api/owner-inquiries/${encodeURIComponent(deleteTarget.id)}/delete`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: deletePin, confirmation: deleteTyped }),
      });
      if (res.status === 401) {
        setNeedPin(true);
        setInquiries(null);
        setContracts(null);
        setOpenInq(null);
        setDeleteTarget(null);
        setDeleteStep(1);
        setDeleteTyped("");
        setDeletePin("");
        setDeleteError("");
        return;
      }
      let data: { ok?: boolean; error?: string } | null = null;
      try {
        data = await res.json();
      } catch {
        await load();
        setDeleteError("Could not read the delete response. The list was refreshed.");
        return;
      }
      if (!res.ok || !data?.ok) {
        setDeleteError(data?.error || "Could not delete.");
        return;
      }
      const goneId = deleteTarget.id;
      const goneName = deleteTarget.name;
      setInquiries((cur) => (cur ? cur.filter((i) => i.id !== goneId) : cur));
      setOpenInq((cur) => (cur && cur.id === goneId ? null : cur));
      setDeleteTarget(null);
      setDeleteStep(1);
      setDeleteTyped("");
      setDeletePin("");
      setDeleteError("");
      setDeleteNote(`Deleted ${goneName}.`);
    } catch {
      setDeleteError("Network error while deleting. Try again.");
    } finally {
      setDeleteBusy(false);
    }
  }

  async function cancelStuckDelete() {
    if (!openInq || !deletePin.trim()) return;
    setDeleteError("");
    setDeleteBusy(true);
    try {
      const res = await fetch(`/api/owner-inquiries/${encodeURIComponent(openInq.id)}/delete/cancel`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: deletePin }),
      });
      if (res.status === 401) {
        setNeedPin(true);
        setInquiries(null);
        setContracts(null);
        setOpenInq(null);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setDeleteError(data.error || "Could not cancel the delete.");
        return;
      }
      setDeletePin("");
      setCancelDeleteMode(false);
      setDeleteTarget(null);
      setDeleteNote("Delete cancelled.");
      await load();
      setOpenInq((cur) => (cur ? { ...cur, deletePending: false } : cur));
    } catch {
      setDeleteError("Network error while cancelling. Try again.");
    } finally {
      setDeleteBusy(false);
    }
  }

  async function finishInvite(opts: {
    url: string;
    name: string;
    email: string;
    address: string;
    emailed: boolean;
    emailError?: string | null;
    subject: string;
  }) {
    setLastInvite({
      url: opts.url,
      name: opts.name,
      email: opts.email,
      address: opts.address,
      emailed: opts.emailed,
    });
    const didCopy = await copyText(opts.url);
    if (didCopy) setCopied(opts.url);
    else setCopied("");

    // Server Resend is primary. Only open local Mail if the server could not send.
    if (!opts.emailed && opts.email) {
      openOwnerMailto({
        name: opts.name,
        email: opts.email,
        address: opts.address,
        url: opts.url,
      });
    }

    // Server already emails Brian a "Contract link emailed" notice; the browser copy is only a fallback.
    if (!opts.emailed) await notifyBrianFromBrowser({
      subject: opts.subject,
      replyTo: opts.email,
      message: [
        opts.emailed
          ? `The agreement link was emailed to ${opts.email} (Resend).`
          : `Server could not email the owner${opts.emailError ? ` (${opts.emailError})` : ""}. Mail.app / mailto was opened from this device with the letter + link.`,
        "",
        opts.url,
        "",
        "Open: https://mybransonvacation.com/contracts/log",
      ].join("\n"),
    });

    setMailNote(
      opts.emailed
        ? `Emailed the contract link to ${opts.email}. ${didCopy ? "Link also copied." : "Copy failed — use the blue link below."}`
        : `Server email failed${opts.emailError ? ` (${opts.emailError})` : ""}. Mail app opened as backup. ${didCopy ? "Link also copied." : "Use the blue link below."}`,
    );
  }

  async function approve(id: string) {
    setError("");
    setBusy(true);
    setMailNote("");
    try {
      const res = await fetch(`/api/owner-inquiries/${encodeURIComponent(id)}/invite`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not approve.");
        return;
      }
      const name = openInq?.name || "";
      const email = openInq?.email || "";
      const address = openInq?.address || "";
      await finishInvite({
        url: data.url,
        name,
        email,
        address,
        emailed: Boolean(data.emailed),
        emailError: data.emailError,
        subject: `Contract approved: ${name} — ${address}`,
      });
      await load();
      setOpenInq((cur) =>
        cur && cur.id === id
          ? {
              ...cur,
              status: "approved",
              inviteToken: data.token,
              inviteEmailedAt: data.emailed ? new Date().toISOString() : null,
              inviteEmailError: data.emailed ? null : data.emailError || "email failed",
            }
          : cur,
      );
    } catch {
      setError("Network error while approving. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function decline(id: string) {
    setError("");
    const res = await fetch(`/api/owner-inquiries/${encodeURIComponent(id)}/decline`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: "" }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setError(data.error || "Could not decline.");
      return;
    }
    await load();
    setOpenInq(null);
  }

  async function directInvite(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    setMailNote("");
    try {
      const res = await fetch("/api/owner-inquiries/direct-invite", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(direct),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not create invite.");
        return;
      }
      await finishInvite({
        url: data.url,
        name: direct.name,
        email: direct.email,
        address: direct.address,
        emailed: Boolean(data.emailed),
        emailError: data.emailError,
        subject: `Contract link created: ${direct.name} — ${direct.address}`,
      });
      setDirect({ name: "", email: "", phone: "", address: "" });
    } catch {
      setError("Network error while creating invite. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (open) {
    const signed = open;
    async function downloadSigned(format: "txt" | "docx" | "pdf") {
      setError("");
      try {
        await downloadBlob(
          `/api/contracts/log/${encodeURIComponent(signed.id)}/download?format=${format}`,
          `cohosting-agreement.${format}`,
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : "Network error while downloading.");
      }
    }

    async function resendSigned(to: "signer" | "brian") {
      setError("");
      setMailNote("");
      try {
        const res = await fetch(`/api/contracts/log/${encodeURIComponent(signed.id)}/resend`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ to }),
        });
        const data = (await res.json()) as { ok: boolean; to?: string[]; error?: string | null; execution?: StoredContract["execution"] };
        if (data.execution) setOpen({ ...signed, execution: data.execution });
        if (!res.ok || !data.ok) setError(data.error || "Could not send.");
        else setMailNote(`PDF emailed to ${(data.to || []).join(", ")}.`);
      } catch {
        setError("Network error while sending.");
      }
    }

    const ex = signed.execution;
    const snap = signed.inquirySnapshot;
    return (
      <main className="min-h-dvh bg-[#f0f9ff] px-4 py-8 text-[#0c4a6e]">
        <div className="mx-auto max-w-3xl">
          <button type="button" className="text-sm font-semibold text-[#0369a1]" onClick={() => setOpen(null)}>
            ← Back
          </button>
          <h1 className="mt-3 font-display text-3xl">Signed agreement</h1>
          <p className="mt-1 text-sm text-[#0369a1]">
            {signed.fields.subscriberName} · {signed.fields.accommodationsAddress}
          </p>
          {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
          {mailNote ? <p className="mt-3 text-sm text-[#0369a1]">{mailNote}</p> : null}
          <div className="mt-4 rounded-2xl border border-[#bae6fd] bg-white p-4 text-sm no-print">
            <p className="font-bold">
              {ex?.status === "countersigned"
                ? `Countersigned${ex.countersignMethod === "manual" ? "" : " automatically"} ${ex.countersignedAt ? new Date(ex.countersignedAt).toLocaleString("en-US", { timeZone: "America/Chicago" }) + " CT" : ""}`
                : "Client-signed (not countersigned)"}
            </p>
            {ex?.countersignSkipped ? <p className="mt-1 text-[#0369a1]">{ex.countersignSkipped}</p> : null}
            <p className="mt-1 text-[#0369a1]">
              Owner copy:{" "}
              {ex?.signerEmailedAt
                ? `emailed to ${ex.signerEmailedTo.join(", ")}`
                : ex?.signerEmailError
                  ? `not sent (${ex.signerEmailError})`
                  : "not emailed"}
              {" · "}Your copy: {ex?.brianEmailedAt ? "emailed" : ex?.brianEmailError ? `not sent (${ex.brianEmailError})` : "not emailed"}
              {ex?.resends?.length ? ` · resent ${ex.resends.length}×` : ""}
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Email the signed PDF to ${signed.fields.email}?`)) resendSigned("signer");
                }}
                className="rounded-full border border-[#bae6fd] bg-white px-4 py-2 text-xs font-semibold"
              >
                Email PDF to owner
              </button>
              <button
                type="button"
                onClick={() => resendSigned("brian")}
                className="rounded-full border border-[#bae6fd] bg-white px-4 py-2 text-xs font-semibold"
              >
                Email PDF to me
              </button>
            </div>
          </div>
          {snap ? (
            <div className="mt-4 rounded-2xl border border-[#bae6fd] bg-white p-4 text-sm">
              <p className="font-bold">Original review card (kept on file)</p>
              <p className="mt-1 text-[#0369a1]">
                {snap.name} · {snap.email} · {snap.phone || "no phone"}
              </p>
              <p className="mt-1 text-[#0369a1]">
                {snap.address}
                {snap.area ? ` · ${snap.area}` : ""}
                {snap.source ? ` · ${snap.source}` : ""}
              </p>
              {snap.listingUrl ? (
                <p className="mt-1">
                  <a className="font-semibold text-[#0284c7] underline" href={snap.listingUrl} target="_blank" rel="noreferrer">
                    Listing link
                  </a>
                </p>
              ) : null}
              <p className="mt-1 text-[#0369a1]">
                Sleeps {snap.sleeps || "—"} · Beds {snap.beds || "—"} · Photos {snap.photoCount ?? 0}
              </p>
              {snap.notes ? <p className="mt-2 whitespace-pre-wrap text-[#0c4a6e]">{snap.notes}</p> : null}
              {signed.inquiryId ? (
                <button
                  type="button"
                  className="mt-3 rounded-full border border-[#bae6fd] px-4 py-2 text-xs font-semibold"
                  onClick={() => {
                    const match = (inquiries || []).find((i) => i.id === signed.inquiryId);
                    if (match) {
                      setOpen(null);
                      setOpenInq(match);
                    }
                  }}
                >
                  Open full review card
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-full bg-[#0c4a6e] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Print
            </button>
            <button
              type="button"
              onClick={() => downloadSigned("pdf")}
              className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold"
            >
              Save PDF
            </button>
            <button
              type="button"
              onClick={() => downloadSigned("docx")}
              className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold"
            >
              Save Word
            </button>
            <button
              type="button"
              onClick={() => downloadSigned("txt")}
              className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold"
            >
              Save text
            </button>
          </div>
          <pre className="mt-6 whitespace-pre-wrap rounded-2xl border border-[#bae6fd] bg-white p-6 text-[15px] leading-relaxed">
            {signed.agreement}
          </pre>
        </div>
      </main>
    );
  }

  if (openInq) {
    const card = openInq;
    const url = card.inviteToken
      ? `https://mybransonvacation.com/contracts?invite=${card.inviteToken}`
      : lastInvite?.url || "";
    async function saveReviewCard(format: "md" | "txt" | "json") {
      setError("");
      try {
        await downloadBlob(
          `/api/owner-inquiries/${encodeURIComponent(card.id)}/download?format=${format}`,
          `owner-review.${format}`,
        );
        setMailNote(`Review card saved as .${format}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not save review card.");
      }
    }
    return (
      <main className="min-h-dvh bg-[#f0f9ff] px-4 py-8 text-[#0c4a6e]">
        <div className="mx-auto max-w-3xl">
          <button
            type="button"
            disabled={deleteBusy}
            className="text-sm font-semibold text-[#0369a1] disabled:opacity-60"
            onClick={() => {
              if (deleteBusy) return;
              cancelDelete();
              setOpenInq(null);
            }}
          >
            ← Back
          </button>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl">{card.name}</h1>
            {statusBadge(card.status)}
          </div>
          <p className="mt-1 text-sm text-[#0369a1]">
            {card.area ? `${card.area} · ` : ""}
            {card.address} · {card.source === "met" ? "already met" : "website"}
          </p>
          <p className="mt-3 text-sm">
            {card.email} · {card.phone || "no phone"}
          </p>
          <p className="mt-1 text-xs text-[#0369a1]">Review id: {card.id}</p>
          {card.listingUrl ? (
            <p className="mt-2 text-sm">
              <a className="font-semibold text-[#0369a1] underline" href={card.listingUrl} target="_blank" rel="noreferrer">
                Listing link
              </a>
            </p>
          ) : null}
          <p className="mt-2 text-sm text-[#0369a1]">
            Sleeps {card.sleeps || "—"} · Beds {card.beds || "—"}
          </p>
          {card.contractId ? (
            <p className="mt-2 text-sm text-emerald-800">
              Signed contract on file · {card.signedAt ? card.signedAt.slice(0, 10) : ""}
            </p>
          ) : null}
          {card.notes ? <p className="mt-4 whitespace-pre-wrap rounded-xl border border-[#bae6fd] bg-white p-4 text-sm">{card.notes}</p> : null}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {card.photoPathnames.map((p) => (
              <img
                key={p}
                alt=""
                src={`/api/contracts/log/photo?path=${encodeURIComponent(p)}`}
                className="h-40 w-full rounded-xl object-cover"
              />
            ))}
          </div>
          {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => saveReviewCard("md")}
              className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold"
            >
              Save review card
            </button>
            <button
              type="button"
              onClick={() => saveReviewCard("txt")}
              className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold"
            >
              Save as text
            </button>
            <button
              type="button"
              onClick={() => saveReviewCard("json")}
              className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold"
            >
              Save as JSON
            </button>
            {card.contractId ? (
              <button
                type="button"
                className="rounded-full bg-[#0c4a6e] px-5 py-2.5 text-sm font-semibold text-white"
                onClick={async () => {
                  setError("");
                  const res = await fetch(`/api/contracts/log/${encodeURIComponent(card.contractId!)}`, {
                    credentials: "include",
                  });
                  const data = await res.json();
                  if (!res.ok || !data.ok) {
                    setError(data.error || "Could not open signed contract.");
                    return;
                  }
                  setOpenInq(null);
                  setOpen(data.record);
                }}
              >
                Open signed contract
              </button>
            ) : null}
            {card.status !== "declined" && card.status !== "signed" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => approve(card.id)}
                className="rounded-full bg-[#0c4a6e] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Working…" : "Approve and send contract"}
              </button>
            ) : null}
            {card.status === "pending" ? (
              <button type="button" onClick={() => decline(card.id)} className="rounded-full border border-[#bae6fd] px-5 py-2.5 text-sm font-semibold">
                Not a fit
              </button>
            ) : null}
            {url && card.status !== "signed" ? (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyText(url);
                    setCopied(ok ? url : "");
                    setMailNote(ok ? "Link copied." : "Copy failed — tap the blue link, or long-press to copy.");
                  }}
                  className="rounded-full border border-[#bae6fd] px-5 py-2.5 text-sm font-semibold"
                >
                  Copy link
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openOwnerMailto({
                      name: card.name,
                      email: card.email,
                      address: card.address,
                      url,
                    })
                  }
                  className="rounded-full border border-[#bae6fd] px-5 py-2.5 text-sm font-semibold"
                >
                  Open in Mail
                </button>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-[#bae6fd] px-5 py-2.5 text-sm font-semibold"
                >
                  Open contract
                </a>
              </>
            ) : null}
            {card.deletePending ? (
              <>
                <button
                  type="button"
                  onClick={() => startDelete(card)}
                  className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold"
                >
                  Finish delete
                </button>
                <button
                  type="button"
                  disabled={deleteBusy}
                  onClick={() => {
                    setDeleteError("");
                    setDeletePin("");
                    setDeleteTyped("");
                    setDeleteTarget(card);
                    setDeleteStep(2);
                    setCancelDeleteMode(true);
                  }}
                  className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  Cancel delete
                </button>
              </>
            ) : card.status !== "signed" && !card.contractId && !card.signedAt ? (
              <button
                type="button"
                onClick={() => startDelete(card)}
                className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold"
              >
                Delete
              </button>
            ) : null}
          </div>
          {card.deletePending && cancelDeleteMode && deleteTarget && deleteTarget.id === card.id ? (
            <div className="mt-4 rounded-2xl border border-[#bae6fd] bg-white p-4 text-sm">
              <p className="font-bold">Cancel this stuck delete?</p>
              <p className="mt-2 text-[#0369a1]">This only works if nothing has been deleted yet. Re-enter the PIN to cancel.</p>
              <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-[#0369a1]">
                PIN
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  value={deletePin}
                  onChange={(e) => setDeletePin(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#bae6fd] bg-white px-3 py-2 text-[16px] font-normal normal-case tracking-normal text-[#0c4a6e]"
                />
              </label>
              {deleteError ? (
                <p className="mt-2 text-sm text-red-700" role="alert">
                  {deleteError}
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={deleteBusy}
                  onClick={cancelDelete}
                  className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={deleteBusy || !deletePin.trim()}
                  onClick={() => cancelStuckDelete()}
                  className="rounded-full bg-[#0c4a6e] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {deleteBusy ? "Working…" : "Cancel delete"}
                </button>
              </div>
            </div>
          ) : null}
          {deleteTarget && deleteTarget.id === card.id && !cancelDeleteMode ? (
            <div className="mt-4 rounded-2xl border border-[#bae6fd] bg-white p-4 text-sm">
              {deleteStep === 1 ? (
                <>
                  <p className="font-bold">Delete this review card?</p>
                  <p className="mt-2">{deleteTarget.name}</p>
                  <p className="mt-1 text-[#0369a1]">
                    {deleteTarget.area || "No area"} · submitted {submittedInCentral(deleteTarget.submittedAt)}
                  </p>
                  <p className="mt-2 text-[#0369a1]">
                    {deleteTarget.photoPathnames.length} photo{deleteTarget.photoPathnames.length === 1 ? "" : "s"} will be removed.
                    {deleteTarget.inviteToken ? " The owner's invite link will stop working." : ""} A backup copy is kept.
                  </p>
                  {deleteError ? (
                    <p className="mt-2 text-sm text-red-700" role="alert">
                      {deleteError}
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={cancelDelete}
                      className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteStep(2)}
                      className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold"
                    >
                      Continue
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-bold">Permanently delete {deleteTarget.name}?</p>
                  <p className="mt-2 text-[#0369a1]">
                    Type DELETE or the owner&apos;s exact name to enable deletion.
                  </p>
                  <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-[#0369a1]">
                    Confirm
                    <input
                      value={deleteTyped}
                      onChange={(e) => setDeleteTyped(e.target.value)}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      className="mt-1 w-full rounded-lg border border-[#bae6fd] bg-white px-3 py-2 text-[16px] font-normal normal-case tracking-normal text-[#0c4a6e]"
                    />
                  </label>
                  <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-[#0369a1]">
                    PIN
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="current-password"
                      value={deletePin}
                      onChange={(e) => setDeletePin(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#bae6fd] bg-white px-3 py-2 text-[16px] font-normal normal-case tracking-normal text-[#0c4a6e]"
                    />
                  </label>
                  {deleteError ? (
                    <p className="mt-2 text-sm text-red-700" role="alert">
                      {deleteError}
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={cancelDelete}
                      className="rounded-full border border-[#bae6fd] bg-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleteBusy || !confirmationReady(deleteTyped, deleteTarget.name) || !deletePin.trim()}
                      onClick={() => permanentlyDelete()}
                      className="rounded-full bg-red-700 px-5 py-2.5 text-sm font-semibold text-white disabled:bg-stone-300 disabled:text-stone-600"
                    >
                      {deleteBusy ? "Deleting…" : "Permanently delete"}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : null}
          {mailNote ? <p className="mt-3 text-sm text-[#0369a1]">{mailNote}</p> : null}
          {card.notifyError ? (
            <p className="mt-2 text-sm text-red-700">Brian notify: {card.notifyError}</p>
          ) : card.notifyVia ? (
            <p className="mt-2 text-sm text-[#0369a1]">Brian was notified via {card.notifyVia}.</p>
          ) : null}
          {url ? (
            <p className="mt-4 break-all text-sm">
              <span className="text-[#0369a1]">{copied === url ? "Copied — " : "Private link: "}</span>
              <a className="font-semibold text-[#0284c7] underline" href={url} target="_blank" rel="noreferrer">
                {url}
              </a>
            </p>
          ) : null}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#f0f9ff] px-4 py-8 text-[#0c4a6e]">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0369a1]">mybransonvacation.com/contracts/log</p>
        <h1 className="mt-2 font-display text-4xl leading-none">Owner desk</h1>
        <p className="mt-3 max-w-2xl text-[#0369a1]">
          Review photos first. Approve only if the home can hold a 5-star stay. Review cards stay on file after signing.
        </p>

        {needPin ? (
          <form onSubmit={login} className="mt-8 max-w-sm rounded-2xl border border-[#bae6fd] bg-white p-5">
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#0369a1]">PIN</label>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#bae6fd] bg-white px-3 py-2"
            />
            {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
            <button type="submit" className="mt-4 rounded-full bg-[#0c4a6e] px-5 py-2.5 text-sm font-semibold text-white">
              Open desk
            </button>
          </form>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              <button type="button" className="font-semibold text-[#0369a1]" onClick={() => setTab("inquiries")}>
                Reviews {inquiries ? `(${inquiries.filter((i) => i.status === "pending").length} pending · ${inquiries.length} total)` : ""}
              </button>
              <button type="button" className="font-semibold text-[#0369a1]" onClick={() => setTab("signed")}>
                Signed {contracts ? `(${contracts.length})` : ""}
              </button>
              <button type="button" className="font-semibold text-[#0369a1]" onClick={() => load()}>
                Refresh
              </button>
              <button
                type="button"
                className="font-semibold text-[#0369a1]"
                onClick={async () => {
                  const ok = await notifyBrianFromBrowser({
                    subject: "Summers Vacations desk — test email",
                    message:
                      "This is a test from the owner desk in your browser. If you see it, FormSubmit is activated for this site.",
                  });
                  setMailNote(ok ? "Test email sent to summersvacationsllc@gmail.com. Check inbox and spam." : "Test email did not send. Check spam for a FormSubmit confirmation link.");
                }}
              >
                Email me a test
              </button>
              <button type="button" className="font-semibold text-[#0369a1]" onClick={() => logout()}>
                Lock
              </button>
            </div>
            {mailNote ? <p className="mt-3 text-sm text-[#0369a1]">{mailNote}</p> : null}
            {deleteNote ? <p className="mt-3 text-sm text-[#0369a1]">{deleteNote}</p> : null}
            {lastInvite ? (
              <div className="mt-4 rounded-2xl border border-[#bae6fd] bg-white p-4 text-sm">
                <p className="font-semibold">Last contract link — {lastInvite.name}</p>
                <p className="mt-1 break-all">
                  <a className="font-semibold text-[#0284c7] underline" href={lastInvite.url} target="_blank" rel="noreferrer">
                    {lastInvite.url}
                  </a>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded-full border border-[#bae6fd] px-4 py-2 text-xs font-semibold"
                    onClick={async () => {
                      const ok = await copyText(lastInvite.url);
                      setMailNote(ok ? "Link copied." : "Copy failed — use the blue link.");
                    }}
                  >
                    Copy link
                  </button>
                  <button
                    type="button"
                    className="rounded-full border border-[#bae6fd] px-4 py-2 text-xs font-semibold"
                    onClick={() => openOwnerMailto(lastInvite)}
                  >
                    Open in Mail
                  </button>
                  <a
                    href={lastInvite.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-[#bae6fd] px-4 py-2 text-xs font-semibold"
                  >
                    Open contract
                  </a>
                </div>
              </div>
            ) : null}
            {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}

            {tab === "inquiries" ? (
              <>
                <form onSubmit={directInvite} className="mt-6 rounded-2xl border border-[#bae6fd] bg-white p-5">
                  <p className="text-sm font-bold">Already met them? Send a contract link without an application.</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input required placeholder="Name" value={direct.name} onChange={(e) => setDirect({ ...direct, name: e.target.value })} className="rounded-lg border border-[#bae6fd] px-3 py-2" />
                    <input required type="email" placeholder="Email" value={direct.email} onChange={(e) => setDirect({ ...direct, email: e.target.value })} className="rounded-lg border border-[#bae6fd] px-3 py-2" />
                    <input placeholder="Phone" value={direct.phone} onChange={(e) => setDirect({ ...direct, phone: e.target.value })} className="rounded-lg border border-[#bae6fd] px-3 py-2" />
                    <input required placeholder="Property address" value={direct.address} onChange={(e) => setDirect({ ...direct, address: e.target.value })} className="rounded-lg border border-[#bae6fd] px-3 py-2" />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="mt-3 rounded-full bg-[#0c4a6e] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {busy ? "Working…" : "Create link and email owner"}
                  </button>
                  {mailNote ? <p className="mt-2 text-xs text-[#0369a1]">{mailNote}</p> : null}
                  {copied ? (
                    <p className="mt-2 break-all text-xs">
                      <span className="text-[#0369a1]">Copied — </span>
                      <a className="font-semibold text-[#0284c7] underline" href={copied} target="_blank" rel="noreferrer">
                        {copied}
                      </a>
                    </p>
                  ) : null}
                </form>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  {(["all", "pending", "approved", "signed", "declined"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setReviewFilter(f)}
                      className={`rounded-full px-3 py-1 font-semibold ${
                        reviewFilter === f ? "bg-[#0c4a6e] text-white" : "border border-[#bae6fd] bg-white text-[#0369a1]"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                {inquiries === null ? (
                  <p className="mt-8 text-[#0369a1]">Loading…</p>
                ) : inquiries.length === 0 ? (
                  <p className="mt-8 text-[#0369a1]">No review requests yet.</p>
                ) : (
                  <ul className="mt-6 space-y-3">
                    {inquiries
                      .filter((it) => (reviewFilter === "all" ? true : it.status === reviewFilter))
                      .map((it) => (
                      <li key={it.id}>
                        <button
                          type="button"
                          onClick={() => setOpenInq(it)}
                          className="w-full rounded-2xl border border-[#bae6fd] bg-white p-4 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">{it.name}</p>
                            {statusBadge(it.status)}
                          </div>
                          <p className="text-sm text-[#0369a1]">
                            {it.area ? `${it.area} · ` : ""}
                            {it.address}
                          </p>
                          <p className="mt-1 text-xs text-[#0369a1]">
                            {it.source === "met" ? "already met" : "website"} · {it.photoPathnames.length} photos ·{" "}
                            {it.submittedAt.slice(0, 10)}
                            {it.notifyError ? " · Brian email failed" : it.notifyVia ? " · Brian emailed" : ""}
                            {it.inviteEmailedAt ? " · contract emailed" : ""}
                            {it.contractId ? " · signed contract on file" : ""}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : contracts === null ? (
              <p className="mt-8 text-[#0369a1]">Loading…</p>
            ) : contracts.length === 0 ? (
              <p className="mt-8 text-[#0369a1]">No signed agreements yet.</p>
            ) : (
              <ul className="mt-6 space-y-3">
                {contracts.map((it) => (
                  <li key={it.id}>
                    <button type="button" onClick={() => openOne(it.id)} className="w-full rounded-2xl border border-[#bae6fd] bg-white p-4 text-left">
                      <p className="font-semibold">{it.subscriberName}</p>
                      <p className="text-sm text-[#0369a1]">{it.accommodationsAddress}</p>
                      <p className="mt-1 text-xs text-[#0369a1]">
                        Signed {it.signatureDate || "—"} · {it.email}
                        {it.inquiryId ? " · review card linked" : ""}
                        {it.executionStatus === "countersigned" ? " · countersigned" : ""}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </main>
  );
}
