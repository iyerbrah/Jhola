"use client";

import { useState } from "react";
import { neededLabel } from "@/lib/chat/client";
import type { Line } from "@/lib/cart/types";
import { COPY } from "@/lib/copy";
import { cleanName, displayName, formatInr as rupees } from "../format";
import { Tile } from "./tiles";

type Props = {
  line: Line;
  people: number | null;
  /** The last edit added or changed this line. */
  changed: boolean;
  disabled: boolean;
  onQty: (packs: number) => void;
  onSwap: () => void;
  onRemove: () => void;
};

/** The illustrated tile that stands in for a product photo. */
export function Thumb({ product, size = "md" }: { product: Line["product"]; size?: "sm" | "md" }) {
  const px = size === "sm" ? 40 : 48;
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-[10px] border border-line bg-wall" style={{ width: px, height: px }}>
      <Tile kind={product.sub_category} category={product.category} size={px - 6} />
    </span>
  );
}

/** Group cart: who asked for this line. */
export function ForPill({ name }: { name: string }) {
  return <span className="inline-flex items-center rounded-full bg-rani-soft px-2 py-0.5 text-xs font-semibold text-ink">for {name}</span>;
}

/**
 * The packs control, on the sign's green. Taking the last pack off removes the line, as in a shop's
 * cart: the minus button says so to screen readers.
 */
export function Stepper({ name, packs, disabled, onQty, onRemove }: { name: string; packs: number; disabled: boolean; onQty: (n: number) => void; onRemove: () => void }) {
  const b = "on-sign-focus h-8 w-8 text-lg font-bold leading-none text-on-sign hover:bg-sign-deep disabled:opacity-40";
  return (
    <div className="flex items-center overflow-hidden rounded-md bg-sign" role="group" aria-label={`Packs of ${name}`}>
      <button
        type="button"
        onClick={() => (packs <= 1 ? onRemove() : onQty(packs - 1))}
        disabled={disabled}
        aria-label={packs <= 1 ? `Remove ${name}` : `One pack fewer of ${name}`}
        className={b}
      >
        −
      </button>
      <span className="num w-6 text-center text-sm font-bold text-on-sign" aria-live="polite">
        {packs}
      </span>
      <button type="button" onClick={() => onQty(packs + 1)} disabled={disabled || packs >= 10} aria-label={`One more pack of ${name}`} className={b}>
        +
      </button>
    </div>
  );
}

/** One cart line, compact: tile, name and pack, why it's there, the stepper and the price. Details open below. */
export function LineRow({ line: l, people, changed, disabled, onQty, onSwap, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const sub = l.substitution;
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <Thumb product={l.product} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-semibold leading-snug text-ink">{cleanName(l.product)}</p>
          <p className="narrow text-[13px] leading-[18px] text-ink-soft">
            {cleanName(l.product).toLowerCase() === l.product.brand.toLowerCase() ? "" : `${l.product.brand} `}
            {l.product.pack_label}
            {l.packs > 1 && <span className="num"> · {rupees(l.product.price)} each</span>}
          </p>
          {(changed || l.why || l.needed || l.pinned || l.for) && (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              {changed && <span className="rounded-full border border-rani px-2 py-0.5 font-semibold text-rani">{COPY.changedTag}</span>}
              {l.for && <ForPill name={l.for} />}
              {l.why && <span className="rounded-full bg-sign-soft px-2 py-0.5 font-semibold text-sign">{l.why}</span>}
              {l.needed && <span className="rounded-full border border-line px-2 py-0.5 text-ink-soft">{neededLabel(l.needed.amount, l.needed.unit, l.per_person ? people : null)}</span>}
              {l.pinned && <span className="rounded-full bg-rani-soft px-2 py-0.5 font-semibold text-rani">{COPY.yourPick}</span>}
            </p>
          )}
          <p className="mt-1.5 flex gap-4 text-sm">
            <button type="button" onClick={onSwap} disabled={disabled} className="font-semibold text-sign underline decoration-transparent decoration-2 underline-offset-4 hover:decoration-rani disabled:opacity-40">
              Swap
            </button>
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-ink-soft underline decoration-line decoration-2 underline-offset-4 hover:text-ink hover:decoration-rani">
              {COPY.howPicked}
            </button>
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <Stepper name={cleanName(l.product)} packs={l.packs} disabled={disabled} onQty={onQty} onRemove={onRemove} />
          <p className="num text-[1.0625rem] font-bold text-ink">{rupees(l.line_total)}</p>
        </div>
      </div>

      {sub && (
        <p className="mt-2 rounded-r-md border-l-4 border-turmeric bg-turmeric-soft px-3 py-1.5 text-sm text-turmeric-text">
          <strong>
            {displayName({ name: sub.wanted.name, brand: sub.wanted.brand })}
          </strong>{" "}
          {COPY.outOfStock}
          {sub.wanted.pack_label === l.product.pack_label ? ", same size" : ""}, {sub.delta_inr === 0 ? "same price" : `${rupees(Math.abs(sub.delta_inr))} ${sub.delta_inr > 0 ? "more" : "less"}`}.
        </p>
      )}
      {l.flagged && (
        <p className="mt-2 rounded-r-md border-l-4 border-chilli bg-chilli-soft px-3 py-1.5 text-sm text-chilli">
          {COPY.flagged}
        </p>
      )}
      {l.warnings.map((w) => (
        <p key={w} className="mt-1.5 text-sm text-turmeric-text">
          ⚠ {w}
        </p>
      ))}

      {open && (
        <div className="mt-2 rounded-md bg-wall px-3 py-2.5 text-sm">
          <p>
            <span className="font-semibold">{l.picked.rule}.</span>{" "}
            <span className="text-ink-soft">
              Looked at {l.picked.kind.replace(/_/g, " ")}
              {l.needed ? `, for ${neededLabel(l.needed.amount, l.needed.unit, l.per_person ? people : null)}` : ""}.
            </span>
          </p>
          <table className="mt-2 w-full text-left">
            <caption className="sr-only">Options compared</caption>
            <thead className="text-xs text-ink-soft">
              <tr className="border-b border-line">
                <th className="py-1 font-semibold">Option</th>
                <th className="py-1 text-right font-semibold">Per unit</th>
                <th className="py-1 text-right font-semibold">Cost</th>
              </tr>
            </thead>
            <tbody>
              {l.picked.compared.map((o) => (
                <tr key={o.product_id} className={o.product_id === l.product.id ? "font-semibold text-ink" : "text-ink-soft"}>
                  <td className="py-1 pr-2">
                    {o.product_id === l.product.id ? <span className="text-sign">✓ </span> : ""}
                    {o.brand} {o.name}, {o.pack_label}
                    {o.packs > 1 ? ` × ${o.packs}` : ""}
                  </td>
                  <td className="num whitespace-nowrap py-1 pl-2 text-right">{o.unit_price.replace(" per ", "/")}</td>
                  <td className="num whitespace-nowrap py-1 pl-2 text-right">{rupees(o.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  );
}
