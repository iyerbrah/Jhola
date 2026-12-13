"use client";

import { useState } from "react";
import type { Brief, Cart, Check, Line } from "@/lib/cart/types";
import type { Category } from "@/lib/schema";
import { rupees } from "@/components/format";
import { button, PANEL } from "@/components/ui";

/** A glyph per aisle, standing in for product photos (Jhola doesn't use retailer images). */
const AISLE: Record<Category, { name: string; glyph: string }> = {
  fruits_vegetables: { name: "Fruit & vegetables", glyph: "🥬" },
  dairy: { name: "Dairy & eggs", glyph: "🥛" },
  eggs_meat: { name: "Eggs & meat", glyph: "🥚" },
  atta_rice_dal: { name: "Atta, rice & dal", glyph: "🌾" },
  masalas_spices: { name: "Masalas & spices", glyph: "🌶️" },
  oils_ghee: { name: "Oils & ghee", glyph: "🫒" },
  breakfast: { name: "Breakfast", glyph: "🥣" },
  bakery: { name: "Bakery", glyph: "🍞" },
  snacks: { name: "Snacks", glyph: "🍿" },
  chocolates: { name: "Chocolates", glyph: "🍫" },
  beverages: { name: "Drinks", glyph: "🧃" },
  dry_fruits: { name: "Dry fruits & nuts", glyph: "🥜" },
  sauces_spreads: { name: "Sauces & spreads", glyph: "🥫" },
  personal_care: { name: "Personal care", glyph: "🧴" },
  cleaning_household: { name: "Cleaning & household", glyph: "🧽" },
  baby_care: { name: "Baby care", glyph: "🍼" },
  pet_care: { name: "Pet care", glyph: "🐾" },
  home_essentials: { name: "Home essentials", glyph: "🔋" },
};

type Props = { brief: Brief; cart: Cart; checks: Check[] };

/** Packs per line, changed with the steppers (local only: this page sends nothing). */
function usePacks(cart: Cart) {
  const [packs, setPacks] = useState<Record<string, number>>(() => Object.fromEntries(cart.lines.map((l) => [l.need_id, l.packs])));
  const lines = cart.lines.map((l) => ({ ...l, packs: packs[l.need_id], line_total: l.product.price * packs[l.need_id] }));
  const total = lines.filter((l) => l.counted).reduce((s, l) => s + l.line_total, 0);
  const set = (id: string, n: number) => setPacks((p) => ({ ...p, [id]: Math.max(1, Math.min(10, n)) }));
  return { lines, total, set };
}

function Stepper({ l, set, small }: { l: Line; set: (id: string, n: number) => void; small?: boolean }) {
  const s = small ? "h-7 w-7 text-base" : "h-8 w-8 text-lg";
  return (
    <div className="flex items-center rounded-md border border-line bg-paper" role="group" aria-label={`Packs of ${l.product.name}`}>
      <button type="button" onClick={() => set(l.need_id, l.packs - 1)} disabled={l.packs <= 1} aria-label="One fewer" className={`${s} rounded-l-md text-ink hover:bg-sign-soft disabled:opacity-30`}>
        −
      </button>
      <span className="num w-6 text-center text-sm font-semibold">{l.packs}</span>
      <button type="button" onClick={() => set(l.need_id, l.packs + 1)} aria-label="One more" className={`${s} rounded-r-md text-ink hover:bg-sign-soft`}>
        +
      </button>
    </div>
  );
}

/** Spent against the budget, as a bar: green inside it, chilli over it. */
function BudgetMeter({ total, budget }: { total: number; budget: number | null }) {
  if (budget == null) return null;
  const share = Math.min(1, total / budget);
  const over = total > budget;
  return (
    <div className="px-5 pb-3 pt-2">
      <div className="flex justify-between text-sm">
        <span className="text-ink-soft">
          <span className="num font-semibold text-ink">{rupees(total)}</span> of {rupees(budget)}
        </span>
        <span className={`num font-semibold ${over ? "text-chilli" : "text-sign"}`}>{over ? `${rupees(total - budget)} over` : `${rupees(budget - total)} left`}</span>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-wall" role="meter" aria-valuemin={0} aria-valuemax={budget} aria-valuenow={total} aria-label="Spent of budget">
        <div className={`h-full rounded-full ${over ? "bg-chilli" : "bg-sign"}`} style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}

function Header({ title, total }: { title: string; total: number }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-t-[4px] bg-sign px-5 py-3 shadow-[0_4px_0_var(--color-turmeric)]">
      <h3 className="font-sign text-xl leading-tight text-on-sign">{title}</h3>
      <span className="num rounded-sm bg-turmeric px-2.5 py-0.5 text-lg font-bold text-ink">{rupees(total)}</span>
    </div>
  );
}

function groupBy<T>(xs: T[], key: (x: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return [...m];
}

/** A. By aisle: how a shop is laid out. Compact rows, a subtotal per aisle, the budget as a bar. */
function ByAisle({ brief, cart }: Props) {
  const { lines, total, set } = usePacks(cart);
  const counted = lines.filter((l) => l.counted);
  return (
    <article className={`${PANEL} overflow-hidden`}>
      <Header title="Your cart" total={total} />
      <BudgetMeter total={total} budget={brief.budget_inr} />
      {groupBy(counted, (l) => l.product.category).map(([cat, ls]) => (
        <section key={cat} className="border-t border-line">
          <h4 className="flex items-center justify-between bg-wall px-5 py-1.5 text-sm font-semibold text-ink">
            <span>
              <span aria-hidden>{AISLE[cat as Category].glyph}</span> {AISLE[cat as Category].name}
            </span>
            <span className="num text-ink-soft">{rupees(ls.reduce((s, l) => s + l.line_total, 0))}</span>
          </h4>
          <ul className="divide-y divide-line px-5">
            {ls.map((l) => (
              <li key={l.need_id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold leading-snug text-ink">{l.product.name}</p>
                  <p className="truncate text-xs text-ink-soft">
                    {l.product.brand} · {l.product.pack_label} · <span className="text-sign">{l.why || l.label}</span>
                  </p>
                </div>
                <Stepper l={l} set={set} small />
                <span className="num w-16 text-right font-bold text-ink">{rupees(l.line_total)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Footer lines={lines} />
    </article>
  );
}

/** B. A bill: dense rows with an aisle tile, quantity first, everything on one line where it fits. */
function Bill({ brief, cart }: Props) {
  const { lines, total, set } = usePacks(cart);
  const counted = lines.filter((l) => l.counted);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <article className={`${PANEL} overflow-hidden`}>
      <Header title="Your cart" total={total} />
      <p className="px-5 pt-3 text-sm text-ink-soft">
        {counted.length} items{brief.budget_inr != null ? ` · budget ${rupees(brief.budget_inr)}` : ""}
      </p>
      <ul className="px-3 py-2">
        {counted.map((l) => (
          <li key={l.need_id} className="rounded-md px-2 hover:bg-wall">
            <button type="button" onClick={() => setOpen(open === l.need_id ? null : l.need_id)} aria-expanded={open === l.need_id} className="flex w-full items-center gap-3 py-2 text-left">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-sign-soft text-xl" aria-hidden>
                {AISLE[l.product.category].glyph}
              </span>
              <span className="num w-7 shrink-0 text-sm font-semibold text-ink-soft">{l.packs}×</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{l.product.name}</span>
                <span className="block truncate text-xs text-ink-soft">
                  {l.product.brand} · {l.product.pack_label}
                </span>
              </span>
              <span className="num shrink-0 font-bold text-ink">{rupees(l.line_total)}</span>
            </button>
            {open === l.need_id && (
              <div className="flex flex-wrap items-center gap-3 pb-3 pl-[4.75rem] text-sm">
                <span className="rounded-full bg-sign-soft px-2 py-0.5 text-xs font-semibold text-sign">{l.why || l.label}</span>
                <Stepper l={l} set={set} small />
                <button type="button" className={button("quiet", "text-sm")}>
                  Swap
                </button>
                <button type="button" className="text-sm text-ink-soft hover:text-chilli">
                  Remove
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mx-5 flex justify-between border-t-2 border-dashed border-line py-3 text-lg font-bold">
        <span>Total</span>
        <span className="num">{rupees(total)}</span>
      </div>
      <Footer lines={lines} />
    </article>
  );
}

/** C. By what it's for: one card per part of the request, items as tiles. Shows the plan, not the aisle. */
function ByPurpose({ brief, cart }: Props) {
  const { lines, total, set } = usePacks(cart);
  const counted = lines.filter((l) => l.counted);
  return (
    <article className={`${PANEL} overflow-hidden`}>
      <Header title="Your cart" total={total} />
      <BudgetMeter total={total} budget={brief.budget_inr} />
      <div className="space-y-4 px-4 pb-4">
        {groupBy(counted, (l) => l.group).map(([group, ls]) => (
          <section key={group} className="rounded-md border border-line">
            <h4 className="flex items-baseline justify-between px-3 pt-2.5 font-semibold text-ink">
              <span className="capitalize">{group}</span>
              <span className="num text-sm font-normal text-ink-soft">
                {ls.length} items · {rupees(ls.reduce((s, l) => s + l.line_total, 0))}
              </span>
            </h4>
            <ul className="grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-3">
              {ls.map((l) => (
                <li key={l.need_id} className="flex flex-col rounded-md bg-wall p-2.5">
                  <span className="text-2xl" aria-hidden>
                    {AISLE[l.product.category].glyph}
                  </span>
                  <span className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-ink">{l.product.name}</span>
                  <span className="truncate text-xs text-ink-soft">
                    {l.product.brand} · {l.product.pack_label}
                  </span>
                  <span className="mt-auto flex items-center justify-between pt-2">
                    <Stepper l={l} set={set} small />
                    <span className="num font-bold text-ink">{rupees(l.line_total)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <Footer lines={lines} />
    </article>
  );
}

/** Unticked pantry items, the same in each layout. */
function Footer({ lines }: { lines: Line[] }) {
  const off = lines.filter((l) => !l.counted);
  if (!off.length) return null;
  return <p className="border-t border-line px-5 py-2.5 text-sm text-ink-soft">Not added, you probably have it: {off.map((l) => l.label.toLowerCase()).join(", ")}.</p>;
}

export function Layouts(props: Props) {
  const options = [
    { id: "a", title: "A. By aisle", note: "Grouped as a shop is laid out, a subtotal per aisle, the budget as a bar. Compact rows with the stepper on every line.", C: ByAisle },
    { id: "b", title: "B. Bill", note: "The densest: one row per item with an aisle tile, quantity first. Tap a row for why it's there, the stepper, swap and remove.", C: Bill },
    { id: "c", title: "C. By what it's for", note: "One card per part of the request (the weekly shop, the dish, the cleaning), items as tiles. Shows the plan rather than the shop.", C: ByPurpose },
  ];
  return (
    <main className="mx-auto max-w-[1400px] px-4 py-8">
      <h1 className="font-sign text-3xl text-sign">Cart layouts</h1>
      <p className="mt-1 max-w-3xl text-ink-soft">
        One real cart (the solver over the catalogue, no model): {props.brief.summary}. Steppers work here; nothing is sent. Pick one, or parts of several.
      </p>
      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        {options.map(({ id, title, note, C }) => (
          <section key={id} id={id} aria-labelledby={`t-${id}`}>
            <h2 id={`t-${id}`} className="text-xl font-bold text-ink">
              {title}
            </h2>
            <p className="mb-3 mt-1 min-h-12 text-sm text-ink-soft">{note}</p>
            <C {...props} />
          </section>
        ))}
      </div>
    </main>
  );
}
