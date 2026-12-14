/**
 * Speech in and out, the parts that don't need a browser: which language to listen in next, how to turn
 * a reply into words a speech voice can say, and which installed voice says them. The hooks that use these
 * live in components/jhola/Voice.tsx.
 */
import { detectLang, type Lang } from "./lang";

export type ListenLang = "en-IN" | "hi-IN";

const DEVANAGARI = /[ऀ-ॿ]/;

/**
 * The language to listen in after the shopper said or typed `text`. Indian English (en-IN) writes English
 * and Hinglish in Latin letters, so it is the default; Hindi in Devanagari switches to hi-IN, and Latin text
 * switches back. null when the text says nothing either way (empty, only numbers).
 */
export function nextListenLang(text: string): ListenLang | null {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return null;
  return detectLang(text) === "hi" || letters.filter((c) => DEVANAGARI.test(c)).length / letters.length >= 0.5 ? "hi-IN" : "en-IN";
}

// ---------- Speech out ----------

/** About two sentences: a spoken reply longer than this is a lecture. */
export const SPEAK_MAX = 240;

const RUPEE_WORD: Record<Lang, string> = { en: "rupees", hinglish: "rupaye", hi: "रुपये" };
const ARROW_WORD: Record<Lang, string> = { en: "to", hinglish: "se", hi: "से" };

/**
 * A reply as words to say: "₹1,940" becomes "1940 rupees" ("1940 rupaye" in Hinglish), emoji, markdown and
 * arrows go, and it stops at a sentence end near SPEAK_MAX characters.
 */
export function speakableText(text: string, lang: Lang = detectLang(text)): string {
  let t = text
    // Markdown: links keep their words, emphasis and code marks go, headings and bullets go.
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]+/g, "")
    .replace(/^\s*(#{1,6}|[-•]|\d+\.)\s+/gm, "")
    // Emoji and the joiners and variation selectors that build them.
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}]/gu, "")
    // ₹1,940 or Rs. 1,940 -> 1940 rupees
    .replace(/(?:₹|\bRs\.?)\s?(\d[\d,]*(?:\.\d+)?)/g, (_, n: string) => `${n.replace(/,/g, "")} ${RUPEE_WORD[lang]}`)
    .replace(/\s*(?:→|->)\s*/g, ` ${ARROW_WORD[lang]} `)
    .replace(/(\d)\s*×\s*/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length <= SPEAK_MAX) return t;
  t = t.slice(0, SPEAK_MAX + 1);
  const end = Math.max(t.lastIndexOf(". "), t.lastIndexOf("! "), t.lastIndexOf("? "), t.lastIndexOf("। "));
  if (end >= 60) return t.slice(0, end + 1);
  const space = t.lastIndexOf(" ");
  return `${t.slice(0, space > 0 ? space : SPEAK_MAX).replace(/[,:;]$/, "")}…`;
}

/** What speechSynthesis.getVoices() gives, as much of it as the pick needs. */
export type VoiceLike = { lang: string; name: string; localService?: boolean; default?: boolean };

const tag = (v: VoiceLike) => v.lang.replace("_", "-").toLowerCase();

function best<V extends VoiceLike>(voices: V[], want: (t: string) => boolean): V | null {
  const fit = voices.filter((v) => want(tag(v)));
  // Network voices (Google's) sound better than the robotic local ones where both exist.
  return fit.find((v) => /google/i.test(v.name)) ?? fit.find((v) => !v.localService) ?? fit[0] ?? null;
}

/**
 * The voice for a reply: Hindi -> a hi-IN voice; Hinglish -> a hi-IN voice reading the Latin letters (it says
 * "ho gaya" right), else en-IN; English -> en-IN, else any English voice. `lang` is set on the utterance even
 * when no voice fits, so the browser picks its own.
 */
export function pickVoice<V extends VoiceLike>(voices: V[], lang: Lang): { voice: V | null; lang: ListenLang } {
  const hindi = best(voices, (t) => t === "hi-in") ?? best(voices, (t) => t.startsWith("hi"));
  if (lang === "hi") return { voice: hindi, lang: "hi-IN" };
  if (lang === "hinglish" && hindi) return { voice: hindi, lang: "hi-IN" };
  const english = best(voices, (t) => t === "en-in") ?? best(voices, (t) => t === "en-gb") ?? best(voices, (t) => t.startsWith("en"));
  return { voice: english, lang: "en-IN" };
}

// ---------- Browser glue (no-ops on the server and where speech isn't available) ----------

const synth = (): SpeechSynthesis | null => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

export const canSpeak = (): boolean => synth() != null;

/** Stops anything Jhola is saying. */
export function cancelSpeech(): void {
  synth()?.cancel();
}

/** Says a reply in the voice its language calls for. */
export function speak(text: string): void {
  const s = synth();
  if (!s) return;
  const lang = detectLang(text);
  const words = speakableText(text, lang);
  if (!words) return;
  s.cancel();
  const pick = pickVoice(s.getVoices(), lang);
  const u = new SpeechSynthesisUtterance(words);
  u.lang = pick.lang;
  if (pick.voice) u.voice = pick.voice;
  u.rate = 1.05;
  s.speak(u);
}
