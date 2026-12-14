/**
 * The language a shopper writes in, so the replies code writes can answer in the same one:
 * English, Hinglish (Hindi in Latin letters: "doodh aur ande chahiye") or Hindi (Devanagari).
 */
export type Lang = "en" | "hinglish" | "hi";

/** Hindi words a shopper types in Latin letters that English doesn't use. */
const HINGLISH =
  /^(chahiye|chaiye|chahie|aur|mein|hai|hain|karo|kardo|kar|kijiye|dena|dedo|de|do|lena|wala|wali|wale|thoda|thodi|zyada|jyada|kam|sasta|saste|sasti|bhi|nahi|nahin|mat|bina|liye|lie|sab|kuch|kuchh|ek|teen|char|paanch|panch|doodh|dudh|dahi|ande|anda|pyaaz|pyaz|sabzi|sabji|aata|chawal|ghar|khana|ke|ki|ka|ko|se|bhai|yaar|accha|acha|theek|haan|nahi|kitna|kitne|wala|walo|hata|hatao|daal|dalo|daalo|rakho|bana|banao|liye|vala|vali)$/i;

export function detectLang(text: string): Lang {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return "en";
  const devanagari = letters.filter((c) => /[ऀ-ॿ]/.test(c)).length;
  if (devanagari / letters.length >= 0.3) return "hi";
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const hits = words.filter((w) => HINGLISH.test(w)).length;
  // "do" and "de" are English too: one Hindi-only word, or two of any, make it Hinglish.
  const strong = words.some((w) => HINGLISH.test(w) && !/^(do|de|kar|char|mat|ek|ka|ko|se|ke|ki|bhai|sab|kam|daal|bana)$/.test(w));
  return strong || hits >= 2 ? "hinglish" : "en";
}

/** Picks the text for the shopper's language. */
export const inLang = (lang: Lang, t: Record<Lang, string>): string => t[lang];
