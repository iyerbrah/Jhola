/**
 * The chat replies code writes (no model call), in the shopkeeper voice of docs/DESIGN.md: short, sure,
 * numbers over adjectives, and in the shopper's own language (English, Hinglish or Hindi). Every reply keeps
 * the facts: what changed, the total now and what it was.
 */
import { isEmptyDiff, type CartDiff } from "../cart/diff";
import { payableOf, type Cart, type Delivery, type StoreOffer } from "../cart/types";
import type { Lang } from "../lang";

/** ₹1,940: the one rupee format (en-IN grouping, no decimals, no space). */
export const inr = (n: number): string => `₹${Math.round(n).toLocaleString("en-IN")}`;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const AND: Record<Lang, string> = { en: "and", hinglish: "aur", hi: "और" };
/** "A, B and C" */
const list = (xs: string[], lang: Lang) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${AND[lang]} ${xs.at(-1)}`);
/** Ends a sentence: a full stop, or the danda in Hindi. */
const stop = (lang: Lang) => (lang === "hi" ? "।" : ".");

/** What changed, shortest first: "Mozzarella out, Garlic in, 2 × Penne (was 1)". */
export function shortDiff(d: CartDiff, lang: Lang = "en"): string {
  const t = {
    en: {
      add: (n: string) => `${n} in`,
      remove: (n: string) => `${n} out`,
      swap: (a: string, b: string) => `${b} instead of ${a}`,
      packs: (n: string, a: number, b: number) => `${b} × ${n} (was ${a})`,
      more: (k: number) => `+${k} more`,
    },
    hinglish: {
      add: (n: string) => `${n} daal diya`,
      remove: (n: string) => `${n} hata diya`,
      swap: (a: string, b: string) => `${a} ki jagah ${b}`,
      packs: (n: string, a: number, b: number) => `${n} ab ${b} (pehle ${a})`,
      more: (k: number) => `aur ${k} badlaav`,
    },
    hi: {
      add: (n: string) => `${n} जोड़ा`,
      remove: (n: string) => `${n} हटाया`,
      swap: (a: string, b: string) => `${a} की जगह ${b}`,
      packs: (n: string, a: number, b: number) => `${n} अब ${b} (पहले ${a})`,
      more: (k: number) => `और ${k} बदलाव`,
    },
  }[lang];
  const parts = [
    ...d.removed.map((r) => t.remove(r.name)),
    ...d.added.map((r) => t.add(r.name)),
    ...d.swapped.map((s) => t.swap(s.from.name, s.to.name)),
    ...d.packs.map((p) => t.packs(p.name, p.from, p.to)),
  ];
  return parts.length > 3 ? `${parts.slice(0, 3).join(", ")}, ${t.more(parts.length - 3)}` : parts.join(", ");
}

/** The headline things in a fresh cart, by what the shopper asked for: "Coke, Thums Up and dips". */
function highlights(cart: Cart): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const role of ["main", "core"] as const)
    for (const l of cart.lines)
      if (l.counted && l.role === role && !seen.has(l.label.toLowerCase()) && out.length < 3) {
        seen.add(l.label.toLowerCase());
        out.push(l.label);
      }
  return out;
}

const offerOf = (d: Delivery, id: string | null): { name: string; eta: number; total: number } | null => {
  if (!id) return null;
  if (id === "split") {
    if (!d.split) return null;
    const names = d.split.stores.map((s) => d.offers.find((o) => o.store_id === s)?.name ?? s);
    return { name: names.join(" + "), eta: d.split.eta_min, total: d.split.total_inr };
  }
  const o: StoreOffer | undefined = d.offers.find((x) => x.store_id === id);
  return o ? { name: o.name, eta: o.eta_min, total: o.total_inr } : null;
};

/**
 * The store line under a reply. English uses the planner's own decision line; Hinglish and Hindi get a short
 * one built from the same offers: "Gali No. 4 se 12 min mein, ₹1,940. Ya Chowk Mart se ₹160 bachao, 35 min."
 */
export function deliveryLine(d: Delivery | undefined, lang: Lang = "en"): string {
  if (!d) return "";
  if (lang === "en") return d.decision.trim();
  const pick = offerOf(d, d.chosen);
  if (!pick) return "";
  const alt = offerOf(d, d.alternative);
  if (lang === "hinglish") {
    const head = `${pick.name} se ${pick.eta} min mein, ${inr(pick.total)}.`;
    if (!alt) return head;
    if (alt.total < pick.total) return `${head} Ya ${alt.name} se ${inr(pick.total - alt.total)} bachao, ${alt.eta} min.`;
    if (alt.eta < pick.eta) return `${head} Jaldi chahiye? ${alt.name} ${alt.eta} min mein, ${inr(alt.total - pick.total)} zyada.`;
    return head;
  }
  const head = `${pick.name} से ${pick.eta} मिनट में, ${inr(pick.total)}।`;
  if (!alt) return head;
  if (alt.total < pick.total) return `${head} या ${alt.name} से ${inr(pick.total - alt.total)} बचाइए, ${alt.eta} मिनट।`;
  if (alt.eta < pick.eta) return `${head} जल्दी चाहिए? ${alt.name} ${alt.eta} मिनट में, ${inr(alt.total - pick.total)} ज़्यादा।`;
  return head;
}

const withDelivery = (reply: string, after: Cart, lang: Lang) => {
  const line = deliveryLine(after.delivery, lang);
  return line ? `${reply} ${line}` : reply;
};

/** The reply when code ends the turn: what's now true, from the cart itself. */
export function codeReply(first: boolean, before: Cart, after: Cart, d: CartDiff, lang: Lang = "en"): string {
  const n = after.lines.filter((l) => l.counted).length;
  // One source for every amount: what the shopper pays at the chosen store (the cart header shows the same).
  const T = inr(payableOf(after));
  const A = inr(payableOf(before));
  const end = stop(lang);
  if (first || !before.lines.length) {
    const top = highlights(after);
    // With a delivery plan, the store's total (in the line that follows) is the one number: the cart header shows it too.
    const priced = !after.delivery;
    const head = {
      en: `Packed! ${n} ${n === 1 ? "thing" : "things"}${priced ? ` for ${T}` : ""}.`,
      hinglish: `Jhola ready hai! ${n} ${n === 1 ? "cheez" : "cheezein"}${priced ? `, ${T}` : ""}.`,
      hi: `झोला तैयार है! ${n} ${n === 1 ? "चीज़" : "चीज़ें"}${priced ? `, ${T}` : ""}।`,
    }[lang];
    const tail = !top.length ? "" : { en: ` ${list(top, lang)} ${top.length === 1 ? "is" : "are"} in.`, hinglish: ` ${list(top, lang)} sab hai.`, hi: ` ${list(top, lang)} सब है।` }[lang];
    return withDelivery(`${head}${tail}`, after, lang);
  }
  if (isEmptyDiff(d))
    return withDelivery(
      { en: `Noted. The cart already fits: ${T}.`, hinglish: `Theek hai, yaad rakha. Cart pehle se sahi hai: ${T}.`, hi: `ठीक है, याद रखा। कार्ट पहले से सही है: ${T}।` }[lang],
      after,
      lang,
    );
  const what = cap(shortDiff(d, lang));
  const now =
    payableOf(after) === payableOf(before)
      ? { en: `Still ${T}.`, hinglish: `Total wahi, ${T}.`, hi: `कुल अब भी ${T}।` }[lang]
      : { en: `Now ${T} (was ${A}).`, hinglish: `Ab ${T} (pehle ${A}).`, hi: `अब ${T} (पहले ${A})।` }[lang];
  return withDelivery(`${what}${end} ${now}`, after, lang);
}

export type BudgetReplyKind = "over" | "fits" | "kept" | "cheaper" | "floor";

/**
 * The reply to a message that only changes the budget (lib/chat/loop.ts applyBudgetEdit).
 * over: the budget is below the lowest the cart can cost, so it's as cheap as it gets. fits: the budget is set
 * and the cart already fits. kept: re-picked to fit. cheaper: cheaper picks. floor: it was already the cheapest.
 * b: the budget, A: total before, total: total now, F: the lowest the cart can cost.
 */
export function budgetReply(kind: BudgetReplyKind, v: { b: number | null; A: number; total: number; F: number }, lang: Lang = "en"): string {
  const B = inr(v.b ?? v.total);
  const A = inr(v.A);
  const T = inr(v.total);
  const F = inr(v.F);
  const r: Record<BudgetReplyKind, Record<Lang, string>> = {
    over: {
      en: `${B} is tight for this one: the lowest is ${F} without dropping what you need. Made it as cheap as I can: now ${T} (was ${A}).`,
      hinglish: `${B} mein thoda tight hai: zaroori cheezein rakh ke sabse kam ${F} banta hai. Jitna sasta ho sakta tha kar diya: ab ${T} (pehle ${A}).`,
      hi: `${B} में थोड़ा मुश्किल है: ज़रूरी चीज़ें रखकर सबसे कम ${F} बनता है। जितना सस्ता हो सकता था कर दिया: अब ${T} (पहले ${A})।`,
    },
    fits: {
      en: `Budget ${B}, noted. The cart already fits: ${T}.`,
      hinglish: `Ho gaya, budget ${B}. Cart pehle se andar hai: ${T}.`,
      hi: `हो गया, बजट ${B}। कार्ट पहले से उसके अंदर है: ${T}।`,
    },
    kept: {
      en: `Done, inside ${B}: now ${T} (was ${A}).`,
      hinglish: `Ho gaya, ${B} ke andar: ab ${T} (pehle ${A}).`,
      hi: `हो गया, ${B} के अंदर: अब ${T} (पहले ${A})।`,
    },
    cheaper: {
      en: `Cheaper picks in: now ${T} (was ${A}).`,
      hinglish: `Ho gaya, saste options daal diye: ab ${T} (pehle ${A}).`,
      hi: `हो गया, सस्ते विकल्प ले लिए: अब ${T} (पहले ${A})।`,
    },
    floor: {
      en: `That's about as cheap as this cart gets: ${T} (lowest ${F}). Drop something to go lower.`,
      hinglish: `Ye cart lagbhag sabse sasta hai: ${T} (sabse kam ${F}). Aur kam chahiye to kuch hata dete hain.`,
      hi: `ये कार्ट लगभग सबसे सस्ता है: ${T} (सबसे कम ${F})। और कम चाहिए तो कुछ हटा देते हैं।`,
    },
  };
  return r[kind][lang];
}
