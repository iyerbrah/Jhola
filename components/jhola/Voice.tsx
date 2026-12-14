"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Speaking a request instead of typing it, with the browser's own speech recognition (the Web Speech API:
 * Chrome, Edge and Safari; Chrome sends the audio to Google to turn it into text). Nothing is sent to Jhola
 * until the shopper presses Send: the words land in the text box first, to check and fix.
 * Indian English (en-IN) understands Hinglish ("do kilo pyaaz") in Latin letters; Hindi (hi-IN) writes Devanagari.
 */

type Lang = "en-IN" | "hi-IN";
const LANG_KEY = "jhola.voice.lang";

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
  "not-allowed": "The microphone is blocked. Allow it for this site in your browser, then try again.",
  "service-not-allowed": "Speech isn't available in this browser. Type instead.",
  "no-speech": "I didn't hear anything. Try again, a little closer to the mic.",
  "audio-capture": "No microphone found.",
  network: "Speech needs an internet connection. Type instead, or try again.",
  "language-not-supported": "This browser can't listen in that language.",
};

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
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  useEffect(() => {
    setSupported(recognitionCtor() != null);
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "en-IN" || saved === "hi-IN") setLangState(saved);
    else if (navigator.language?.toLowerCase().startsWith("hi")) setLangState("hi-IN");
    return () => rec.current?.abort();
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem(LANG_KEY, l);
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);

  const start = useCallback(
    (base: string) => {
      const Ctor = recognitionCtor();
      if (!Ctor || rec.current) return;
      const r = new Ctor();
      r.lang = lang;
      r.interimResults = true;
      r.continuous = false;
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
        onTextRef.current(`${prefix}${heard}`.slice(0, 300));
      };
      r.onerror = (e) => {
        if (e.error !== "aborted") setError(ERRORS[e.error] ?? "Listening stopped. Try again, or type instead.");
      };
      r.onend = () => {
        rec.current = null;
        setListening(false);
      };
      setError(null);
      rec.current = r;
      try {
        r.start();
        setListening(true);
      } catch {
        rec.current = null;
        setError("Listening couldn't start. Try again.");
      }
    },
    [lang],
  );

  return { supported, listening, error, lang, setLang, start, stop };
}

/** The mic button and its language switch. Renders nothing where the browser can't listen. */
export function MicButton({ voice, text, disabled }: { voice: ReturnType<typeof useVoice>; text: string; disabled?: boolean }) {
  if (!voice.supported) return null;
  const { listening, lang } = voice;
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={() => voice.setLang(lang === "en-IN" ? "hi-IN" : "en-IN")}
        disabled={disabled || listening}
        className="num rounded-full px-1.5 py-1 text-xs font-semibold text-ink-soft hover:text-sign disabled:opacity-45"
        aria-label={`Listening language: ${lang === "en-IN" ? "English" : "Hindi"}. Switch to ${lang === "en-IN" ? "Hindi" : "English"}`}
        title="Language to listen in"
      >
        {lang === "en-IN" ? "EN" : "हिं"}
      </button>
      <button
        type="button"
        onClick={() => (listening ? voice.stop() : voice.start(text))}
        disabled={disabled}
        aria-pressed={listening}
        aria-label={listening ? "Stop listening" : "Speak your request"}
        title={listening ? "Stop listening" : "Speak instead of typing (your browser turns speech into text)"}
        className={`relative grid h-10 w-10 place-items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
          listening ? "border-chilli bg-chilli text-paper" : "border-line bg-paper text-ink hover:border-sign hover:text-sign"
        }`}
      >
        {listening && <span className="absolute inset-0 animate-ping rounded-full bg-chilli/40 motion-reduce:hidden" aria-hidden />}
        <svg viewBox="0 0 24 24" className="relative h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      </button>
    </div>
  );
}

/** What went wrong while listening, or that it's listening, read out by screen readers. */
export function VoiceStatus({ voice }: { voice: ReturnType<typeof useVoice> }) {
  if (!voice.supported) return null;
  return (
    <p role="status" aria-live="polite" className={`mt-1.5 min-h-5 text-sm ${voice.error ? "text-chilli" : "text-ink-soft"}`}>
      {voice.error ?? (voice.listening ? (voice.lang === "hi-IN" ? "Listening in Hindi… speak now" : "Listening… speak now") : "")}
    </p>
  );
}
