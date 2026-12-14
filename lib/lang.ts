/**
 * The language a shopper writes in, so the replies code writes can answer in the same one:
 * English, Hinglish (Hindi in Latin letters: "doodh aur ande chahiye") or Hindi (Devanagari).
 *
 * Hindi is told by its script: enough Devanagari letters. Hinglish and English share a script, so they are
 * told by weighted words: Hindi words English never uses count most ("chahiye", "aur", "gaya"), words both
 * languages use count a little ("do", "main", "ke"), common two-word Hindi phrases count extra ("kar do",
 * "ke liye", "ho gaya"), and English function words ("the", "you", "please") count against.
 */
export type Lang = "en" | "hinglish" | "hi";

/** Share of letters in Devanagari that makes a message Hindi ("मुझे 2 kg atta चाहिए" is Hindi). */
const DEVANAGARI_SHARE = 0.3;

/** Hindi words in Latin letters that English doesn't use. */
const STRONG = new Set(
  (
    "chahiye chaiye chahie chaahiye kijiye kijie karo kardo karna karke kariye dedo dijiye dena lena lelo daalo dalo daaldo dalna hatao hata hatado hatana nikalo nikal " +
    "rakho rakha rakhi rakhe rakhna banao banana bhejo lao laao mangao mangwao chalega chalo nahi nahin nai mat kyun kyu kya kaise kab kitna kitne kitni " +
    "thoda thodi thode zyada jyada jada sasta saste sasti mehenga mehnga mehngi bahut accha acha achha achchha theek thik haan haa yaar gaya gayi gaye hoga hogi hua hui " +
    "raha rahi rahe wala wali wale vala vali abhi jaldi turant aaj kal liye lie mein hai hain aur bhi bina sirf kuch kuchh " +
    "doodh dudh dahi ande anda pyaaz pyaz sabzi sabji chawal khana ghar logon jagah andar bahar upar saath wapas paise rupay rupaye rupye " +
    "mujhe humein hume hum mera meri mere apna apni aap tum unke iske uske woh yeh matlab bas sahi pehle baad naya nayi badhao badha ghatao ghata " +
    "lagao lagega chahte chahti chahta dikhao batao bataiye samjho"
  ).split(" "),
);

/** Hindi words that are also English words or names, or too short to tell: they count a little. */
const WEAK = new Set("do de ka ke ki ko se ho mat kar ek char bhai kam daal bana na to main hi par pe log sab ye wo kilo".split(" "));

/** Two-word Hindi phrases: each one is a strong sign on top of its words. */
const BIGRAMS = new Set(
  [
    "kar do", "kar de", "kar dijiye", "de do", "de dijiye", "ho gaya", "ho gayi", "ho jayega", "ke liye", "ke andar", "se kam", "se zyada", "kam karo", "kam kar",
    "daal do", "daal de", "dal do", "hata do", "hata de", "nikal do", "bhej do", "le lo", "le aao", "rakh do", "mat dalo", "mat daalo", "nahi chahiye", "ki jagah",
    "ka hai", "kitne ka", "kitne ki", "bhi daal", "aur ek", "ek aur", "do kilo", "ek kilo", "aadha kilo", "paav kilo",
  ],
);

/** English function words a Hinglish message seldom carries: they count against Hinglish. */
const ENGLISH = new Set(
  "the and for with please some is are was you your my of it can have has what how want need make add remove just also more less this that these those there their would could should i i'm im we our an a be will any".split(" "),
);

const W_STRONG = 2;
const W_WEAK = 0.75;
const W_BIGRAM = 2;
const W_ENGLISH = 1;
/** Hindi signs needed before a message counts as Hinglish at all. */
const MIN_HINDI = 2;

/** How Hindi and how English a Latin-letter message reads, by its words and word pairs. */
export function hinglishScore(text: string): { hindi: number; english: number } {
  const words = (text.toLowerCase().replace(/[’']/g, "").match(/[a-z]+/g) ?? []).filter((w) => !/^\d/.test(w));
  let hindi = 0;
  let english = 0;
  for (const w of words) {
    if (STRONG.has(w)) hindi += W_STRONG;
    else if (WEAK.has(w)) hindi += W_WEAK;
    else if (ENGLISH.has(w)) english += W_ENGLISH;
  }
  for (let i = 0; i + 1 < words.length; i++) if (BIGRAMS.has(`${words[i]} ${words[i + 1]}`)) hindi += W_BIGRAM;
  return { hindi, english };
}

export function detectLang(text: string): Lang {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return "en";
  const devanagari = letters.filter((c) => /[ऀ-ॿ]/.test(c)).length;
  if (devanagari / letters.length >= DEVANAGARI_SHARE) return "hi";
  const { hindi, english } = hinglishScore(text);
  return hindi >= MIN_HINDI && hindi > english ? "hinglish" : "en";
}

/** Picks the text for the shopper's language. */
export const inLang = (lang: Lang, t: Record<Lang, string>): string => t[lang];

/** When the shopper means: "kal raat" is tomorrow night, "parso" the day after, "aaj raat" tonight. */
export type When = "tonight" | "today" | "tomorrow" | "day_after";

export function whenIn(text: string): When | null {
  const t = ` ${text.toLowerCase()} `;
  if (/\bparso\b|\bparson\b|परसों|day after tomorrow/.test(t)) return "day_after";
  // "kal" is also yesterday, but nobody shops for yesterday.
  if (/\bkal\b|कल|\btomorrow\b|\btmrw\b/.test(t)) return "tomorrow";
  if (/\baaj raat\b|\btonight\b|आज रात/.test(t)) return "tonight";
  if (/\baaj\b|\btoday\b|आज/.test(t)) return "today";
  return null;
}

/** Puts the shopper's day into a summary the model wrote: "Movie night for 10 tonight" after "kal raat" -> "tomorrow night". */
export function fixWhen(summary: string, when: When | null): string {
  if (when === "tomorrow") return summary.replace(/\btonight\b/gi, "tomorrow night").replace(/\btoday\b/gi, "tomorrow");
  if (when === "day_after") return summary.replace(/\btonight\b/gi, "the day after tomorrow").replace(/\b(today|tomorrow)\b/gi, "the day after tomorrow");
  return summary;
}
