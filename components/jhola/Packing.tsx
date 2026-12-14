"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Line } from "@/lib/cart/types";
import { Tile } from "./tiles";

/** At most this many tiles drop in one go (40 ms apart); the rest simply appear. */
const MAX_ANIMATED = 12;
const STAGGER_MS = 40;
/** One drop (globals.css .pack-drop). */
const DROP_MS = 300;
/** Tiles shown peeking out of the bag. */
const SHOWN = 14;

const keyOf = (l: Line) => `${l.need_id}:${l.product.id}`;

/**
 * The jhola being packed: a cloth bag with each item's tile peeking out of it. As lines arrive, each new
 * tile drops in with a small bounce (300 ms, 40 ms stagger, 12 at most) and the bag's count ticks up.
 * With reduced motion the tiles fade in instead (globals.css).
 */
export function PackingBag({ lines, label }: { lines: Line[]; label: string }) {
  const seen = useRef<Set<string> | null>(null);
  const [delays, setDelays] = useState<Map<string, number>>(new Map());
  const [bump, setBump] = useState(0);
  const shown = lines.slice(-SHOWN);

  // Before paint, so a new tile never flashes in place before it drops.
  useLayoutEffect(() => {
    const keys = lines.map(keyOf);
    const before = seen.current ?? new Set<string>();
    const fresh = keys.filter((k) => !before.has(k));
    seen.current = new Set(keys);
    if (!fresh.length) return;
    const dropping = fresh.slice(-MAX_ANIMATED);
    setDelays((d) => {
      const next = new Map(d);
      dropping.forEach((k, i) => next.set(k, i * STAGGER_MS));
      return next;
    });
    setBump((b) => b + 1);
    // A tile starts hidden until its drop ends. Where animations don't run (a background tab, a paused
    // renderer), animationend never comes: settle every tile anyway once the drops should be over.
    // Not cleared when more lines arrive: each batch settles its own tiles.
    window.setTimeout(
      () =>
        setDelays((d) => {
          const next = new Map(d);
          dropping.forEach((k) => next.delete(k));
          return next;
        }),
      DROP_MS + dropping.length * STAGGER_MS + 200,
    );
  }, [lines]);

  if (!lines.length) return null;
  return (
    <div className="mx-4 mt-6 sm:mx-5" role="img" aria-label={label}>
      <div className="relative">
        {/* The handles. */}
        <span aria-hidden className="absolute -top-5 left-[18%] h-8 w-[22%] rounded-t-full border-[3px] border-b-0 border-turmeric" />
        <span aria-hidden className="absolute -top-5 right-[18%] h-8 w-[22%] rounded-t-full border-[3px] border-b-0 border-turmeric" />
        <div className="relative flex min-h-16 items-end gap-3 rounded-b-[28px] rounded-t-[10px] border-2 border-sign bg-sign-soft px-3 pb-3 pt-2">
          <ul className="flex min-w-0 flex-1 flex-wrap items-end gap-1" aria-hidden>
            {shown.map((l) => {
              const k = keyOf(l);
              const delay = delays.get(k);
              return (
                <li
                  key={k}
                  className={`${delay != null ? "pack-drop" : ""} rounded-[8px] bg-paper p-0.5 shadow-sm`}
                  style={delay != null ? { animationDelay: `${delay}ms` } : undefined}
                  onAnimationEnd={() =>
                    setDelays((d) => {
                      const next = new Map(d);
                      next.delete(k);
                      return next;
                    })
                  }
                >
                  <Tile kind={l.product.sub_category} category={l.product.category} size={30} />
                </li>
              );
            })}
            {lines.length > SHOWN && <li className="num self-center px-1 text-sm font-bold text-sign">+{lines.length - SHOWN}</li>}
          </ul>
          <span key={bump} aria-hidden className="painted num bag-bump inline-block shrink-0 text-[28px] leading-none">
            {lines.length}
          </span>
        </div>
      </div>
    </div>
  );
}

/** A small jhola glyph for the cart's peek bar. */
export function BagIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden className={className}>
      <path d="M8 9V7a4 4 0 0 1 8 0v2" fill="none" stroke="var(--color-turmeric)" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 9h16l-1.5 10.5a2 2 0 0 1-2 1.5h-9a2 2 0 0 1-2-1.5z" fill="currentColor" />
    </svg>
  );
}
