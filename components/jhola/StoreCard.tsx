"use client";

import { useState } from "react";
import type { Delivery, StoreOffer } from "@/lib/cart/types";
import { COPY } from "@/lib/copy";
import { formatInr } from "../format";

// Strings not in lib/copy.ts yet (reported for the copy pass). Fallbacks, in the shopkeeper's voice.
const C = COPY as unknown as Record<string, unknown>;
const str = (key: string, fallback: string) => (typeof C[key] === "string" ? (C[key] as string) : fallback);
const L = {
  items: str("deliveryItems", "Items"),
  fee: str("deliveryFee", "Delivery fee"),
  noFee: str("deliveryNoFee", "Free delivery"),
  total: str("cartTotal", "Total"),
  or: str("deliveryOr", "Or"),
  hide: str("deliveryHide", "Hide"),
  missing: str("deliveryMissing", "Doesn't have"),
};

export type Choice = { name: string; eta: number; items: number; fee: number; total: number; missing: string[] };

/** What the shopper pays: the chosen store's total with its fee, or the items total before delivery is planned. */
export function payable(cart: { total: number; delivery?: Delivery }): { total: number; eta: number | null; store: string | null } {
  const c = cart.delivery ? choiceOf(cart.delivery, cart.delivery.chosen) : null;
  return c ? { total: c.total, eta: c.eta, store: c.name } : { total: cart.total, eta: null, store: null };
}

export function choiceOf(d: Delivery, id: string | null): Choice | null {
  if (!id) return null;
  if (id === "split") {
    if (!d.split) return null;
    const parts = d.split.stores.map((s) => d.offers.find((o) => o.store_id === s)).filter((o): o is StoreOffer => !!o);
    const fee = parts.reduce((n, o) => n + o.fee_inr, 0);
    return { name: parts.map((o) => o.name).join(" + ") || COPY.split, eta: d.split.eta_min, items: d.split.total_inr - fee, fee, total: d.split.total_inr, missing: [] };
  }
  const o = d.offers.find((x) => x.store_id === id);
  return o ? { name: o.name, eta: o.eta_min, items: o.items_inr, fee: o.fee_inr, total: o.total_inr, missing: o.missing } : null;
}

/** Who delivers: the store Jhola picked (headline on the sign face), why in one line, and the one alternative. */
export function StoreCard({ delivery }: { delivery: Delivery }) {
  const [showAlt, setShowAlt] = useState(false);
  const chosen = choiceOf(delivery, delivery.chosen);
  const alt = choiceOf(delivery, delivery.alternative);
  if (!chosen) return null;
  return (
    <section aria-labelledby="store-pick" className="mx-4 mt-4 rounded-[10px] border-2 border-sign bg-sign-soft px-4 py-3 sm:mx-5">
      <p className="narrow text-[13px] font-semibold uppercase tracking-wide text-sign">{COPY.deliveryTitle}</p>
      <h3 id="store-pick" className="font-sign text-[22px] leading-7 text-ink">
        {chosen.name} · {COPY.eta(chosen.eta)}
      </h3>
      <p className="mt-1 text-ink">{delivery.decision}</p>
      <Bill c={chosen} />
      {alt && (
        <>
          <button
            type="button"
            aria-expanded={showAlt}
            onClick={() => setShowAlt((v) => !v)}
            className="mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-[10px] border-2 border-sign bg-paper px-3 text-sm font-semibold text-sign hover:bg-sign-soft"
          >
            {showAlt ? L.hide : `${L.or}: ${alt.name} · ${COPY.eta(alt.eta)}`}
          </button>
          {showAlt && (
            <div className="mt-2 rounded-[10px] border border-line bg-paper px-3 py-2">
              <p className="font-semibold text-ink">
                {alt.name} · {COPY.eta(alt.eta)}
              </p>
              <Bill c={alt} />
              {alt.missing.length > 0 && (
                <p className="mt-1 text-sm text-turmeric-text">
                  {L.missing}: {alt.missing.join(", ")}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Bill({ c }: { c: Choice }) {
  return (
    <dl className="narrow mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[13px] text-ink-soft">
      <div className="flex gap-1">
        <dt>{L.items}</dt>
        <dd className="num">{formatInr(c.items)}</dd>
      </div>
      <div className="flex gap-1">
        {c.fee > 0 ? (
          <>
            <dt>{L.fee}</dt>
            <dd className="num">{formatInr(c.fee)}</dd>
          </>
        ) : (
          <dt>{L.noFee}</dt>
        )}
      </div>
      <div className="flex gap-1 text-base font-bold text-ink">
        <dt>{L.total}</dt>
        <dd className="num">{formatInr(c.total)}</dd>
      </div>
    </dl>
  );
}
