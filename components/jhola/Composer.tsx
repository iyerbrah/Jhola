"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { COPY } from "@/lib/copy";
import { button, PANEL } from "../ui";
import { MicButton, SpeakToggle, useVoice, VoiceStatus } from "./Voice";

export type Chip = { label: string; text: string; lead?: string };

type Props = {
  busy: boolean;
  /** text, and whether it came from speech (so the reply can be read aloud). */
  onSend: (text: string, spoken: boolean) => void;
  chips: Chip[];
  /** "start": the empty screen (inline on desktop); "cart": under the chat (sticky on desktop). */
  mode: "start" | "cart";
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  /** Phones: the cart's peek bar, on top of the dock. */
  peek?: ReactNode;
  autoFocus?: boolean;
};

/**
 * The input bar: suggestion chips in one sideways-scrolling row, then the box, the mic and Send. On phones it
 * is pinned to the bottom of the screen in thumb reach (with the cart's peek bar on top), and a spacer of
 * the same height keeps the last message clear of it. On desktop it sits under the chat.
 */
export function Composer({ busy, onSend, chips, mode, inputRef, peek, autoFocus }: Props) {
  const [text, setText] = useState("");
  const voice = useVoice(setText);
  const dock = useRef<HTMLDivElement>(null);

  // Phones: the page keeps its end clear of the pinned dock (globals.css pads the body by --dock-h).
  useEffect(() => {
    const el = dock.current;
    const root = document.documentElement;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => root.style.setProperty("--dock-h", `${el.offsetHeight + 8}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--dock-h");
    };
  }, []);

  const go = (s: string) => {
    const t = s.trim();
    if (!t || busy || (mode === "start" && t.length < 3)) return;
    const spoken = voice.sent(t);
    onSend(t, spoken);
    setText("");
  };

  const placeholder = busy ? COPY.inputBusy : voice.listening ? COPY.listening : mode === "start" ? COPY.inputPlaceholder : COPY.inputPlaceholderCart;
  const desktop = mode === "start" ? "lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none" : "lg:sticky lg:-mx-0 lg:mt-6 lg:border-0 lg:px-0";

  return (
    <>
      <div ref={dock} className={`dock-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-wall/95 px-4 pt-2 backdrop-blur ${desktop} lg:bottom-0 lg:pb-4`}>
        {peek}
        {chips.length > 0 && !busy && (
          <div role="group" aria-label="Suggestions" className="no-scrollbar -mx-4 mb-2 flex snap-x gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
            {chips.map((c) => (
              <button
                key={c.text}
                type="button"
                onClick={() => go(c.text)}
                title={c.text}
                className="inline-flex min-h-11 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-paper px-3.5 text-[15px] text-ink transition-colors hover:border-sign hover:bg-sign-soft lg:whitespace-normal lg:text-left"
              >
                {c.lead && <span className="font-semibold text-sign">{c.lead}</span>}
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        )}
        <form
          className={`${PANEL} flex items-end gap-1.5 p-1.5 focus-within:border-rani ${mode === "start" ? "flex-wrap sm:flex-nowrap" : ""}`}
          onSubmit={(e) => {
            e.preventDefault();
            go(text);
          }}
        >
          <label htmlFor="ask" className="sr-only">
            {mode === "start" ? COPY.inputLabel : COPY.inputLabelCart}
          </label>
          <textarea
            id="ask"
            ref={inputRef}
            rows={1}
            value={text}
            maxLength={300}
            autoFocus={autoFocus}
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                go(text);
              }
            }}
            placeholder={placeholder}
            className={`max-h-32 min-h-11 min-w-0 flex-1 resize-none ${mode === "start" ? "basis-full sm:basis-auto" : ""} bg-transparent px-2.5 py-2.5 text-base leading-6 text-ink placeholder:text-ink-soft focus:outline-none sm:text-lg`}
          />
          {mode === "start" && <span className="flex-1 sm:hidden" />}
          <span className="hidden sm:contents">
            <SpeakToggle />
          </span>
          <MicButton voice={voice} text={text} disabled={busy} />
          {mode === "start" ? (
            <button type="submit" disabled={busy || text.trim().length < 3} className={button("buy", "min-h-11 shrink-0 px-3.5 py-2 sm:px-4")}>
              {busy ? COPY.ctaBusy : COPY.cta}
            </button>
          ) : (
            <button type="submit" disabled={busy || !text.trim()} className={button("primary", "min-h-11 shrink-0")}>
              {COPY.send}
            </button>
          )}
        </form>
        <VoiceStatus voice={voice} />
      </div>
    </>
  );
}
