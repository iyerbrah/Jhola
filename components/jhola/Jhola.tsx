"use client";

import { useEffect, useRef, useState, type TouchEvent } from "react";
import { listText } from "@/lib/chat/client";
import { loadUsual, type Usual } from "@/lib/chat/usual";
import { COPY, STARTERS } from "@/lib/copy";
import { fitsDiet } from "@/lib/requirements";
import { isFood } from "@/lib/schema";
import type { Line } from "@/lib/cart/types";
import { GroupInvite } from "../group/GroupInvite";
import { Replay } from "../proof/Replay";
import { Sheet } from "../Sheet";
import { SiteFooter } from "../SiteFooter";
import { SiteHeader } from "../SiteHeader";
import { formatInr as rupees } from "../format";
import { button, H2, PriceTag, Steps } from "../ui";
import { useCatalog } from "../useCatalog";
import { CartPanel } from "./CartPanel";
import { ChatPanel } from "./ChatPanel";
import { Composer, type Chip } from "./Composer";
import { BagIcon } from "./Packing";
import { OrderedSheet, PickSheet, TraceSheet } from "./Sheets";
import { payable } from "./StoreCard";
import { useJhola, type ChatTurnView, type Placed } from "./useJhola";
import { useSpokenReplies } from "./Voice";

// Strings not in lib/copy.ts yet (reported for the copy pass).
const WATCH_IT_WORK = "Watch it work";

const STARTER_CHIPS: Chip[] = STARTERS.map((s) => ({ lead: s.kind, label: s.text, text: s.text }));

/**
 * Jhola: one chat, one cart. Phones: the chat fills the screen, the input, mic and suggestions are pinned at
 * the bottom in thumb reach, and the cart is a bottom sheet behind a peek bar. Desktop (1024+): chat left,
 * cart right.
 */
export function Jhola({ catalogSize }: { catalogSize: number }) {
  const j = useJhola();
  const [picking, setPicking] = useState<Line | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [trace, setTrace] = useState<ChatTurnView | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  /** The latest request was spoken: its reply is read aloud (with the speaker on Auto). */
  const [spoken, setSpoken] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const products = useCatalog(picking != null);

  const started = j.turns.length > 0 || j.now.cart.lines.length > 0;
  // While a turn streams, show what's arrived so far.
  const brief = j.live?.brief ?? j.now.session.brief;
  const needs = j.live?.needs ?? j.now.session.needs;
  const cart = j.live?.cart ?? j.now.cart;
  const checks = j.live?.checks ?? j.now.checks;
  const count = cart.lines.filter((l) => l.counted).length;
  const pay = payable(cart);

  const lastChat = [...j.turns].reverse().find((t): t is ChatTurnView => t.kind === "chat" && !!t.reply && t.state !== "working");
  useSpokenReplies(lastChat?.reply ? { id: String(lastChat.id), text: lastChat.reply } : null, spoken);

  const send = (text: string, viaVoice = false) => {
    setSpoken(viaVoice);
    void j.send(text);
  };

  async function copy() {
    try {
      await navigator.clipboard.writeText(listText(j.now.session, j.now.cart));
      setShareNote(COPY.copied);
    } catch {
      setShareNote(COPY.copyFailed);
    }
  }
  /** WhatsApp with the list and a link to the cart. The tab opens first, while the click still counts as the shopper's. */
  async function whatsapp() {
    const tab = window.open("", "_blank");
    setShareNote("Opening WhatsApp…");
    const r = await j.share();
    const list = listText(j.now.session, j.now.cart);
    const text = r.ok ? `${list}\n\nSee it or change it: ${window.location.origin}${r.path}` : list;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else window.location.href = url;
    setShareNote(null);
  }

  const invite = count > 0 && !j.busy ? <GroupInvite session={j.now.session} cart={j.now.cart} onUpdate={j.groupUpdate} /> : null;

  const panel = (bare = false) => (
    <CartPanel
      bare={bare}
      brief={brief}
      needs={needs}
      plan={j.busy && !j.live?.needs ? (j.live?.plan ?? null) : null}
      cart={cart}
      checks={checks}
      busy={j.busy}
      planning={j.busy && !!j.live?.needs}
      changed={j.changed}
      onTap={(a, text) => void j.tap(a, text)}
      onSwap={setPicking}
      onOrder={() => {
        setCartOpen(false);
        setPlaced(j.order());
      }}
      onCopy={copy}
      onWhatsApp={() => void whatsapp()}
      onNewCart={() => {
        setCartOpen(false);
        setShareNote(null);
        j.reset();
      }}
      shareNote={shareNote}
      slot={invite}
    />
  );

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <p className="bg-turmeric-soft px-4 py-1 text-center text-[13px] font-semibold leading-[18px] text-turmeric-text">{COPY.demoRibbon}</p>
      <SiteHeader current="home" onHome={j.reset}>
        {!started && (
          <div className="grid items-start gap-10 pb-8 pt-2 sm:pb-14 sm:pt-8 lg:grid-cols-[1fr_360px] lg:pb-16">
            <div>
              <h1 className="painted max-w-3xl text-[28px] leading-[32px] sm:text-[3.25rem] sm:leading-[1.02] lg:text-[4.25rem]">{COPY.heroLine}</h1>
              <p className="mt-3 max-w-xl leading-relaxed text-on-sign-soft sm:mt-5 sm:text-[1.1875rem]">{COPY.heroSub}</p>
              <button
                type="button"
                onClick={() => send(COPY.heroExample)}
                className="on-sign-focus mt-4 inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border-2 border-turmeric px-4 py-1.5 text-left font-semibold text-on-sign hover:bg-sign-deep"
              >
                <span aria-hidden className="painted text-xl leading-none">“</span>
                <span>{COPY.heroExample}</span>
              </button>
              <p className="narrow mt-3 text-[13px] text-on-sign-soft">{catalogSize.toLocaleString("en-IN")} real products</p>
            </div>
            <Preview />
          </div>
        )}
      </SiteHeader>

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        {!started ? (
          // Same columns as the sign, so the box never runs under the hanging board.
          <div className="grid gap-10 pt-6 sm:pt-10 lg:grid-cols-[1fr_360px]">
            <div className="max-w-2xl">
              <MyUsual onOrder={j.orderUsual} />
              <h2 className="font-sign text-[22px] leading-7 text-ink">{COPY.emptyPrompt}</h2>
              <Composer mode="start" busy={j.busy} onSend={send} chips={STARTER_CHIPS} inputRef={inputRef} />
              <p className="mt-2 text-sm text-ink-soft">{COPY.privacy}</p>
              <section aria-labelledby="watch" className="mt-10">
                <h2 id="watch" className={H2}>
                  {WATCH_IT_WORK}
                </h2>
                <Replay className="mt-4" />
              </section>
              <section aria-labelledby="how-it-goes" className="mt-12">
                <h2 id="how-it-goes" className={H2}>
                  {COPY.stepsTitle}
                </h2>
                <div className="mt-4">
                  <Steps compact steps={COPY.steps.map((s) => ({ title: s.title, body: s.body }))} />
                </div>
              </section>
            </div>
          </div>
        ) : (
          <main className="grid grid-cols-[minmax(0,1fr)] gap-8 pt-5 lg:grid-cols-[minmax(0,1fr)_440px] lg:pt-8">
            <ChatPanel
              turns={j.turns}
              busy={j.busy}
              canUndo={j.canUndo}
              onSend={send}
              onUndo={j.undo}
              onStop={j.stop}
              onConfirm={j.confirm}
              onDecline={j.decline}
              onTrace={setTrace}
              chips={followUps(j.now)}
              inputRef={inputRef}
              cartSummary={{ items: count, total: pay.total }}
              onOpenCart={() => setCartOpen(true)}
              peek={<PeekBar count={count} total={pay.total} eta={pay.eta} busy={j.busy} onOpen={() => setCartOpen(true)} />}
            />
            <div className="hidden lg:block">
              <div className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto pr-1">{panel()}</div>
            </div>
          </main>
        )}
      </div>
      {/* Phones in a chat: the pinned input owns the bottom of the screen. */}
      <div className={started ? "hidden lg:block" : ""}>
        <SiteFooter />
      </div>

      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} title={COPY.cartTitle} closeLabel={COPY.cartBack}>
        {panel(true)}
      </Sheet>
      <PickSheet
        line={picking}
        brief={j.now.session.brief}
        products={products}
        onClose={() => setPicking(null)}
        onPick={(p) => {
          if (picking) void j.tap({ type: "pin", need_id: picking.need_id, product_id: p.id, qty: null }, `Swapped ${picking.product.name} for ${p.name}`);
          setPicking(null);
        }}
      />
      <OrderedSheet
        placed={placed}
        onDone={() => {
          setPlaced(null);
          j.reset();
        }}
      />
      <TraceSheet turn={trace} onClose={() => setTrace(null)} />
    </div>
  );
}

/**
 * Phones: the top edge of the cart's bottom sheet, sitting on the input. Count, total and ETA at a glance;
 * a tap or an upward drag opens the sheet.
 */
function PeekBar({ count, total, eta, busy, onOpen }: { count: number; total: number; eta: number | null; busy: boolean; onOpen: () => void }) {
  const startY = useRef<number | null>(null);
  const onTouchStart = (e: TouchEvent) => (startY.current = e.touches[0].clientY);
  const onTouchMove = (e: TouchEvent) => {
    if (startY.current != null && startY.current - e.touches[0].clientY > 30) {
      startY.current = null;
      onOpen();
    }
  };
  return (
    <button
      type="button"
      onClick={onOpen}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      aria-label={`${COPY.cartTitle}: ${count} ${count === 1 ? "item" : "items"}, ${rupees(total)}${eta ? `, ${COPY.eta(eta)}` : ""}`}
      className="on-sign-focus relative -mx-4 -mt-2 mb-2 flex w-[calc(100%+2rem)] items-center gap-3 rounded-t-[18px] bg-sign px-4 pb-2.5 pt-4 text-left text-on-sign shadow-[0_-2px_0_var(--color-turmeric)] lg:hidden"
    >
      <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-on-sign-soft" />
      <BagIcon className="shrink-0 text-turmeric" />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="font-sign text-lg">{COPY.cartTitle}</span>
        <span className="narrow truncate text-[13px] text-on-sign-soft">
          {busy && !count ? COPY.cartFilling : COPY.cartPeek(count)}
          {eta ? ` · ${COPY.eta(eta)}` : ""}
        </span>
      </span>
      <PriceTag amount={total} size="sm" />
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden className="shrink-0 text-on-sign-soft">
        <path d="M3 10l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

/** Next things to ask, from the cart itself: "Make it vegetarian" only when some food in it isn't. */
function followUps(now: ReturnType<typeof useJhola>["now"]): Chip[] {
  const lines = now.cart.lines.filter((l) => l.counted);
  if (!lines.length) return STARTER_CHIPS.slice(0, 2);
  const b = now.session.brief;
  const chips: string[] = [];
  if (b.people) chips.push(`Make it for ${b.people + 2}`);
  if (!b.diet && lines.some((l) => isFood(l.product) && !fitsDiet(l.product, "veg"))) chips.push("Make it vegetarian");
  if (b.budget_inr == null && now.cart.total >= 200) chips.push(`Keep it under ${rupees(Math.floor((now.cart.total * 0.8) / 50) * 50)}`);
  else if (b.quality !== "value") chips.push("Cheaper brands");
  chips.push(lines.some((l) => isFood(l.product)) ? "Add something for dessert" : "Anything I've missed?");
  return chips.slice(0, 4).map((c) => ({ label: c, text: c }));
}

/** The last order in this browser, one tap to build again. Shown only after mount: it lives in localStorage. */
function MyUsual({ onOrder }: { onOrder: () => Promise<string | null> }) {
  const [usual, setUsual] = useState<Usual | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setUsual(loadUsual()), []);
  if (!usual) return null;
  const when = new Date(usual.saved_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return (
    <section aria-labelledby="usual" className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border-2 border-sign bg-paper px-4 py-3">
      <p className="min-w-0 flex-1">
        <span id="usual" className="block font-semibold text-ink">
          {COPY.usualTitle}
        </span>
        <span className="block text-sm text-ink-soft">
          {usual.items} {usual.items === 1 ? "item" : "items"}, <span className="num">{rupees(usual.total)}</span> on {when}. {COPY.usualNote}
        </span>
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(await onOrder());
          setBusy(false);
        }}
        className={button("primary", "shrink-0")}
      >
        {busy ? COPY.ctaBusy : COPY.usualCta}
      </button>
      {error && (
        <p role="alert" className="w-full text-sm text-chilli">
          {error}
        </p>
      )}
    </section>
  );
}

/** The sign's rate board: what one line turns into, hung from the signboard on two strings. Desktop only. */
function Preview() {
  const rows = [
    ["Coca-Cola, 4 × 750 ml", "drinks", "₹160"],
    ["Thums Up, 4 × 750 ml", "drinks", "₹160"],
    ["Cheesy nacho dip", "for the chips", "₹298"],
    ["Ice cubes, 2 kg", "keeps it cold", "₹100"],
    ["Paper cups, 50", "for 10", "₹70"],
  ];
  return (
    <div className="relative z-20 hidden lg:-mb-44 lg:block">
      <figure className="relative mt-10 rotate-[-1.5deg] rounded-md border-2 border-sign-deep bg-paper px-5 pb-5 pt-5 text-ink">
        {/* The strings it hangs from. */}
        <span className="absolute -top-12 left-10 h-12 w-0.5 rotate-[8deg] bg-sign-deep" aria-hidden />
        <span className="absolute -top-12 right-10 h-12 w-0.5 rotate-[-8deg] bg-sign-deep" aria-hidden />
        <figcaption className="text-sm text-ink-soft">One line in</figcaption>
        <p className="mt-0.5 text-xl font-bold leading-tight">kal raat 10 log aa rahe hain movie night ke liye, 2000 tak, jaldi chahiye</p>
        <p className="mt-3 rounded-r-md border-l-4 border-turmeric bg-turmeric-soft px-2.5 py-1.5 text-sm text-turmeric-text">
          <span className="font-semibold">{COPY.understood}</span> movie night for 10 tomorrow night (kal raat), up to ₹2,000
        </p>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {rows.map(([name, why, price]) => (
            <li key={name} className="flex items-center justify-between gap-2 py-1.5">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate font-semibold">{name}</span>
                <span className="rounded-full bg-sign-soft px-2 py-0.5 text-xs font-semibold text-sign">{why}</span>
              </span>
              <span className="num font-semibold">{price}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-end justify-between gap-3">
          <ul className="text-sm font-semibold text-sign">
            <li>✓ Party basics covered</li>
            <li>✓ Under ₹2,000</li>
            <li>✓ Gali No. 4 Store · 12 min</li>
          </ul>
          <span className="price-tag num text-3xl">₹1,766</span>
        </div>
      </figure>
    </div>
  );
}
