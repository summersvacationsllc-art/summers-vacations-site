"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

export type WifiReveal =
  | { kind: "loading" }
  | { kind: "none" }
  | { kind: "unverified" }
  | { kind: "before" }
  | { kind: "after" }
  | { kind: "active"; network: string; password: string };

const SERVER_SEARCH = "\0";

function subscribe(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function linkIds(search: string): { conf: string; name: string; token: string; ok: boolean } {
  const sp = new URLSearchParams(search);
  const conf = (sp.get("conf") || sp.get("confirmation") || "").trim().slice(0, 80);
  const token = (sp.get("t") || "").trim().slice(0, 80);
  const rawName = (sp.get("name") || "").trim().slice(0, 80);
  const first = rawName.toLowerCase().normalize("NFKD").replace(/[^a-z\s'-]/g, "").trim().split(/[\s'-]+/)[0] || "";
  const name = first === "guest" ? "" : rawName;
  return { conf, name, token, ok: !!(conf || name || token) };
}

function revealFromJson(data: unknown): WifiReveal {
  const d = data as { state?: unknown; network?: unknown; password?: unknown } | null;
  if (d?.state === "active" && typeof d.network === "string" && typeof d.password === "string" && d.network && d.password) {
    return { kind: "active", network: d.network, password: d.password };
  }
  if (d?.state === "before") return { kind: "before" };
  if (d?.state === "after") return { kind: "after" };
  return { kind: "unverified" };
}

/**
 * Loads Wi-Fi from /api/guidebook-wifi using the link the guest already opened.
 * No form. The password is never part of this module.
 */
export function useGuidebookWifi(slug: string | null, available: boolean, gateReady = false): WifiReveal {
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => SERVER_SEARCH);
  const [remote, setRemote] = useState<{ key: string; wifi: WifiReveal } | null>(null);
  const key = `${slug ?? ""}|${available ? 1 : 0}|${gateReady ? 1 : 0}|${search}`;

  useEffect(() => {
    if (!slug || !available || search === SERVER_SEARCH) return;
    const ids = linkIds(search);
    if (!ids.ok && !gateReady) return;
    const q = new URLSearchParams({ property: slug });
    if (ids.conf) q.set("conf", ids.conf);
    if (ids.name) q.set("name", ids.name);
    if (ids.token) q.set("t", ids.token);
    // The gate cookie is scoped to /api/guidebook-gate, so an unlocked pilot stay
    // asks that path. A link that already carries conf, name, or t uses the open route.
    const path = ids.ok ? `/api/guidebook-wifi?${q}` : `/api/guidebook-gate/wifi?${q}`;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    let cancel = false;
    (async () => {
      try {
        const r = await fetch(path, { cache: "no-store", credentials: "same-origin", signal: ctl.signal });
        if (cancel) return;
        if (!r.ok) {
          setRemote({ key, wifi: { kind: "unverified" } });
          return;
        }
        setRemote({ key, wifi: revealFromJson(await r.json()) });
      } catch {
        if (!cancel) setRemote({ key, wifi: { kind: "unverified" } });
      } finally {
        clearTimeout(timer);
      }
    })();
    return () => {
      cancel = true;
      ctl.abort();
      clearTimeout(timer);
    };
  }, [slug, available, gateReady, search, key]);

  if (!slug || search === SERVER_SEARCH) return { kind: "loading" };
  if (!available) return { kind: "none" };
  if (!linkIds(search).ok && !gateReady) return { kind: "unverified" };
  return remote?.key === key ? remote.wifi : { kind: "loading" };
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => (
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;"
  ));
}

/** House-manual Wi-Fi card. Same layout as the old inline block. */
export function GuidebookWifiCard({
  wifi,
  emptyText,
}: {
  wifi: WifiReveal;
  emptyText: string;
}) {
  const locked = wifi.kind === "loading" || wifi.kind === "before";
  let body: ReactNode;
  if (wifi.kind === "none") {
    body = <div className="text-[13px] font-bold text-sky-900 mt-0.5">{emptyText}</div>;
  } else if (wifi.kind === "active") {
    body = (
      <>
        <div className="text-[10px] uppercase tracking-wide text-sky-700 mt-1">Network</div>
        <div className="text-[13px] font-bold text-sky-900 break-words">{wifi.network}</div>
        <div className="text-[10px] uppercase tracking-wide text-sky-700 mt-1">Password</div>
        <div className="text-[13px] font-bold text-sky-900 break-words select-all">{wifi.password}</div>
      </>
    );
  } else if (wifi.kind === "after") {
    body = <div className="text-[13px] font-bold text-sky-900 mt-0.5">Stay ended</div>;
  } else if (wifi.kind === "unverified") {
    body = <div className="text-[13px] font-bold text-sky-900 mt-0.5">Wi-Fi details are in your booking messages.</div>;
  } else {
    body = <div className="text-[13px] font-bold text-sky-900 mt-0.5">Available at check-in</div>;
  }
  return (
    <div className="mx-3.5 mt-1.5 bg-white rounded-lg px-3 py-2.5 text-center border border-sky-100">
      <div className="text-[10px] uppercase tracking-wide text-sky-900 font-semibold">WiFi {locked ? "🔒" : ""}</div>
      {body}
    </div>
  );
}

/** Guide-tab copy. Streaming lines stay; the network and password do not, until the stay is inside the window. */
export function wifiEntertainmentHtml(wifi: WifiReveal, kleinExtra: boolean): string {
  const tail = "<br><br>Smart TV with Roku. Netflix, Hulu, Disney+, Prime Video."
    + (kleinExtra ? "<br><br>TVs and a game console are in the game zone." : "");
  if (wifi.kind === "active") {
    return `<strong>Network:</strong> ${escapeHtml(wifi.network)}<br><strong>Password:</strong> ${escapeHtml(wifi.password)}${tail}`;
  }
  if (wifi.kind === "after") {
    return `<strong>Network:</strong> Stay ended<br><strong>Password:</strong> Stay ended${tail}`;
  }
  if (wifi.kind === "unverified") {
    return `Wi-Fi details are in your booking messages.${tail}`;
  }
  return `<strong>Network:</strong> Revealed on your check-in day<br><strong>Password:</strong> Revealed on your check-in day${tail}`;
}
