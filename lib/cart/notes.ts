/**
 * The end note under each reply: what Jhola couldn't find, what it swapped, what it guessed.
 * Written by code from the cart itself, so it is always complete and always true.
 */
import { DIET_LABELS, type Diet } from "../requirements";
import { amountLabel, type Cart, type Session } from "./types";

/** One rupee format everywhere: ₹1,940. */
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

const money = (n: number) => inr(Math.abs(n));

export function endNote(session: Session, cart: Cart): string[] {
  const { brief, needs } = session;
  const notes: string[] = [];

  for (const l of cart.lines) {
    const s = l.substitution;
    if (!s) continue;
    const size = s.wanted.pack_label === l.product.pack_label ? "same size" : l.product.pack_label;
    const price = s.delta_inr === 0 ? "same price" : `${money(s.delta_inr)} ${s.delta_inr > 0 ? "more" : "less"}`;
    notes.push(`${s.wanted.brand} ${s.wanted.name} is out of stock, so I picked ${l.product.brand} ${l.product.name} (${size}, ${price}).`);
  }
  for (const u of cart.unmet) notes.push(`Couldn't add ${u.label.toLowerCase()}: ${u.detail}.`);
  // Things the shopper should know about a line: it's sold another way, a preference had no match in stock,
  // fewer different products than asked. Counted lines only, each said once.
  const said = new Set<string>();
  for (const l of cart.lines.filter((x) => x.counted)) {
    for (const w of l.warnings) {
      if (said.has(w) || !/^(Sold |No "|Only \d)/.test(w)) continue;
      said.add(w);
      notes.push(`${l.label}: ${w.charAt(0).toLowerCase()}${w.slice(1)}.`);
    }
  }
  const have = cart.skipped.filter((s) => s.reason === "have");
  const ruled = cart.skipped.filter((s) => s.reason === "rule");
  for (const s of have) notes.push(`Skipped ${s.label.toLowerCase()}, since you have it.`);
  if (ruled.length) notes.push(`Left out ${list(ruled.map((s) => `${s.label.toLowerCase()} (${s.rule})`))}.`);
  // Grouped by diet: "Left out ginger and garlic: nothing of the kind is Jain."
  for (const diet of new Set(cart.skipped.filter((s) => s.reason === "diet").map((s) => s.rule))) {
    const left = cart.skipped.filter((s) => s.reason === "diet" && s.rule === diet).map((s) => s.label.toLowerCase());
    notes.push(`Left out ${list(left)}: nothing of the kind here is ${DIET_LABELS[diet as Diet] ?? diet}.`);
  }
  if (cart.dropped.length && brief.budget_inr != null) {
    notes.push(`Left out ${list(cart.dropped.map((d) => d.label.toLowerCase()))} to stay within ${inr(brief.budget_inr)}.`);
  }
  if (brief.budget_inr != null && cart.total > brief.budget_inr) {
    notes.push(`I can't get this under ${inr(brief.budget_inr)} without removing something the dish needs: the lowest is ${inr(cart.floor_inr)}.`);
  }

  const guessed = needs.filter((n) => n.confidence === "guess" && n.ticked && cart.lines.some((l) => l.need_id === n.id && l.needed));
  if (guessed.length) {
    const parts = guessed.slice(0, 3).map((n) => {
      const line = cart.lines.find((l) => l.need_id === n.id)!;
      return `${amountLabel(line.needed!.amount, line.needed!.unit)} ${n.label.toLowerCase()}`;
    });
    const who = brief.people ? ` for ${brief.people}` : "";
    notes.push(`Guessed ${list(parts)}${who}; change ${guessed.length === 1 ? "it" : "them"} if needed.`);
  }
  return notes;
}

function list(xs: string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
}

/** Things this store never sells, by the words shoppers use for them: alcohol and tobacco. */
const NOT_SOLD = /\b(red wine|white wine|wines?|beers?|whiske?y|vodka|rum|gin|brandy|tequila|champagne|liquor|alcohol|daa?ru|sharaa?b|cigarettes?|cigars?|beedis?|bidis?|tobacco|gutkha?|vapes?)\b/gi;

/** What the shopper asked for that the store doesn't sell ("pizza night with a bottle of red wine" -> ["red wine"]). */
export function notSoldIn(message: string): string[] {
  return [...new Set([...message.matchAll(NOT_SOLD)].map((m) => m[1].toLowerCase()))];
}

/**
 * The note for things the store doesn't sell: from the shopper's words (notSoldIn) and from the agent
 * (update_cart's not_sold). Anything a counted line does carry ("ginger beer") isn't said.
 */
export function notSoldNote(items: string[], cart: Cart): string[] {
  const names = cart.lines.filter((l) => l.counted).map((l) => `${l.product.brand} ${l.product.name}`.toLowerCase());
  const left = [...new Set(items.map((x) => x.trim().toLowerCase()).filter(Boolean))].filter((x) => !names.some((n) => n.includes(x)));
  return left.length ? [`This store doesn't sell ${list(left)}, so ${left.length === 1 ? "it isn't" : "they aren't"} in the jhola.`] : [];
}
