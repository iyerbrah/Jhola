"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cleanName, formatInr } from "@/components/format";
import { button, INPUT, PANEL, PriceTag } from "@/components/ui";
import { MicButton, useVoice, VoiceStatus } from "@/components/jhola/Voice";
import { payable } from "@/components/jhola/StoreCard";
import { COPY } from "@/lib/copy";
import { DIET_LABELS } from "@/lib/requirements";
import type { Cart, Member, Session } from "@/lib/cart/types";

export type GroupData = { session: Session; cart: Cart; members: Member[]; version: number };

const NAME_KEY = "jhola.group.name";
const POLL_MS = 8000;
const WISH_MAX = 300;

/** Who a line is for, as a pill: the friend's name on rani-soft, never colour alone. */
export function ForPill({ name }: { name: string }) {
  return <span className="inline-flex items-center rounded-full bg-rani-soft px-2 py-0.5 text-xs font-semibold text-ink">for {name}</span>;
}

function memberLabel(m: Member): string {
  return m.diet ? `${m.name} (${DIET_LABELS[m.diet]})` : m.name;
}

/** The cart as everyone sees it: each line with who asked for it. */
export function GroupCartList({ cart }: { cart: Cart }) {
  const lines = cart.lines.filter((l) => l.counted);
  if (!lines.length) return <p className="px-4 py-6 text-ink-soft">{COPY.emptyPrompt} The jhola is empty so far.</p>;
  return (
    <ul className="divide-y divide-line px-4">
      {lines.map((l) => (
        <li key={`${l.need_id}:${l.product.id}`} className="flex justify-between gap-3 py-3">
          <span className="min-w-0">
            <span className="block font-semibold text-ink">{cleanName(l.product)}</span>
            <span className="meta block text-sm text-ink-soft">
              {l.packs} × {l.product.brand}, {l.product.pack_label}
            </span>
            {l.for ? (
              <span className="mt-1 inline-block">
                <ForPill name={l.for} />
              </span>
            ) : null}
          </span>
          <span className="num shrink-0 font-bold text-ink">{formatInr(l.line_total)}</span>
        </li>
      ))}
    </ul>
  );
}

/** A friend's page for a group cart (/g/<id>): see the jhola, add a wish in your own words. */
export function GroupView({ id, initial }: { id: string; initial: GroupData }) {
  const [data, setData] = useState<GroupData>(initial);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const voice = useVoice(setText);
  const version = useRef(initial.version);
  version.current = data.version;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(NAME_KEY);
      if (saved) setName(saved);
    } catch {}
  }, []);

  // Other friends' wishes show up without a reload.
  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/group/${id}`, { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as GroupData;
      if (next.version !== version.current) setData(next);
    } catch {}
  }, [id]);
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible" && !busy) void refresh();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [refresh, busy]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    const w = text.trim();
    if (!n) return setError("Tell me your name first.");
    if (!w) return setError("Tell me what to add for you.");
    if (voice.listening) voice.stop();
    setBusy(true);
    setError(null);
    setReply(null);
    try {
      localStorage.setItem(NAME_KEY, n);
    } catch {}
    try {
      const res = await fetch(`/api/group/${id}/wish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, text: w }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Something went wrong. Please try again.");
        return;
      }
      setData({ session: body.session, cart: body.cart, members: body.members, version: body.version });
      setReply(body.question?.question ? `${body.reply} ${body.question.question}`.trim() : body.reply);
      if (body.status === "done") setText("");
    } catch {
      setError("Couldn't reach Jhola. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const { session, cart, members } = data;
  const count = cart.lines.filter((l) => l.counted).length;
  const occasion = session.brief.summary || "A group jhola";

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-48 pt-6 sm:px-6">
      <section aria-label="The occasion">
        <p className="text-sm font-semibold uppercase tracking-wide text-ink-soft">You&apos;re invited to add to</p>
        <h1 className="font-sign text-[1.75rem] leading-tight text-ink">{occasion}</h1>
        <p className="mt-2 text-ink-soft">Add your wish. I&apos;ll keep it in the same jhola.</p>
        {members.length > 0 && (
          <p className="mt-3 flex flex-wrap items-center gap-1.5 text-sm text-ink">
            <span className="text-ink-soft">Already in:</span>
            {members.map((m) => (
              <span key={m.name} className="rounded-full bg-rani-soft px-2 py-0.5 font-semibold text-ink">
                {memberLabel(m)}
              </span>
            ))}
          </p>
        )}
      </section>

      <article aria-label="The jhola" className={`${PANEL} mt-5 overflow-hidden`}>
        <div className="flex items-center justify-between gap-3 bg-sign px-4 py-3">
          <h2 className="font-sign text-xl leading-tight text-on-sign">
            {count} {count === 1 ? "thing" : "things"}
          </h2>
          <PriceTag amount={payable(cart).total} label={payable(cart).store ? `Total at ${payable(cart).store}` : "Total"} size="sm" />
        </div>
        <GroupCartList cart={cart} />
      </article>
      <p className="mt-3 text-sm text-ink-soft">{COPY.demoRibbon}. The host checks out.</p>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-line bg-paper/95 backdrop-blur">
        <form onSubmit={send} className="mx-auto max-w-xl px-4 pb-4 pt-3 sm:px-6" aria-busy={busy}>
          {(reply || error) && (
            <p role="status" aria-live="polite" className={`mb-2 rounded-md px-3 py-2 ${error ? "bg-chilli-soft font-semibold text-chilli" : "bg-sign-soft text-ink"}`}>
              {error ?? reply}
            </p>
          )}
          <label className="sr-only" htmlFor="group-name">
            {COPY.groupYourName}
          </label>
          <input
            id="group-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={30}
            autoComplete="given-name"
            placeholder={COPY.groupYourName}
            className={`${INPUT} mt-0 text-base`}
            disabled={busy}
          />
          <div className="mt-2 flex items-center gap-2">
            <label className="sr-only" htmlFor="group-wish">
              Your wish
            </label>
            <input
              id="group-wish"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={WISH_MAX}
              placeholder={busy ? COPY.inputBusy : COPY.groupAddPlaceholder}
              className={`${INPUT} mt-0 min-w-0 flex-1 text-base`}
              disabled={busy}
              enterKeyHint="send"
            />
            <MicButton voice={voice} text={text} disabled={busy} />
            <button type="submit" disabled={busy || !text.trim()} className={button("primary", "min-h-11 shrink-0")}>
              {busy ? COPY.ctaBusy : "Add"}
            </button>
          </div>
          <VoiceStatus voice={voice} />
        </form>
      </div>
    </main>
  );
}
