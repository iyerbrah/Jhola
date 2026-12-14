"use client";

/**
 * "Watch it work": replays one real recorded run (components/proof/replayRun.ts) with captions, frame by
 * frame. No model call and no network: it's a fixture and a timer.
 *
 * - Starts by itself the first time it scrolls into view; Play / Pause / Replay control it.
 * - With prefers-reduced-motion it never plays by itself and nothing slides: Back and Next step through it.
 * - Every frame is laid out from the start (hidden ones are invisible), so nothing on the page jumps.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { reasonPhrase } from "@/components/format";
import { REPLAY_RUN, type ReplayRun } from "./replayRun";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const rupees = (n: number) => `₹${inr.format(n)}`;

const CAPTIONS = ["It reads the occasion", "It writes a plan", "Code picks every product and price", "Code checks the cart"];

/** Frames: 0 message, 1 understood, 2 plan, then one per cart line, then checks, then the reply. */
export function timeline(run: ReplayRun = REPLAY_RUN) {
  const firstLine = 3;
  const checks = firstLine + run.lines.length;
  const reply = checks + 1;
  const delay = (f: number) => (f === 0 ? 900 : f === 1 ? 1300 : f === 2 ? 1500 : f < checks ? 380 : 1100);
  const caption = (f: number) => (f <= 1 ? 0 : f === 2 ? 1 : f < checks ? 2 : 3);
  return { firstLine, checks, reply, frames: reply + 1, delay, caption };
}

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
/** prefers-reduced-motion, live. On the server it's taken as "reduce", so nothing plays before hydration. */
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCE).matches,
    () => true,
  );
}

/**
 * `still`: show exactly this frame, with no motion, controls or footnote. The dev capture page uses it to
 * draw the landing page's video and the README GIF from this same component (app/dev/replay).
 */
export function Replay({ run = REPLAY_RUN, className = "", still }: { run?: ReplayRun; className?: string; still?: number }) {
  const t = useMemo(() => timeline(run), [run]);
  const last = t.frames - 1;
  const prefersReduce = usePrefersReducedMotion();
  const reduce = prefersReduce || still != null;
  const [played, setFrame] = useState(0);
  const frame = still ?? played;
  const [playing, setPlaying] = useState(false);
  const started = useRef(false);
  const root = useRef<HTMLDivElement>(null);

  // Autoplay once, when it first comes into view (never with reduced motion).
  useEffect(() => {
    if (reduce || started.current || !root.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !started.current) {
          started.current = true;
          setPlaying(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(root.current);
    return () => io.disconnect();
  }, [reduce]);

  useEffect(() => {
    if (!playing || frame >= last) return;
    const id = window.setTimeout(() => {
      setFrame(frame + 1);
      if (frame + 1 >= last) setPlaying(false);
    }, t.delay(frame));
    return () => window.clearTimeout(id);
  }, [playing, frame, last, t]);

  const replay = useCallback(() => {
    started.current = true;
    setFrame(0);
    setPlaying(!reduce);
  }, [reduce]);

  const shownLines = Math.max(0, Math.min(run.lines.length, frame - t.firstLine + 1));
  const total = run.lines.slice(0, shownLines).reduce((s, l) => s + l.qty * l.price, 0);
  const step = t.caption(frame);
  const anim = reduce ? "" : "transition-[opacity,transform] duration-300 ease-[cubic-bezier(.2,.8,.2,1)]";
  const show = (on: boolean, slide = true) => `${anim} ${on ? "opacity-100 translate-y-0" : `opacity-0 ${slide && !reduce ? "translate-y-2" : ""}`}`;

  return (
    <div ref={root} className={`rounded-[18px] border-2 border-sign bg-paper p-4 sm:p-6 ${className}`}>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="What happens, step by step">
        {CAPTIONS.map((c, i) => (
          <li
            key={c}
            aria-current={i === step ? "step" : undefined}
            className={`rounded-md border-2 px-3 py-2 text-sm leading-snug ${
              i === step ? "border-sign bg-sign text-on-sign" : i < step ? "border-sign-soft bg-sign-soft text-ink" : "border-line bg-paper text-ink-soft"
            }`}
          >
            <span className="font-semibold">{i + 1}.</span> {c}
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">
        Step {step + 1} of {CAPTIONS.length}: {CAPTIONS[step]}
      </p>

      <div className="mt-5 grid gap-5 md:grid-cols-[1fr_1.1fr]">
        {/* The chat */}
        <div className="flex flex-col gap-3" aria-label="The chat">
          <p className="max-w-[85%] self-end rounded-[14px] rounded-br-sm bg-sign px-3.5 py-2.5 text-on-sign">{run.message}</p>
          <div className={show(frame >= 1)} aria-hidden={frame < 1}>
            <p className="text-sm font-semibold text-ink-soft">I understood</p>
            <p className="mt-1 inline-block rounded-full bg-sign-soft px-3 py-1 font-semibold text-ink">{run.understood}</p>
          </div>
          <div className={show(frame >= 2)} aria-hidden={frame < 2}>
            <p className="text-sm font-semibold text-ink-soft">The list</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {run.plan.map((p) => (
                <li key={p} className="rounded-full border-2 border-line px-2.5 py-0.5 text-sm text-ink">
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <p className={`max-w-[85%] rounded-[14px] rounded-bl-sm bg-sign-soft px-3.5 py-2.5 text-ink ${show(frame >= t.reply)}`} aria-hidden={frame < t.reply}>
            {run.reply}
          </p>
        </div>

        {/* The cart */}
        <div className="rounded-md border-2 border-line p-3" aria-label="The cart">
          <div className="flex items-baseline justify-between border-b-2 border-sign pb-2">
            <span className="font-semibold text-ink">Jhola</span>
            <span className="num rounded-md bg-turmeric px-2 py-0.5 font-bold text-ink" aria-live="off">
              {rupees(total)}
            </span>
          </div>
          <ul className="divide-y divide-line">
            {run.lines.map((l, i) => (
              <li key={l.product_id} className={`flex items-baseline justify-between gap-3 py-1.5 ${show(i < shownLines)}`} aria-hidden={i >= shownLines}>
                <span className="min-w-0">
                  <span className="text-ink">
                    {l.qty} × {l.name}
                  </span>{" "}
                  <span className="narrow text-sm text-ink-soft">
                    {l.pack} · {reasonPhrase(l.why)}
                  </span>
                </span>
                <span className="num shrink-0 font-bold text-ink">{rupees(l.qty * l.price)}</span>
              </li>
            ))}
          </ul>
          <ul className={`mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t-2 border-sign pt-2 text-sm text-ink ${show(frame >= t.checks, false)}`} aria-hidden={frame < t.checks}>
            {run.checks.map((c) => (
              <li key={c}>
                <span className="font-bold text-sign" aria-hidden>
                  ✓
                </span>{" "}
                {c}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {still == null && (
      <>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {reduce ? (
          <>
            <button type="button" onClick={() => setFrame((f) => Math.max(0, f - 1))} disabled={frame === 0} className="min-h-11 rounded-full border-2 border-sign px-4 font-semibold text-sign disabled:opacity-50">
              Back
            </button>
            <button type="button" onClick={() => setFrame((f) => Math.min(last, f + 1))} disabled={frame === last} className="min-h-11 rounded-full bg-sign px-4 font-semibold text-on-sign disabled:opacity-50">
              Next step
            </button>
          </>
        ) : frame >= last ? null : (
          <button type="button" onClick={() => setPlaying((p) => !p)} className="min-h-11 rounded-full bg-sign px-4 font-semibold text-on-sign">
            {playing ? "Pause" : "Play"}
          </button>
        )}
        <button type="button" onClick={replay} className="min-h-11 rounded-full border-2 border-sign px-4 font-semibold text-sign">
          Replay
        </button>
      </div>
      <p className="narrow mt-3 text-sm text-ink-soft">
        A real run, replayed with no model call: {(run.ms / 1000).toFixed(1)} s, {run.model_calls} model calls, ${run.cost_usd.toFixed(4)}. The message, cart, total and reply are as recorded in
        the eval of {run.source.ran_at.slice(0, 10)}; the understanding line and the list are rebuilt from it, since the eval file doesn&apos;t keep them.
      </p>
      </>
      )}
    </div>
  );
}
