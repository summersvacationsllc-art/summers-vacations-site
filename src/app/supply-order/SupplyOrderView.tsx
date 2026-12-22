"use client";

import { useMemo, useState } from "react";
import {
  AMAZON_CART_ACTION,
  amazonCartFields,
  amazonProductUrl,
  type SupplyOrder,
} from "@/lib/supply-order";

export function SupplyOrderView({ order }: { order: SupplyOrder }) {
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const cartFields = useMemo(() => amazonCartFields(order.items), [order.items]);
  const heading = order.property || "Supply order";
  const addedCount = order.items.filter((item, index) => added[itemKey(item.asin, index)]).length;

  return (
    <main className="min-h-dvh bg-[#f0f9ff] px-4 py-6 text-[#0c4a6e] sm:py-10">
      <div className="mx-auto w-full max-w-lg">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0369a1]">
          Summers Vacations LLC
        </p>
        <h1 className="mt-2 font-display text-[2rem] leading-none sm:text-4xl">{heading}</h1>
        <p className="mt-3 text-sm leading-6 text-[#0369a1]">
          {order.items.length === 0
            ? "This page lists the Amazon items for an owner supply order."
            : "Open each item in Amazon, add the listed quantity, then check it off so you can keep track on your phone."}
        </p>

        {(order.shipTo || order.note) && (
          <aside className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            {order.shipTo ? (
              <p>
                <span className="font-bold">Ship to / reminder: </span>
                {order.shipTo}
              </p>
            ) : null}
            {order.note ? (
              <p className={order.shipTo ? "mt-2" : undefined}>
                <span className="font-bold">Note: </span>
                {order.note}
              </p>
            ) : null}
          </aside>
        )}

        {order.items.length === 0 ? (
          <section className="mt-6 rounded-2xl border border-sky-200 bg-white px-4 py-6 shadow-sm">
            <h2 className="text-lg font-extrabold">No valid items on this link</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              This supply-order page needs at least one valid Amazon item. Reply to the original
              email and Summers Vacations can send a fresh link.
            </p>
          </section>
        ) : (
          <>
            <section className="mt-6 rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
              <form
                method="POST"
                action={AMAZON_CART_ACTION}
                target="_blank"
                rel="noopener noreferrer"
              >
                {cartFields.map((field) => (
                  <input key={field.name} type="hidden" name={field.name} value={field.value} />
                ))}
                <button
                  type="submit"
                  className="btn-lake inline-flex min-h-12 w-full items-center justify-center rounded-full px-4 py-3 text-center text-sm"
                >
                  Add All to Amazon Cart (Web Browser)
                </button>
              </form>
              <p className="mt-3 text-xs leading-5 text-slate-600">
                Best on desktop or mobile web when you are signed in to Amazon. If your phone opens
                the Amazon app empty, tap each item below instead.
              </p>
            </section>

            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-[#0369a1]">
              {addedCount} of {order.items.length} marked added
            </p>

            <ul className="mt-3 space-y-3">
              {order.items.map((item, index) => {
                const key = itemKey(item.asin, index);
                const checked = Boolean(added[key]);
                const title = item.label || item.asin;
                return (
                  <li
                    key={key}
                    className={`rounded-2xl border bg-white p-4 shadow-sm ${
                      checked ? "border-teal-300 bg-teal-50/40" : "border-sky-200"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full bg-[#0c4a6e] px-2 text-sm font-extrabold text-white">
                        ×{item.quantity}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-extrabold leading-6 text-[#0c4a6e]">{title}</p>
                        <p className="mt-1 font-mono text-xs tracking-wide text-slate-500">
                          {item.asin}
                          {item.priceHint ? ` · ${item.priceHint}` : ""}
                        </p>
                      </div>
                    </div>

                    <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-sky-50 px-3 py-2 text-sm font-semibold text-[#0c4a6e]">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-[#0ea5e9]"
                        checked={checked}
                        onChange={(event) =>
                          setAdded((current) => ({ ...current, [key]: event.target.checked }))
                        }
                      />
                      Added to cart
                    </label>

                    <a
                      href={amazonProductUrl(item.asin)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-book mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-full px-4 py-3 text-center text-sm no-underline"
                    >
                      Open in Amazon
                    </a>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {order.malformed.length > 0 ? (
          <section className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-950">
            <p className="font-bold">
              {order.malformed.length === 1
                ? "1 item on this link could not be used."
                : `${order.malformed.length} items on this link could not be used.`}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {order.malformed.map((entry, index) => (
                <li key={`${entry.raw}-${index}`}>
                  {entry.reason}
                  {entry.raw ? ` (${entry.raw})` : ""}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="mt-6 rounded-2xl border border-sky-200 bg-white px-4 py-3 text-sm leading-6 text-slate-600">
          You pay on your own Amazon account. After checkout, reply <strong>Ordered</strong> to the
          supply email and include your Amazon order number.
        </p>
      </div>
    </main>
  );
}

function itemKey(asin: string, index: number): string {
  return `${asin}-${index}`;
}
