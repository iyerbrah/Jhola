/**
 * Does the cart hold what the occasion can't do without? A movie night with no ice or cups, or one cold drink
 * for ten people, is a cart the host has to fix at the door. Pure: reads the solved cart and the needs.
 *
 * - essentialsCheck: one Check in shopper voice ("Missing for a movie night: ice, cups").
 * - missingNeeds: ready Needs that fill the gaps, so code can top up the cart without a model call.
 */
import type { Diet } from "../requirements";
import { draftFor, lineAmount, TEMPLATES, type Essential, type NeedDraft, type TemplateLine } from "./occasions";
import type { Cart, Check, Line, Need, Occasion, Role } from "./types";

type Cover = {
  /** How the shopper hears it in the check: "ice", "cups". */
  label: string;
  /** Catalog kinds that can fill it. */
  kinds: string[];
  /** When a kind holds more than this (cups and plates share one kind), the product name must match. */
  name?: RegExp;
  /** Distinct products needed (drinks: two flavours). */
  distinct?: number;
  why: string;
};

const FRUIT = ["banana", "apple", "citrus", "pomegranate", "grapes", "guava", "pear", "papaya", "mango", "chikoo", "kiwi", "litchi", "pineapple", "strawberry", "watermelon", "muskmelon"];

export const COVERS: Record<Essential, Cover> = {
  drinks: { label: "drinks", kinds: ["soft_drink", "juice", "flavoured_milk", "cold_coffee", "coconut_water", "buttermilk_lassi", "squash_syrup"], distinct: 2, why: "two flavours, so everyone finds one" },
  dips: { label: "dips", kinds: ["dips_dressings", "mayonnaise", "spread", "chutney"], name: /dip|hummus|salsa|mayo|chutney/i, why: "chips need a dip" },
  ice: { label: "ice", kinds: ["ice"], why: "cold drinks stay cold" },
  cups: { label: "cups", kinds: ["disposable_cups_plates"], name: /cup|glass|tumbler/i, why: "nobody washes glasses at a party" },
  plates: { label: "plates", kinds: ["disposable_cups_plates"], name: /plate|bowl|thali/i, why: "for snacks and refills" },
  tissues: { label: "tissues", kinds: ["tissues", "kitchen_towel"], why: "for sticky fingers" },
  cake: { label: "cake", kinds: ["cake", "cake_mix"], why: "it's a birthday" },
  candles: { label: "candles", kinds: ["candles_matches"], name: /candle/i, why: "for the cake" },
  agarbatti: { label: "agarbatti", kinds: ["agarbatti"], why: "for the aarti" },
  camphor: { label: "camphor", kinds: ["candles_matches"], name: /camphor|kapoor|diya|tea ?light/i, why: "kapoor or diyas for the aarti" },
  sweets: { label: "sweets", kinds: ["sweets"], why: "for prasad" },
  fruit: { label: "fruit", kinds: FRUIT, why: "for prasad" },
  toothbrush: { label: "toothbrushes", kinds: ["toothbrush"], why: "guests forget theirs" },
  toothpaste: { label: "toothpaste", kinds: ["toothpaste"], why: "for the guests" },
  breakfast: { label: "breakfast", kinds: ["bread", "eggs", "breakfast_mix", "cornflakes", "poha", "oats", "muesli", "pav_buns", "dosa_batter"], why: "something for the morning" },
  tea: { label: "tea", kinds: ["tea", "coffee", "green_tea"], why: "morning chai" },
  milk: { label: "milk", kinds: ["milk", "plant_milk"], why: "for tea and breakfast" },
};

export type MissingEssential = { kind: string; label: string; why: string; essential: Essential };

const lineFills = (c: Cover, l: Line) => c.kinds.includes(l.product.sub_category) && (!c.name || c.name.test(`${l.product.brand} ${l.product.name}`));
const needFills = (c: Cover, n: Need) => c.kinds.includes(n.kind) && (!c.name || c.name.test(`${n.label} ${n.prefer ?? ""}`));

/** The shopper left it out on purpose: they unticked it, already have it, or a rule of theirs rules it out. */
function declined(c: Cover, cart: Cart, needs: Need[]): boolean {
  const skipped = new Set(cart.skipped.map((s) => s.need_id));
  return needs.some((n) => needFills(c, n) && (!n.ticked || skipped.has(n.id)));
}

/** Distinct counted products that fill the essential. */
function filled(c: Cover, cart: Cart): Line[] {
  const seen = new Set<string>();
  return cart.lines.filter((l) => l.counted && lineFills(c, l) && !seen.has(l.product.id) && (seen.add(l.product.id), true));
}

/** The first template line that fills an essential (for the kind a missing item names). */
const lineFor = (occasion: Occasion, e: Essential) => TEMPLATES[occasion].lines.find((l) => l.essential === e);

export function essentialsCheck(occasion: Occasion, cart: Cart, needs: Need[]): { check: Check; missing: MissingEssential[] } {
  const t = TEMPLATES[occasion];
  const covered: string[] = [];
  const missing: MissingEssential[] = [];
  for (const e of t.essentials) {
    const c = COVERS[e];
    const have = filled(c, cart).length;
    const want = c.distinct ?? 1;
    if (have >= want || declined(c, cart, needs)) {
      covered.push(c.label);
      continue;
    }
    const kind = lineFor(occasion, e)?.kind ?? c.kinds[0];
    missing.push({ kind, label: have > 0 ? (e === "drinks" ? "a second drink" : `more ${c.label}`) : c.label, why: c.why, essential: e });
  }
  const check: Check = missing.length
    ? { id: "occasion", status: "warn", label: `Missing for ${t.name}: ${missing.map((m) => m.label).join(", ")}` }
    : { id: "occasion", status: "pass", label: `${t.basics}: ${covered.join(", ")}` };
  return { check, missing };
}

/** An id not yet taken: "ice", else "ice-2", "ice-3"... */
function freeId(id: string, taken: Set<string>): string {
  let out = id;
  for (let i = 2; taken.has(out); i++) out = `${id.slice(0, 29)}-${i}`;
  taken.add(out);
  return out;
}

const addable = (r: Role): Role => (r === "extra" ? "extra" : "core");

/**
 * Ready-to-add Needs for what essentialsCheck finds missing, with totals for these adults and kids.
 * Never repeats a need already planned for the same thing (an unmet "ice" need stays one need); for drinks it
 * adds a flavour the cart doesn't have yet (a lemon soda next to the cola).
 */
export function missingNeeds(
  occasion: Occasion,
  cart: Cart,
  needs: Need[],
  adults: number,
  kids = 0,
  opts: { diet?: Diet | null } = {},
): NeedDraft[] {
  const { missing } = essentialsCheck(occasion, cart, needs);
  const taken = new Set(needs.map((n) => n.id));
  const a = Math.max(0, Math.floor(adults)) || (kids > 0 ? 0 : 1);
  const k = Math.max(0, Math.floor(kids));
  const fits = (l: TemplateLine) => !(opts.diet && l.notFor?.includes(opts.diet)) && lineAmount(l, a, k) > 0;
  const out: NeedDraft[] = [];
  for (const m of missing) {
    const c = COVERS[m.essential];
    const lines = TEMPLATES[occasion].lines.filter((l) => l.essential === m.essential && fits(l));
    let picks: TemplateLine[];
    if (m.essential === "drinks") {
      const present = filled(c, cart).map((l) => `${l.product.brand} ${l.product.name}`);
      const planned = (l: TemplateLine) =>
        needs.some((n) => n.id === l.id || (n.kind === l.kind && !!l.matches?.test(`${n.label} ${n.prefer ?? ""} ${n.brand ?? ""}`)));
      const fresh = lines.filter((l) => !planned(l) && !present.some((p) => l.matches?.test(p)));
      picks = fresh.slice(0, Math.max(0, (c.distinct ?? 1) - present.length));
    } else {
      picks = needs.some((n) => needFills(c, n)) ? [] : lines.slice(0, 1);
    }
    for (const l of picks) out.push({ ...draftFor(l, lineAmount(l, a, k), addable(l.role)), id: freeId(l.id, taken) });
  }
  return out;
}
