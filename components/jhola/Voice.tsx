"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { COPY } from "@/lib/copy";
import { canSpeak, cancelSpeech, nextListenLang, speak, type ListenLang } from "@/lib/speech";

/**
 * Speaking a request instead of typing it, with the browser's own speech recognition (the Web Speech API:
 * Chrome, Edge and Safari; Chrome sends the audio to Google to turn it into text). Nothing is sent to Jhola
 * until the shopper presses Send: the words land in the text box first, to check and fix.
 *
 * The language is picked, not asked: Indian English (en-IN) by default, which writes English and Hinglish
 * ("do kilo pyaaz") in Latin letters; once the shopper speaks or types Hindi in Devanagari, the next listen is
 * in Hindi (hi-IN), until they write Latin again. Remembered for the browser tab (sessionStorage).
 *
 * Phones: hold the mic to talk, let go to stop. Desktop: tap to start, tap again to stop.
 */

type Lang = ListenLang;
const LANG_KEY = "jhola.voice.lang";
const SPEAK_KEY = "jhola.speak";

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORS: Record<string, string> = {
  "not-allowed": "The mic is blocked. Allow it for this site in your browser, then try again.",
  "service-not-allowed": "This browser can't listen. Type it instead.",
  "no-speech": "Didn't catch that. Try again, a little closer to the mic.",
  "audio-capture": "No mic found. Type it instead.",
  network: "Listening needs the internet. Type it, or try again.",
  "language-not-supported": "This browser can't listen in that language.",
};

function savedLang(): Lang {
  try {
    const saved = sessionStorage.getItem(LANG_KEY);
    if (saved === "en-IN" || saved === "hi-IN") return saved;
  } catch {}
  return "en-IN";
}

function saveLang(l: Lang) {
  try {
    sessionStorage.setItem(LANG_KEY, l);
  } catch {}
}

/**
 * Listening state for one text box. `onText` gets the words so far (base text + what's been heard),
 * so the box fills in as the shopper speaks.
 */
export function useVoice(onText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLangState] = useState<Lang>("en-IN");
  const rec = useRef<Recognition | null>(null);
  /** Speech went into the text box since the last send. */
  const spoken = useRef(false);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  useEffect(() => {
    setSupported(recognitionCtor() != null);
    setLangState(savedLang());
    return () => rec.current?.abort();
  }, []);

  /** Sets the next listening language by hand. Kept for older callers; the language is picked automatically. */
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    saveLang(l);
  }, []);

  /** Learns the language from what the shopper said or typed, for the next listen. */
  const learn = useCallback(
    (text: string) => {
      const next = nextListenLang(text);
      if (next) setLang(next);
    },
    [setLang],
  );

  const stop = useCallback(() => rec.current?.stop(), []);

  /**
   * Call when the text box is sent. Remembers its language for the next listen, and says whether any of it
   * was spoken (so the reply can be read out).
   */
  const sent = useCallback(
    (text: string): boolean => {
      rec.current?.stop();
      learn(text);
      const was = spoken.current;
      spoken.current = false;
      return was;
    },
    [learn],
  );

  const start = useCallback(
    (base: string, opts?: { hold?: boolean }) => {
      const Ctor = recognitionCtor();
      if (!Ctor || rec.current) return;
      cancelSpeech();
      // Hindi already in the box means the shopper is writing Hindi.
      const l = nextListenLang(base) === "hi-IN" ? "hi-IN" : lang;
      const r = new Ctor();
      r.lang = l;
      r.interimResults = true;
      // Held: keep listening through pauses until the finger lifts.
      r.continuous = !!opts?.hold;
      r.maxAlternatives = 1;
      const prefix = base.trim() ? `${base.trim()} ` : "";
      let heard = "";
      r.onresult = (e) => {
        let final = "";
        let interim = "";
        for (let i = 0; i < e.results.length; i++) {
          const t = e.results[i][0]?.transcript ?? "";
          if (e.results[i].isFinal) final += t;
          else interim += t;
        }
        heard = `${final}${interim}`.replace(/\s+/g, " ").trim();
        if (heard) spoken.current = true;
        onTextRef.current(`${prefix}${heard}`.slice(0, 300));
      };
      r.onerror = (e) => {
        if (e.error !== "aborted") setError(ERRORS[e.error] ?? "Listening stopped. Try again, or type it.");
      };
      r.onend = () => {
        rec.current = null;
        setListening(false);
        if (heard) learn(heard);
      };
      setError(null);
      rec.current = r;
      try {
        r.start();
        setListening(true);
      } catch {
        rec.current = null;
        setError("Couldn't start listening. Try again.");
      }
    },
    [lang, learn],
  );

  return { supported, listening, error, lang, setLang, start, stop, sent };
}

/** The mic. Hold to talk on a touch screen, tap to start and stop with a mouse. Renders nothing where the browser can't listen. */
export function MicButton({ voice, text, disabled, className }: { voice: ReturnType<typeof useVoice>; text: string; disabled?: boolean; className?: string }) {
  /** The press in progress is a touch hold, so the click that follows it is ignored. */
  const held = useRef(false);
  if (!voice.supported) return null;
  const { listening } = voice;

  const down = (e: ReactPointerEvent<HTMLButtonElement>) => {
    held.current = false;
    if (disabled || e.pointerType === "mouse") return;
    held.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (!listening) voice.start(text, { hold: true });
  };
  const up = () => {
    if (!held.current) return;
    voice.stop();
  };
  const click = () => {
    if (held.current) {
      held.current = false;
      return;
    }
    if (listening) voice.stop();
    else voice.start(text);
  };

  return (
    <button
      type="button"
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={click}
      onContextMenu={(e) => e.preventDefault()}
      disabled={disabled}
      aria-pressed={listening}
      aria-label={listening ? "Stop listening" : "Speak your request"}
      title={listening ? "Stop listening" : "Speak instead of typing: tap on a computer, hold on a phone"}
      style={{ touchAction: "none", WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }}
      className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        listening ? "border-chilli bg-chilli text-paper" : "border-line bg-paper text-ink hover:border-sign hover:text-sign"
      } ${className ?? ""}`}
    >
      {listening && <span className="absolute inset-0 animate-ping rounded-full bg-chilli/40 motion-reduce:hidden" aria-hidden />}
      <svg viewBox="0 0 24 24" className="relative h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      </svg>
    </button>
  );
}

/** What went wrong while listening, or that it's listening, read out by screen readers. */
export function VoiceStatus({ voice }: { voice: ReturnType<typeof useVoice> }) {
  if (!voice.supported) return null;
  return (
    <p role="status" aria-live="polite" className={`mt-1.5 min-h-5 text-sm ${voice.error ? "text-chilli" : "text-ink-soft"}`}>
      {voice.error ?? (voice.listening ? (voice.lang === "hi-IN" ? COPY.listeningHi : COPY.listening) : "")}
    </p>
  );
}

// ---------- Speech out ----------

/** "auto": read replies to spoken requests. "on": read every reply. "off": never. */
export type SpeakPref = "auto" | "on" | "off";
const PREF_EVENT = "jhola:speak-pref";

function readPref(): SpeakPref {
  try {
    const v = localStorage.getItem(SPEAK_KEY);
    if (v === "on" || v === "off") return v;
  } catch {}
  return "auto";
}

/** The speaker preference, shared by every component on the page and remembered in localStorage. */
export function useSpeakPref(): [SpeakPref, (p: SpeakPref) => void] {
  const [pref, setPrefState] = useState<SpeakPref>("auto");
  useEffect(() => {
    setPrefState(readPref());
    const sync = () => setPrefState(readPref());
    window.addEventListener(PREF_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PREF_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const setPref = useCallback((p: SpeakPref) => {
    try {
      if (p === "auto") localStorage.removeItem(SPEAK_KEY);
      else localStorage.setItem(SPEAK_KEY, p);
    } catch {}
    if (p === "off") cancelSpeech();
    setPrefState(p);
    window.dispatchEvent(new Event(PREF_EVENT));
  }, []);
  return [pref, setPref];
}

/**
 * Reads the agent's newest reply aloud. `enabled`: this reply answers a spoken request (see useVoice's
 * `sent`). With the speaker toggle on, every reply is read; off, none. A reply already on screen when the
 * page loads is never read. New speech cuts off the old; listening cuts off both.
 */
export function useSpokenReplies(lastReply: { id: string; text: string } | null, enabled: boolean) {
  const [pref] = useSpeakPref();
  const seen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (seen.current === undefined) {
      // First render: whatever is already there was said before.
      seen.current = lastReply?.id ?? null;
      return;
    }
    if (!lastReply || lastReply.id === seen.current) return;
    seen.current = lastReply.id;
    if (pref === "on" || (pref === "auto" && enabled)) speak(lastReply.text);
  }, [lastReply, enabled, pref]);
  useEffect(() => () => cancelSpeech(), []);
}

/**
 * The small speaker switch: Auto (read replies when you spoke) → On (read every reply) → Off.
 * Renders nothing where the browser can't speak.
 */
export function SpeakToggle({ className }: { className?: string }) {
  const [pref, setPref] = useSpeakPref();
  const [able, setAble] = useState(false);
  useEffect(() => setAble(canSpeak()), []);
  if (!able) return null;
  const next: SpeakPref = pref === "auto" ? "on" : pref === "on" ? "off" : "auto";
  const label = COPY.speak[pref];
  return (
    <button
      type="button"
      onClick={() => setPref(next)}
      aria-label={`${COPY.speak.label}: ${label}. Tap for ${COPY.speak[next]}`}
      title={COPY.speak.title[pref]}
      className={`inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-full px-2 text-sm font-semibold transition-colors ${
        pref === "on" ? "bg-sign-soft text-sign" : pref === "off" ? "text-ink-soft" : "text-ink hover:text-sign"
      } ${className ?? ""}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9v6h4l5 4V5L8 9H4z" />
        {pref === "off" ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7" />}
        {pref === "on" && <path d="M19.5 5.5a9 9 0 0 1 0 13" />}
      </svg>
      <span className="text-xs" aria-hidden>
        {label}
      </span>
    </button>
  );
}
