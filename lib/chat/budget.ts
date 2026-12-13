/**
 * Budgets the shopper states in words. The model sometimes misses them ("keep it under ₹300" left the budget
 * unset and the cart at ₹322), so code reads them from the message itself:
 * - statedBudget: the cart budget a message names, if it names one clearly;
 * - budgetEdit: a message that is only a budget change ("keep it under ₹300", "cheaper brands please"),
 *   which code can carry out without a model call.
 */
import type { Brief } from "../cart/types";

const CUR = String.raw`(?:₹|rs\.?|inr|rupees?)`;
const AMT = String.raw`(\d{1,3}(?:,\d{3})+|\d{2,7})(?:\s*\/-)?`;
/** Words after a number that make it an amount of something, not money. */
const NOT_MONEY = /^\s*(?:g|gm|gms|grams?|kg|kgs|kilos?|ml|l|litres?|liters?|ltrs?|pcs|pieces?|packs?|packets?|people|persons?|guests?|kids?|days?|weeks?|months?|%|x\b)/i;

const toNumber = (s: string) => Number(s.replace(/,/g, ""));

/** Every money amount in the message with what makes it a cart budget, in order. */
function budgetAmounts(message: string, scoped: boolean): number[] {
  const m = message.replace(/\s+/g, " ");
  const found: number[] = [];
  const take = (re: RegExp, needsScope: boolean) => {
    for (const x of m.matchAll(re)) {
      const n = toNumber(x[1]);
      const after = m.slice((x.index ?? 0) + x[0].length);
      if (!n || NOT_MONEY.test(after)) continue;
      if (needsScope && !scoped) continue;
      found.push(n);
    }
  };
  // "budget ₹500", "budget of 500", "₹500 budget", "500 rs max"
  take(new RegExp(String.raw`\bbudget(?:\s+(?:is|of|=|:))?\s*:?\s*${CUR}?\s*${AMT}`, "gi"), false);
  take(new RegExp(String.raw`${CUR}?\s*${AMT}\s*${CUR}?\s*(?:budget|max(?:imum)?|tops|or less)\b`, "gi"), false);
  // "under ₹300", "within 2000", "less than rs 500": for the whole cart when the message is about the cart
  take(new RegExp(String.raw`\b(?:under|below|within|less than|upto|up to|max(?:imum)?(?: of)?|not more than|no more than|around|about|approx(?:imately)?|for)\s+${CUR}\s*${AMT}`, "gi"), true);
  take(new RegExp(String.raw`\b(?:under|below|within|less than|upto|up to|not more than|no more than)\s+${AMT}`, "gi"), true);
  // Hinglish: "300 se kam", "₹500 ke andar", "1000 tak"
  take(new RegExp(String.raw`${CUR}?\s*${AMT}\s*${CUR}?\s*(?:se kam|ke andar|ke neeche|tak)\b`, "gi"), false);
  // "₹200 of vegetables", "rs 500 worth": money on a new cart
  take(new RegExp(String.raw`${CUR}\s*${AMT}\s*(?:of|worth)\b`, "gi"), true);
  return found;
}

/**
 * The cart budget a message names, or null. `newCart` is true on a chat's first request: there an amount
 * like "under ₹300" is the cart's budget. On an edit it counts only when the message is about the whole cart
 * ("keep it under ₹300", "total under 500"), so "add chips under ₹50" doesn't become the cart's budget.
 * Two different amounts are ambiguous: null.
 */
export function statedBudget(message: string, newCart: boolean): number | null {
  const scoped = newCart || /\b(it|cart|total|bill|everything|all of it|overall|whole|altogether|in all)\b/i.test(message);
  const amounts = [...new Set(budgetAmounts(message, scoped))].filter((n) => n >= 20 && n <= 1_000_000);
  return amounts.length === 1 ? amounts[0] : null;
}

export type BudgetEdit = { kind: "budget"; amount: number } | { kind: "cheaper" };

const POLITE = String.raw`(?:(?:ok(?:ay)?|hmm+|actually|now|also|and|please|pls|plz|can you|could you|just)[,\s]+)*`;
const TAIL = String.raw`(?:[,\s]+(?:please|pls|plz|total|max|instead|now|only|karo|kar do|rakho|thanks?|thank you))*\s*[.!]*`;
const PURE_BUDGET = [
  new RegExp(String.raw`^${POLITE}(?:(?:keep|make|get|bring|put)\s+(?:it|this|the (?:cart|total|bill)|everything)\s+)?(?:under|below|within|less than|upto|up to|max)\s+${CUR}?\s*${AMT}\s*${CUR}?${TAIL}$`, "i"),
  new RegExp(String.raw`^${POLITE}(?:(?:my|the|new)\s+)?budget(?:\s+(?:is|of|=|:))?\s*:?\s*${CUR}?\s*${AMT}\s*${CUR}?${TAIL}$`, "i"),
  new RegExp(String.raw`^${POLITE}${CUR}?\s*${AMT}\s*${CUR}?\s*(?:budget|max|se kam|ke andar|tak)${TAIL}$`, "i"),
];
const PURE_CHEAPER = new RegExp(
  String.raw`^${POLITE}(?:(?:make it|make the cart|go|switch to|use|show me|get|pick|choose|find|something|anything)\s+)?(?:a bit |thoda |slightly |much )?(?:cheaper|less expensive|budget|value|economy|cheap|sasta|saste)(?:\s+(?:brands?|options?|stuff|products?|ones?|one|version|items?|karo|kar do))?${TAIL}$`,
  "i",
);

/** A message that only changes the budget: code carries it out. Anything more goes to the model. */
export function budgetEdit(message: string): BudgetEdit | null {
  const m = message.trim().replace(/\s+/g, " ");
  if (m.length > 80) return null;
  for (const re of PURE_BUDGET) {
    const x = m.match(re);
    if (x) {
      const n = toNumber(x[1]);
      return n >= 20 ? { kind: "budget", amount: n } : null;
    }
  }
  return PURE_CHEAPER.test(m) ? { kind: "cheaper" } : null;
}

/** One step down in quality: what "cheaper" means before any budget is set. */
export const cheaperQuality = (q: Brief["quality"]): Brief["quality"] => (q === "premium" ? "balanced" : "value");
