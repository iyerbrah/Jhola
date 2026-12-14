"use client";

import { useState, type ReactNode } from "react";
import type { Action } from "@/lib/chat/session";
import { DIET_LABELS } from "@/lib/requirements";
import { QUALITIES, type Brief, type Cart, type Check, type Line, type Need } from "@/lib/cart/types";
import { COPY } from "@/lib/copy";
import report from "@/data/catalog/report.json";
import { cleanName, formatInr as rupees } from "../format";
import { button, chip, PANEL, PriceTag } from "../ui";
import { AISLE } from "./glyph";
import { useUnderTheHood } from "./HeaderControls";
import { LineRow, Thumb } from "./LineRow";
import { PackingBag } from "./Packing";
import { choiceOf, StoreCard } from "./StoreCard";
import { Tile } from "./tiles";

type Props = {
  brief: Brief;
  needs: Need[];
  /** The shopping list while a turn is writing it, before its needs arrive: shown on ruled paper. */
  plan: string[] | null;
  cart: Cart;
  checks: Check[];
  /** A turn is running: controls wait, and planned needs show as placeholders until their lines arrive. */
  busy: boolean;
  planning: boolean;
  changed: string[];
  onTap: (a: Action, text: string) => void;
  onSwap: (line: Line) => void;
  /** "Pack my jhola": logs the order and opens the thank-you popup. */
  onOrder: () => void;
  onCopy: () => void;
  /** Opens WhatsApp with the list and a link to the cart. */
  onWhatsApp: () => void;
  /** Clears the cart and the chat, after the shopper says yes. */
  onNewCart: () => void;
  /** What the last copy or send did: "List copied". */
  shareNote: string | null;
  /** Inside a sheet that has its own title: no card frame, handle or heading. */
  bare?: boolean;
  /** Sits under the cart's header: the group invite. */
  slot?: ReactNode;
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function CartPanel({ brief, needs, plan, cart, checks, busy, planning, changed, onTap, onSwap, onOrder, onCopy, onWhatsApp, onNewCart, shareNote, bare = false, slot }: Props) {
  const [hood] = useUnderTheHood();
  const counted = cart.lines.filter((l) => l.counted);
  const pantry = cart.lines.filter((l) => !l.counted && l.role === "pantry");
  const suggestions = cart.lines.filter((l) => !l.counted && l.role !== "pantry");
  const placeholders = planning ? needs.filter((n) => n.ticked && !cart.lines.some((l) => l.need_id === n.id)) : [];
  const listing = plan && plan.length > 0 && !planning ? plan : null;
  const empty = !counted.length && !placeholders.length && !listing;
  const [confirmNew, setConfirmNew] = useState(false);

  const aisles = [...new Set(counted.map((l) => l.product.category))];
  const packs = counted.reduce((n, l) => n + l.packs, 0);
  const missed = cart.missed ?? [];
  const budget = cart.budget_inr ?? brief.budget_inr;
  const store = cart.delivery && counted.length ? choiceOf(cart.delivery, cart.delivery.chosen) : null;
  const pay = store?.total ?? cart.total;

  return (
    <article aria-label={COPY.cartTitle} className={bare ? "-mx-5 -mt-5 flex flex-col" : `${PANEL} flex flex-col`}>
      {/* The cart's own little sign: its name and the tag with what you'd pay. It stays in view while the lines scroll. */}
      {!bare && (
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-[4px] bg-sign px-5 py-3.5 shadow-[0_4px_0_var(--color-turmeric)]">
          <h2 className="font-sign text-2xl leading-tight text-on-sign">{COPY.cartTitle}</h2>
          <span aria-live="polite">
            <PriceTag amount={pay} label={COPY.cartTotal} />
          </span>
        </div>
      )}

      {slot && <div className="border-b border-line px-4 py-3 sm:px-5">{slot}</div>}
      {cart.delivery && counted.length > 0 && <StoreCard delivery={cart.delivery} />}
      <PackingBag lines={counted} label={`${counted.length} ${counted.length === 1 ? "item" : "items"} in the jhola`} />

      {(hasPreferences(brief) || checks.length > 0) && (
        <header className="border-b border-line px-5 pb-4 pt-4">
          <Preferences brief={brief} disabled={busy} onTap={onTap} />
          {checks.length > 0 && <Checklist checks={checks} hood={hood} />}
        </header>
      )}

      <div className="flex-1">
        {empty && !busy && <p className="px-5 py-10 text-center text-ink-soft">{COPY.cartEmpty}</p>}
        {listing && (
          <section aria-label="Shopping list" className="mx-5 my-4 rounded-r-md border-l-4 border-turmeric bg-turmeric-soft px-4 py-3">
            <h3 className="wide text-sm font-semibold text-turmeric-text">{COPY.writingList}</h3>
            <ul className="mt-1.5 divide-y divide-turmeric/40 font-medium text-ink">
              {listing.map((line, i) => (
                <li key={`${i}:${line}`} className="flex h-9 items-center justify-between gap-3">
                  <span className="min-w-0 truncate">{line}</span>
                  <span className="skeleton h-3.5 w-14 shrink-0 bg-turmeric/50!" aria-hidden />
                </li>
              ))}
            </ul>
            <p className="sr-only" role="status">
              Jhola wrote a list of {listing.length} items and is finding the products.
            </p>
          </section>
        )}

        {/* Lines by aisle, the way a shop is laid out. */}
        {aisles.map((a) => {
          const lines = counted.filter((l) => l.product.category === a);
          return (
            <section key={a} aria-label={AISLE[a].name}>
              <h3 className="flex items-center justify-between gap-3 border-b border-line bg-wall px-5 py-1.5 text-sm font-semibold text-ink">
                <span className="flex items-center gap-1.5">
                  <Tile category={a} size={22} />
                  {AISLE[a].name}
                </span>
                <span className="font-normal text-ink-soft">
                  {lines.length} {lines.length === 1 ? "item" : "items"}
                </span>
              </h3>
              <ul className="divide-y divide-line px-5">
                {lines.map((l) => (
                  <LineRow
                    key={`${l.need_id}:${l.product.id}`}
                    line={l}
                    people={brief.people}
                    changed={changed.includes(l.product.id)}
                    disabled={busy}
                    onQty={(n) => onTap({ type: "pin", need_id: l.need_id, product_id: l.product.id, qty: n }, `${l.product.name}: ${n} pack${n === 1 ? "" : "s"}`)}
                    onSwap={() => onSwap(l)}
                    onRemove={() => onTap({ type: "remove_need", need_id: l.need_id }, `Removed ${l.product.name}`)}
                  />
                ))}
              </ul>
            </section>
          );
        })}
        {placeholders.length > 0 && (
          <ul aria-label="Being planned" className="divide-y divide-line px-5">
            {placeholders.map((n) => (
              <li key={n.id} className="flex items-center gap-3 py-3">
                <span className="skeleton h-12 w-12 shrink-0 rounded-md" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{n.label}</span>
                  {n.why && <span className="mt-1 inline-block rounded-full bg-sign-soft px-2 py-0.5 text-xs font-semibold text-sign">{n.why}</span>}
                </span>
                <span className="skeleton h-4 w-12" aria-hidden />
              </li>
            ))}
          </ul>
        )}

        {(cart.unmet.length > 0 || cart.dropped.length > 0 || cart.skipped.length > 0) && (
          <section aria-label={COPY.notInCart} className="mx-5 my-4 space-y-1 rounded-md border border-dashed border-ink-soft px-4 py-3 text-sm">
            <h3 className="wide font-semibold text-ink">{COPY.notInCart}</h3>
            {cart.unmet.map((u) => (
              <p key={u.need_id} className="text-turmeric-text">
                ⚠ No {u.label.toLowerCase()}: {u.detail}.
              </p>
            ))}
            {cart.dropped.map((d) => (
              <p key={d.need_id} className="text-ink-soft">
                Left out {d.label.toLowerCase()} to fit the budget.
              </p>
            ))}
            {cart.skipped.map((s) => (
              <p key={s.need_id} className="text-ink-soft">
                {s.reason === "rule"
                  ? `Left out ${s.label.toLowerCase()} (${s.rule}).`
                  : s.reason === "diet"
                    ? `Left out ${s.label.toLowerCase()}: nothing of the kind here is ${DIET_LABELS[s.rule as keyof typeof DIET_LABELS] ?? s.rule}.`
                    : `Skipped ${s.label.toLowerCase()}: you said you have it.`}
              </p>
            ))}
          </section>
        )}

        {counted.length > 0 && missed.length > 0 && (
          <section aria-labelledby="missed" className="border-t border-line py-4">
            <div className="flex items-baseline justify-between gap-3 px-5">
              <h3 id="missed" className="wide font-semibold text-ink">
                {COPY.missed}
              </h3>
              {hood && <span className="text-xs text-ink-soft">Picked by code</span>}
            </div>
            <ul className="mt-2.5 flex snap-x scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-1">
              {missed.map((m) => (
                <li key={m.product.id} className="flex w-36 shrink-0 snap-start flex-col rounded-md border border-line bg-paper p-2.5">
                  <Thumb product={m.product} size="sm" />
                  <p className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-ink">{cleanName(m.product)}</p>
                  <p className="truncate text-xs text-ink-soft">
                    {m.product.brand} · {m.product.pack_label}
                  </p>
                  <p className="text-xs text-sign">{cap(m.why)}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <span className="num font-bold text-ink">{rupees(m.product.price)}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onTap({ type: "add_product", product_id: m.product.id }, `Added ${m.product.name}`)}
                      aria-label={`Add ${m.product.name}, ${m.product.brand} ${m.product.pack_label}, ${rupees(m.product.price)}`}
                      className="rounded-md border-2 border-sign px-2.5 py-0.5 text-sm font-bold text-sign hover:bg-sign-soft disabled:opacity-40"
                    >
                      Add
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {[
          { title: COPY.pantryTitle, hint: COPY.pantryHint, lines: pantry },
          { title: COPY.ideasTitle, hint: COPY.ideasHint, lines: suggestions },
        ]
          .filter((s) => s.lines.length)
          .map((s) => (
            <section key={s.title} className="mx-5 mb-3 mt-3 rounded-md bg-wall px-4 py-3" aria-label={s.title}>
              <h3 className="wide font-semibold text-ink">{s.title}</h3>
              <p className="text-sm text-ink-soft">{s.hint}</p>
              <ul className="mt-2 space-y-0.5">
                {s.lines.map((l) => (
                  <li key={l.need_id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-md px-1 py-1.5 hover:bg-paper">
                      <input
                        type="checkbox"
                        checked={false}
                        disabled={busy}
                        aria-label={`Add ${l.product.name}, ${l.product.brand} ${l.product.pack_label}`}
                        onChange={() => onTap({ type: "tick", need_id: l.need_id, ticked: true }, `Added ${l.product.name}`)}
                        className="h-5 w-5 shrink-0 accent-sign"
                      />
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="font-semibold text-ink">{cleanName(l.product)}</span>
                        <span className="text-ink-soft">
                          , {l.product.brand} {l.product.pack_label}
                        </span>
                        {l.why && <span className="block text-sign">{l.why}</span>}
                      </span>
                      <span className="num shrink-0 text-sm text-ink-soft">{rupees(l.line_total)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ))}

        {counted.length > 0 && (
          <section aria-labelledby="bill" className="mx-5 my-4 rounded-md border border-line px-4 py-3 text-sm">
            <h3 id="bill" className="wide font-semibold text-ink">
              {COPY.billDetails}
            </h3>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">
                  Items total ({counted.length} {counted.length === 1 ? "item" : "items"}, {packs} {packs === 1 ? "pack" : "packs"})
                </dt>
                <dd className="num text-ink">{rupees(store?.items ?? cart.total)}</dd>
              </div>
              {store && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">
                    {store.name} · {COPY.eta(store.eta)}
                  </dt>
                  <dd className="num text-ink">{store.fee > 0 ? `+${rupees(store.fee)}` : "₹0"}</dd>
                </div>
              )}
              {budget != null && budget > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">Your budget {rupees(budget)}</dt>
                  <dd className={`num font-semibold ${pay > budget ? "text-chilli" : "text-sign"}`}>
                    {pay > budget ? `${rupees(pay - budget)} over` : `${rupees(budget - pay)} left`}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3 border-t border-dashed border-line pt-1.5 text-base font-bold text-ink">
                <dt>{COPY.cartTotal}</dt>
                <dd className="num">{rupees(pay)}</dd>
              </div>
            </dl>
            <p className="mt-1.5 text-xs text-ink-soft">{COPY.pricesNote(report.prices_as_of)}</p>
          </section>
        )}

        {confirmNew ? (
          <div role="group" aria-labelledby="start-over" className="mx-5 mb-4 rounded-md border border-line bg-paper px-4 py-3">
            <p id="start-over" className="font-semibold text-ink">
              {COPY.startOverAsk}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmNew(false);
                  onNewCart();
                }}
                className={button("primary")}
              >
                {COPY.startOverYes}
              </button>
              {/* The safe answer takes focus, since the button that opened this is gone. */}
              <button type="button" autoFocus onClick={() => setConfirmNew(false)} className={button("secondary")}>
                {COPY.keepCart}
              </button>
            </div>
          </div>
        ) : (
          <div className="mb-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 px-5 text-sm">
            <button type="button" onClick={onWhatsApp} disabled={busy || !counted.length} className={button("quiet")}>
              {COPY.whatsapp}
            </button>
            <button type="button" onClick={onCopy} disabled={!counted.length} className={button("quiet")}>
              {COPY.copyList}
            </button>
            <button type="button" onClick={() => setConfirmNew(true)} disabled={busy} className={button("quiet")}>
              {COPY.newCart}
            </button>
          </div>
        )}
        {shareNote && (
          <p role="status" className="-mt-2 mb-4 text-center text-sm text-ink-soft">
            {shareNote}
          </p>
        )}
      </div>

      {/* Always in reach: what you'd pay and the one next step. */}
      <div className="sticky bottom-0 z-10 flex items-center gap-3 border-t-2 border-sign bg-paper px-5 py-3">
        <p className="leading-tight">
          <span className="num block text-xl font-bold text-ink" aria-live="polite">
            <span className="sr-only">{COPY.cartTotal}: </span>
            {rupees(pay)}
          </span>
          <span className="block text-xs text-ink-soft">{COPY.doneSub(counted.length)}</span>
        </p>
        <button type="button" onClick={onOrder} disabled={busy || !counted.length} className={button("buy", "ml-auto flex-1 whitespace-nowrap px-3 text-base sm:text-lg")}>
          {COPY.done}
        </button>
      </div>
    </article>
  );
}

const hasPreferences = (brief: Brief) =>
  brief.people != null || brief.budget_inr != null || !!brief.diet || brief.rules.length > 0 || (brief.avoid ?? []).length > 0 || !!brief.summary;

/** The pinned preferences: people, budget, diet, quality and every standing rule, each one tap to change. */
function Preferences({ brief, disabled, onTap }: { brief: Brief; disabled: boolean; onTap: (a: Action, text: string) => void }) {
  const [editingBudget, setEditingBudget] = useState(false);
  const [budget, setBudget] = useState("");
  const x = (label: string, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`Remove ${label}`}
      className="-mr-1 flex h-5 w-5 items-center justify-center rounded-full text-ink-soft hover:bg-chilli-soft hover:text-chilli disabled:opacity-40"
    >
      <svg viewBox="0 0 16 16" width="10" height="10" aria-hidden>
        <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </button>
  );
  const step = "flex h-6 w-6 items-center justify-center rounded-full text-base leading-none hover:bg-sign-soft disabled:opacity-30";
  if (!hasPreferences(brief)) return null;
  return (
    <div role="group" aria-label="Your preferences">
      <p className="wide text-sm font-semibold text-ink">{COPY.preferences}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {brief.people != null && (
          <span className={chip("pref", "px-1.5")}>
            <button
              type="button"
              disabled={disabled || brief.people <= 1}
              onClick={() => onTap({ type: "brief", people: brief.people! - 1 }, `${brief.people! - 1} ${brief.people! - 1 === 1 ? "person" : "people"}`)}
              aria-label="One person fewer"
              className={step}
            >
              −
            </button>
            <span className="num">
              {brief.people} {brief.people === 1 ? "person" : "people"}
            </span>
            <button
              type="button"
              disabled={disabled || brief.people >= 50}
              onClick={() => onTap({ type: "brief", people: brief.people! + 1 }, `${brief.people! + 1} people`)}
              aria-label="One person more"
              className={step}
            >
              +
            </button>
          </span>
        )}
        {brief.budget_inr != null ? (
          <span className={chip("pref")}>
            <span className="num">Budget {rupees(brief.budget_inr)}</span>
            {x("the budget", () => onTap({ type: "brief", budget_inr: 0 }, "No budget"))}
          </span>
        ) : editingBudget ? (
          <form
            className={chip("pref", "focus-within:border-rani")}
            onSubmit={(e) => {
              e.preventDefault();
              const n = Math.round(Number(budget));
              if (n > 0) onTap({ type: "brief", budget_inr: n }, `Budget ${rupees(n)}`);
              setEditingBudget(false);
              setBudget("");
            }}
          >
            <label htmlFor="budget" className="sr-only">
              Budget in rupees
            </label>
            ₹<input id="budget" autoFocus inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ""))} className="num w-16 bg-transparent focus:outline-none" />
            <button type="submit" className="font-semibold text-sign">
              Set
            </button>
          </form>
        ) : (
          <button type="button" disabled={disabled} onClick={() => setEditingBudget(true)} className={chip("add")}>
            + Budget
          </button>
        )}
        {brief.diet && (
          <span className={chip("diet")}>
            {cap(DIET_LABELS[brief.diet])}
            {x(DIET_LABELS[brief.diet], () => onTap({ type: "brief", diet: "any" }, "No diet rule"))}
          </span>
        )}
        {brief.rules.map((r) => (
          <span key={r.label} className={chip("pref")}>
            {r.label}
            {x(r.label, () => onTap({ type: "remove_rule", label: r.label }, `Removed "${r.label}"`))}
          </span>
        ))}
        {(brief.avoid ?? []).map((c) => (
          <span key={`avoid-${c}`} className={chip("diet")}>
            No {c}
            {x(`No ${c}`, () => onTap({ type: "remove_avoid", value: c }, `${cap(c)} is fine now`))}
          </span>
        ))}
        {[...(brief.prefer?.labels ?? []), ...(brief.prefer?.brands ?? [])].map((v) => {
          const label = cap(v.replace(/_/g, " "));
          return (
            <span key={`prefer-${v}`} className={chip("pref")}>
              Prefer {label}
              {x(`Prefer ${label}`, () => onTap({ type: "remove_prefer", value: v }, `No preference for ${label}`))}
            </span>
          );
        })}
      </div>
      <div className="mt-2.5 inline-flex rounded-full border border-line bg-wall p-0.5 text-sm" role="radiogroup" aria-label="Quality">
        {QUALITIES.map((q) => (
          <button
            key={q}
            type="button"
            role="radio"
            aria-checked={brief.quality === q}
            disabled={disabled}
            onClick={() => brief.quality !== q && onTap({ type: "brief", quality: q }, `${cap(q)} picks`)}
            className={`rounded-full px-3.5 py-1 transition-colors ${brief.quality === q ? "bg-sign font-semibold text-on-sign" : "text-ink-soft hover:text-ink"}`}
          >
            {cap(q)}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * What code checked, not the model. Shoppers see "All good" or what isn't; under the hood, every check
 * and who checked it.
 */
function Checklist({ checks, hood }: { checks: Check[]; hood: boolean }) {
  const pass = checks.filter((c) => c.status === "pass");
  const other = checks.filter((c) => c.status !== "pass");
  if (!hood)
    return (
      <section className="mt-3 text-sm first:mt-0" aria-label={COPY.allGood}>
        {other.length === 0 ? (
          <p className="font-semibold text-sign">
            <span aria-hidden>✓ </span>
            {COPY.allGood}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {other.map((c) => (
              <li key={c.id} className={c.status === "fail" ? "font-semibold text-chilli" : "text-turmeric-text"}>
                <span aria-hidden>{c.status === "fail" ? "✗ " : "⚠ "}</span>
                {c.label}
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  return (
    <section className="mt-4 rounded-md bg-sign-soft px-3 py-2.5 text-sm first:mt-0" aria-label="Checks">
      <h3 className="wide font-semibold text-sign">Checked by code, not the model</h3>
      <ul className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-sign">
        {pass.map((c) => (
          <li key={c.id}>
            <span aria-hidden>✓ </span>
            {c.label}
          </li>
        ))}
      </ul>
      {other.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 border-t border-sign/20 pt-1.5">
          {other.map((c) => (
            <li key={c.id} className={c.status === "fail" ? "font-semibold text-chilli" : "text-turmeric-text"}>
              <span aria-hidden>{c.status === "fail" ? "✗ " : "⚠ "}</span>
              {c.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
