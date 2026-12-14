"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { listText } from "@/lib/chat/client";
import { loadUsual, type Usual } from "@/lib/chat/usual";
import { fitsDiet } from "@/lib/requirements";
import { isFood } from "@/lib/schema";
import type { Line } from "@/lib/cart/types";
import { Sheet } from "../Sheet";
import { SiteFooter } from "../SiteFooter";
import { SiteHeader } from "../SiteHeader";
import { rupees } from "../format";
import { button, chip, H2, PANEL, PriceTag, Steps, tag } from "../ui";
import { useCatalog } from "../useCatalog";
import { CartPanel } from "./CartPanel";
import { MicButton, useVoice, VoiceStatus } from "./Voice";
import { ChatPanel } from "./ChatPanel";
import { OrderedSheet, PickSheet, TraceSheet } from "./Sheets";
import { useJhola, type ChatTurnView, type Placed } from "./useJhola";

/**
 * Five ways to start, each a different way to use Jhola. Every one is covered by the catalogue and passes the
 * solver's review in code (evals/coverage/requests.json, group "starters"), and each passed the live eval.
 */
export const STARTERS: { kind: string; text: string }[] = [
  { kind: "A meal", text: "Pasta night for 4, vegetarian, around ₹600" },
  { kind: "A quick list", text: "Milk, bread and eggs" },
  { kind: "The house", text: "Cleaning supplies for a 2BHK" },
  { kind: "An allergy", text: "Snacks for 10 kids, no nuts" },
  { kind: "All at once", text: "Weekly groceries for 2, cat food and diapers" },
];
export const EXAMPLES = STARTERS.map((s) => s.text);

/** Jhola: one chat, one cart. The conversation on the left, the cart it builds on the right (a sheet on phones). */
export function Jhola({ catalogSize }: { catalogSize: number }) {
  const j = useJhola();
  const [picking, setPicking] = useState<Line | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [trace, setTrace] = useState<ChatTurnView | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const products = useCatalog(picking != null);

  const started = j.turns.length > 0 || j.now.cart.lines.length > 0;
  // While a turn streams, show what's arrived so far.
  const brief = j.live?.brief ?? j.now.session.brief;
  const needs = j.live?.needs ?? j.now.session.needs;
  const cart = j.live?.cart ?? j.now.cart;
  const checks = j.live?.checks ?? j.now.checks;
  const count = cart.lines.filter((l) => l.counted).length;

  async function copy() {
    try {
      await navigator.clipboard.writeText(listText(j.now.session, j.now.cart));
      setShareNote("List copied");
    } catch {
      setShareNote("Couldn't copy here");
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
      flash={j.flash}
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
    />
  );

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader current="home" onHome={j.reset}>
        {!started && (
          <div className="grid items-start gap-10 pb-10 pt-4 sm:pb-14 sm:pt-10 lg:grid-cols-[1fr_360px] lg:pb-16">
            <div>
              <h1 className="painted max-w-3xl text-[2.5rem] leading-[0.98] sm:text-[4.75rem]">Say what you need. Jhola fills the cart.</h1>
              <p className="mt-4 max-w-xl leading-relaxed text-on-sign-soft sm:mt-6 sm:text-[1.1875rem]">
                Jhola is an AI shopping agent. Tell it what you need, the way you&apos;d tell your shopkeeper, and it builds a cart of groceries and household items from{" "}
                {catalogSize.toLocaleString("en-IN")} real products: in stock, the right amounts, within your budget. Then change anything by asking.
              </p>
              <p className="mt-4 flex max-w-xl flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm text-on-sign sm:text-base">
                <span className={tag("on-sign")}>Free demo</span>
                <span>Jhola never places real orders or takes payment. No sign-up: just try it.</span>
              </p>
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
              <StartBox onSend={j.send} />
              <section aria-labelledby="how-it-goes" className="mt-12">
                <h2 id="how-it-goes" className={H2}>
                  How it goes
                </h2>
                <div className="mt-4">
                  <Steps
                    compact
                    steps={[
                      { title: "Say what you need", body: "A dish, a list, an occasion or a budget, in your own words." },
                      { title: "Jhola builds the cart", body: "Real products in the right amounts, inside your budget and your rules. Each line says why it's there." },
                      { title: "Change it, then you're done", body: "Ask for any change or tap the cart. When it looks right, press “Looks good, I'm done”. Nothing is bought or charged." },
                    ]}
                  />
                </div>
              </section>
            </div>
          </div>
        ) : (
          <>
            {/* Phones: the cart's own little sign, pinned to the top and one tap away. */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open your cart: ${count} ${count === 1 ? "item" : "items"}, ${rupees(cart.total)}`}
              className="sticky top-0 z-20 -mx-4 mb-1 flex w-[calc(100%+2rem)] items-center justify-between gap-3 bg-sign px-4 py-2.5 text-left text-on-sign shadow-[0_4px_0_var(--color-turmeric)] lg:hidden"
            >
              <span className="flex flex-col leading-tight">
                <span className="font-sign text-xl">Your cart</span>
                <span className="text-sm text-on-sign-soft">
                  {j.busy && !count ? "Filling up…" : `${count} ${count === 1 ? "item" : "items"} · tap to open`}
                </span>
              </span>
              <span className="flex items-center gap-2.5">
                <PriceTag amount={cart.total} size="sm" />
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden className="text-on-sign-soft">
                  <path d="M3 10l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>
            <main className="grid grid-cols-[minmax(0,1fr)] gap-8 pt-6 lg:grid-cols-[minmax(0,1fr)_440px] lg:pt-8">
              <ChatPanel
                turns={j.turns}
                busy={j.busy}
                canUndo={j.canUndo}
                onSend={j.send}
                onUndo={j.undo}
                onStop={j.stop}
                onConfirm={j.confirm}
                onDecline={j.decline}
                onTrace={setTrace}
                chips={followUps(j.now)}
                inputRef={inputRef}
                cartSummary={{ items: count, total: cart.total }}
                onOpenCart={() => setCartOpen(true)}
              />
              <div className="hidden lg:block">
                <div className="sticky top-4 max-h-[calc(100vh-8rem)] overflow-y-auto pr-1">{panel()}</div>
              </div>
            </main>
          </>
        )}
      </div>
      <SiteFooter />

      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} title="Your cart" closeLabel="Back to chat">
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

/** Next things to ask, from the cart itself: "Make it vegetarian" only when some food in it isn't. */
function followUps(now: ReturnType<typeof useJhola>["now"]): string[] {
  const lines = now.cart.lines.filter((l) => l.counted);
  if (!lines.length) return EXAMPLES.slice(0, 2);
  const b = now.session.brief;
  const chips: string[] = [];
  if (b.people) chips.push(`Make it for ${b.people + 2}`);
  if (!b.diet && lines.some((l) => isFood(l.product) && !fitsDiet(l.product, "veg"))) chips.push("Make it vegetarian");
  if (b.budget_inr == null && now.cart.total >= 200) chips.push(`Keep it under ₹${Math.floor((now.cart.total * 0.8) / 50) * 50}`);
  else if (b.quality !== "value") chips.push("Cheaper brands");
  chips.push(lines.some((l) => isFood(l.product)) ? "Add something for dessert" : "Anything I've missed?");
  return chips.slice(0, 4);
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
          Your usual
        </span>
        <span className="block text-sm text-ink-soft">
          {usual.items} {usual.items === 1 ? "item" : "items"}, <span className="num">{rupees(usual.total)}</span> on {when}. Same products, prices checked again.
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
        {busy ? "Building…" : "Order my usual"}
      </button>
      {error && (
        <p role="alert" className="w-full text-sm text-chilli">
          {error}
        </p>
      )}
    </section>
  );
}

function StartBox({ onSend }: { onSend: (s: string) => void }) {
  const [text, setText] = useState("");
  const voice = useVoice(setText);
  const go = (s: string) => {
    if (s.trim().length < 3) return;
    voice.stop();
    onSend(s.trim());
  };
  return (
    <div>
      <form
        className={`${PANEL} flex flex-col gap-1.5 p-1.5 focus-within:border-rani sm:flex-row sm:gap-2`}
        onSubmit={(e) => {
          e.preventDefault();
          go(text);
        }}
      >
        <label htmlFor="start" className="sr-only">
          What do you need? Name a dish, a list or an occasion.
        </label>
        <input
          id="start"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          autoComplete="off"
          placeholder={voice.listening ? "Listening…" : "Name a dish, a list or an occasion"}
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-lg text-ink placeholder:text-ink-soft focus:outline-none"
        />
        <div className="flex items-center justify-end gap-2">
          <MicButton voice={voice} text={text} />
          <button type="submit" disabled={text.trim().length < 3} className={button("primary", "shrink-0")}>
            Build my cart
          </button>
        </div>
      </form>
      <VoiceStatus voice={voice} />
      <p className="mt-2 text-sm text-ink-soft">
        Each run is listed on the public{" "}
        <Link href="/history" className={button("quiet-soft")}>
          History
        </Link>{" "}
        page. Your messages stay private.
      </p>
      <p id="starters" className="mt-6 text-sm font-semibold text-ink-soft">
        Or try one of these
      </p>
      <div role="group" aria-labelledby="starters" className="mt-2 flex flex-wrap gap-2">
        {STARTERS.map((c) => (
          <button key={c.text} type="button" onClick={() => go(c.text)} className={chip("suggest", "text-left")}>
            <span className="font-semibold text-sign">{c.kind}</span>
            <span>{c.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** The sign's rate board: what one line turns into, hung from the signboard on two strings. Desktop only. */
function Preview() {
  const rows = [
    ["Penne pasta", "for the pasta", "₹108"],
    ["Tomatoes", "for the sauce", "₹9"],
    ["Fresh cream", "for the sauce", "₹67"],
    ["Cheese cubes", "to finish", "₹109"],
  ];
  return (
    <div className="relative z-20 hidden lg:-mb-44 lg:block">
      <figure className="relative mt-10 rotate-[-1.5deg] rounded-md border-2 border-sign-deep bg-paper px-5 pb-5 pt-5 text-ink">
        {/* The strings it hangs from. */}
        <span className="absolute -top-12 left-10 h-12 w-0.5 rotate-[8deg] bg-sign-deep" aria-hidden />
        <span className="absolute -top-12 right-10 h-12 w-0.5 rotate-[-8deg] bg-sign-deep" aria-hidden />
        <figcaption className="text-sm text-ink-soft">One line in</figcaption>
        <p className="mt-0.5 text-xl font-bold leading-tight">Pasta night for 4, vegetarian, around ₹600</p>
        <p className="mt-3 rounded-r-md border-l-4 border-turmeric bg-turmeric-soft px-2.5 py-1.5 text-sm text-turmeric-text">
          <span className="font-semibold">I understood:</span> pasta night, 4 people, vegetarian, ₹600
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
            <li>✓ All in stock</li>
            <li>✓ Under ₹600</li>
            <li>✓ Vegetarian</li>
          </ul>
          <span className="price-tag num text-3xl">₹293</span>
        </div>
      </figure>
    </div>
  );
}
