/**
 * Occasion templates: what a movie night, house party, puja, overnight stay or kids' birthday needs, and how
 * much of it, with kids counted apart from adults. Pure data and arithmetic: no catalog, no I/O.
 *
 * - detectOccasion(text) reads English, Hinglish and Hindi ("movie night", "picture dekhenge", "पूजा").
 * - servings(occasion, adults, kids) turns a template into ready Needs with fixed totals (per_person false).
 * - occasionGuide() is the short block the system prompt carries so the model writes the same needs.
 *
 * Every `kind` is a catalog sub_category (tests/occasions.test.ts checks them against data/grocery.csv).
 */
import type { Diet } from "../requirements";
import type { Need, NeedUnit, Occasion, Role, Rule } from "./types";

/** What an occasion can't do without; lib/cart/essentials.ts checks the cart for each. */
export type Essential =
  | "drinks"
  | "dips"
  | "ice"
  | "cups"
  | "plates"
  | "tissues"
  | "cake"
  | "candles"
  | "agarbatti"
  | "camphor"
  | "sweets"
  | "fruit"
  | "toothbrush"
  | "toothpaste"
  | "breakfast"
  | "tea"
  | "milk";

/**
 * How much a line needs:
 * - per head: adult and kid amounts, the total rounded up to `step` (a sensible pack multiple);
 * - every: `each` for every `every` heads, rounded up ("ice 1 kg per 6 people");
 * - fixed: the same whatever the head count ("1 pack of agarbatti").
 */
export type Amount = { adult: number; kid: number; step: number } | { every: number; each: number } | { fixed: number };

export type TemplateLine = {
  id: string;
  group: string;
  label: string;
  /** A catalog sub_category. */
  kind: string;
  unit: NeedUnit;
  amount: Amount;
  role: Role;
  why: string;
  /** Words that pick within the kind ("cola", "cups", "camphor"). */
  prefer?: string;
  /** Optional brand hint (lowercase), a hard pick when stocked. Unused by default: the shopper names brands. */
  brand?: string;
  /** The essential this line fills, if any. */
  essential?: Essential;
  /** Product names that already fill this line (a different drink flavour must not match it). */
  matches?: RegExp;
  /** Diets this line doesn't fit (dropped from servings for them). */
  notFor?: Diet[];
};

export type OccasionTemplate = {
  id: Occasion;
  /** How the shopper hears it: "a movie night". */
  name: string;
  /** Lowercase substrings (Latin, Hinglish, Devanagari) that name the occasion. */
  triggers: string[];
  /** The pass label's opening: "Party basics covered". */
  basics: string;
  /** What the cart must hold for it, in the order the check lists them. */
  essentials: Essential[];
  lines: TemplateLine[];
  /** Rules worth offering (never applied silently): a puja usually means no onion or garlic. */
  suggestedRules?: Rule[];
  suggestedDiet?: Diet;
};

/** A Need written by code from a template: valid against NeedSchema, amounts are totals (per_person false). */
export type NeedDraft = Need;

const LEMON = /sprite|7\s?up|limca|lemon|lime|dew/i;

const cups = (perHead: number, kidPerHead = perHead): TemplateLine => ({
  id: "cups", group: "serveware", label: "Disposable cups", kind: "disposable_cups_plates", unit: "pcs",
  amount: { adult: perHead, kid: kidPerHead, step: 10 }, role: "core", why: `${perHead} per head, refills included`,
  prefer: "cups", essential: "cups", matches: /cup|glass|tumbler/i,
});
const plates = (perHead: number, why = "one per head"): TemplateLine => ({
  id: "plates", group: "serveware", label: "Paper plates", kind: "disposable_cups_plates", unit: "pcs",
  amount: { adult: perHead, kid: perHead, step: 5 }, role: "core", why, prefer: "plates", essential: "plates", matches: /plate|bowl|thali/i,
});
const tissues: TemplateLine = {
  id: "tissues", group: "serveware", label: "Paper napkins", kind: "tissues", unit: "pack",
  amount: { every: 10, each: 1 }, role: "extra", why: "a pack per 10 people", prefer: "napkins", essential: "tissues",
};
const ice = (everyHeads: number): TemplateLine => ({
  id: "ice", group: "drinks", label: "Ice", kind: "ice", unit: "g", amount: { every: everyHeads, each: 1000 },
  role: "core", why: `1 kg per ${everyHeads} people, drinks stay cold`, essential: "ice",
});
const dip: TemplateLine = {
  id: "dip", group: "snacks", label: "Dip for the chips", kind: "mayonnaise", unit: "pack", amount: { every: 5, each: 1 },
  role: "extra", why: "one dip per 5 people", prefer: "dip", essential: "dips",
};
const cola = (adult: number, kid: number): TemplateLine => ({
  id: "cola", group: "drinks", label: "Coke", kind: "soft_drink", unit: "ml", amount: { adult, kid, step: 750 },
  role: "core", why: "half the cold drinks", brand: "coca cola", prefer: "coca-cola", essential: "drinks", matches: /cola|coke|pepsi|campa/i,
});
/** The desi cola next to the Coke: what a movie night or a party in India pours. */
const thumsUp = (adult: number, kid: number): TemplateLine => ({
  id: "thums-up", group: "drinks", label: "Thums Up", kind: "soft_drink", unit: "ml", amount: { adult, kid, step: 750 },
  role: "core", why: "the other half, a second flavour", brand: "thums up", essential: "drinks", matches: /thums/i,
});
const lemon = (adult: number, kid: number): TemplateLine => ({
  id: "lemon-soda", group: "drinks", label: "Lemon soda", kind: "soft_drink", unit: "ml", amount: { adult, kid, step: 750 },
  role: "core", why: "a second flavour", brand: "sprite", essential: "drinks", matches: LEMON,
});

export const TEMPLATES: Record<Occasion, OccasionTemplate> = {
  movie_night: {
    id: "movie_night",
    name: "a movie night",
    triggers: ["movie", "film", "netflix", "picture dekh", "pikchar", "cinema", "binge", "match dekh", "watch the match", "मूवी", "फिल्म", "फ़िल्म", "पिक्चर"],
    basics: "Party basics covered",
    essentials: ["drinks", "dips", "ice", "cups", "plates", "tissues"],
    lines: [
      cola(250, 150),
      thumsUp(250, 150),
      { id: "chips", group: "snacks", label: "Chips", kind: "chips", unit: "g", amount: { adult: 30, kid: 25, step: 50 }, role: "core", why: "chips and namkeen, 60 g a head" },
      { id: "namkeen", group: "snacks", label: "Namkeen", kind: "namkeen", unit: "g", amount: { adult: 30, kid: 15, step: 50 }, role: "core", why: "something desi with the chips" },
      { id: "popcorn", group: "snacks", label: "Popcorn", kind: "popcorn", unit: "g", amount: { adult: 25, kid: 20, step: 70 }, role: "core", why: "it's a movie" },
      dip,
      ice(6),
      cups(2),
      plates(1),
      tissues,
    ],
  },
  house_party: {
    id: "house_party",
    name: "a house party",
    triggers: ["party", "get together", "get-together", "gathering", "friends coming", "friends over", "guests coming", "dost aa", "doston", "mehmaan aa", "mehman aa", "पार्टी", "दोस्त"],
    basics: "Party basics covered",
    essentials: ["drinks", "dips", "ice", "cups", "plates", "tissues"],
    lines: [
      cola(300, 200),
      thumsUp(300, 200),
      { id: "soda", group: "drinks", label: "Soda water", kind: "soda_water", unit: "ml", amount: { adult: 200, kid: 0, step: 750 }, role: "extra", why: "for mixing" },
      { id: "chips", group: "snacks", label: "Chips", kind: "chips", unit: "g", amount: { adult: 30, kid: 20, step: 50 }, role: "core", why: "for the table" },
      { id: "namkeen", group: "snacks", label: "Namkeen", kind: "namkeen", unit: "g", amount: { adult: 30, kid: 15, step: 50 }, role: "core", why: "something desi" },
      dip,
      { id: "starters", group: "snacks", label: "Frozen starters", kind: "frozen_snacks", unit: "g", amount: { adult: 100, kid: 60, step: 200 }, role: "core", why: "hot starters, 100 g an adult" },
      ice(4),
      cups(3, 2),
      plates(2, "starters and refills"),
      tissues,
    ],
  },
  puja: {
    id: "puja",
    name: "the puja",
    triggers: ["puja", "pooja", "pujan", "poojan", "havan", "aarti", "satyanarayan", "path rakha", "griha pravesh", "पूजा", "पूजन", "हवन", "आरती", "कथा"],
    basics: "Puja basics covered",
    essentials: ["agarbatti", "camphor", "sweets", "fruit"],
    suggestedRules: [
      { kind: "exclude_word", value: "onion", label: "No onions" },
      { kind: "exclude_word", value: "garlic", label: "No garlic" },
    ],
    suggestedDiet: "veg",
    lines: [
      { id: "agarbatti", group: "puja", label: "Agarbatti", kind: "agarbatti", unit: "pack", amount: { fixed: 1 }, role: "core", why: "for the aarti", essential: "agarbatti" },
      { id: "camphor", group: "puja", label: "Camphor", kind: "candles_matches", unit: "pack", amount: { fixed: 1 }, role: "core", why: "kapoor for the aarti", prefer: "camphor", essential: "camphor" },
      { id: "diyas", group: "puja", label: "Tea-light diyas", kind: "candles_matches", unit: "pack", amount: { fixed: 1 }, role: "extra", why: "for the mandir", prefer: "tea light" },
      { id: "flowers", group: "puja", label: "Genda phool", kind: "pooja_items", unit: "pack", amount: { every: 10, each: 1 }, role: "extra", why: "for the mandir", prefer: "genda phool" },
      { id: "coconut", group: "puja", label: "Coconut", kind: "coconut", unit: "pcs", amount: { fixed: 1 }, role: "core", why: "for the puja" },
      { id: "sweets", group: "prasad", label: "Sweets for prasad", kind: "sweets", unit: "g", amount: { adult: 50, kid: 50, step: 250 }, role: "core", why: "prasad, 50 g a head", essential: "sweets" },
      { id: "bananas", group: "prasad", label: "Bananas", kind: "banana", unit: "pcs", amount: { adult: 1, kid: 1, step: 6 }, role: "core", why: "prasad fruit, one a head", essential: "fruit" },
      { id: "dry-fruits", group: "prasad", label: "Dry fruits", kind: "dry_fruits", unit: "g", amount: { adult: 10, kid: 10, step: 100 }, role: "extra", why: "panchmeva for prasad" },
      plates(1, "prasad plates"),
    ],
  },
  overnight_guests: {
    id: "overnight_guests",
    name: "overnight guests",
    triggers: ["rukenge", "ruk rahe", "rukne", "staying over", "stay over", "staying the night", "stay the night", "overnight", "house guests", "night stay", "sleepover", "रुकेंगे", "रुक रहे", "रात रुक"],
    basics: "Guest basics covered",
    essentials: ["toothbrush", "toothpaste", "breakfast", "tea", "milk"],
    lines: [
      { id: "bread", group: "breakfast", label: "Sandwich bread", kind: "bread", unit: "pack", amount: { every: 3, each: 1 }, role: "core", why: "breakfast, a loaf per 3", prefer: "sandwich", essential: "breakfast" },
      { id: "eggs", group: "breakfast", label: "Eggs", kind: "eggs", unit: "pcs", amount: { adult: 2, kid: 1, step: 6 }, role: "core", why: "breakfast, 2 an adult", notFor: ["veg", "vegan", "jain"] },
      { id: "butter", group: "breakfast", label: "Butter", kind: "butter", unit: "pack", amount: { fixed: 1 }, role: "core", why: "for the toast", notFor: ["vegan"] },
      { id: "milk", group: "breakfast", label: "Milk", kind: "milk", unit: "ml", amount: { adult: 300, kid: 300, step: 500 }, role: "core", why: "tea and breakfast", essential: "milk", notFor: ["vegan"] },
      { id: "tea", group: "breakfast", label: "Tea", kind: "tea", unit: "pack", amount: { fixed: 1 }, role: "core", why: "morning chai", essential: "tea" },
      { id: "coffee", group: "breakfast", label: "Coffee", kind: "coffee", unit: "pack", amount: { fixed: 1 }, role: "extra", why: "for the coffee drinkers" },
      { id: "toothbrush", group: "toiletries", label: "Toothbrushes", kind: "toothbrush", unit: "pcs", amount: { adult: 1, kid: 1, step: 1 }, role: "core", why: "one per guest", essential: "toothbrush" },
      { id: "toothpaste", group: "toiletries", label: "Toothpaste", kind: "toothpaste", unit: "pack", amount: { fixed: 1 }, role: "core", why: "for the guests", essential: "toothpaste" },
      { id: "soap", group: "toiletries", label: "Soap", kind: "soap", unit: "pack", amount: { fixed: 1 }, role: "core", why: "a fresh bar for the guests" },
      { id: "rice", group: "dinner", label: "Rice", kind: "rice", unit: "g", amount: { adult: 80, kid: 50, step: 500 }, role: "core", why: "dinner, 80 g an adult" },
      { id: "dal", group: "dinner", label: "Toor dal", kind: "toor_dal", unit: "g", amount: { adult: 50, kid: 30, step: 500 }, role: "core", why: "dinner dal" },
    ],
  },
  kids_birthday: {
    id: "kids_birthday",
    name: "a kids' birthday",
    triggers: ["birthday", "bday", "b'day", "kids party", "kids' party", "bacchon ki party", "bachchon ki party", "bachon ki party", "janamdin", "janmdin", "जन्मदिन", "बर्थडे", "बच्चों की पार्टी"],
    basics: "Party basics covered",
    essentials: ["cake", "candles", "drinks", "cups", "plates", "tissues"],
    lines: [
      { id: "cake", group: "cake", label: "Cake", kind: "cake", unit: "g", amount: { adult: 60, kid: 60, step: 200 }, role: "core", why: "a slice a head", essential: "cake", notFor: ["vegan"] },
      { id: "candles", group: "cake", label: "Birthday candles", kind: "candles_matches", unit: "pack", amount: { fixed: 1 }, role: "core", why: "for the cake", prefer: "candle", essential: "candles" },
      { id: "balloons", group: "decor", label: "Balloons", kind: "party_supplies", unit: "pack", amount: { fixed: 1 }, role: "extra", why: "decorations", prefer: "balloons" },
      { id: "juice", group: "drinks", label: "Fruit juice", kind: "juice", unit: "ml", amount: { adult: 0, kid: 150, step: 200 }, role: "core", why: "for the kids", essential: "drinks", matches: /juice|frooti|maaza|mango|drink/i },
      { id: "flavoured-milk", group: "drinks", label: "Flavoured milk", kind: "flavoured_milk", unit: "ml", amount: { adult: 0, kid: 180, step: 180 }, role: "core", why: "a second drink for the kids", essential: "drinks", matches: /milk|shake|kool/i, notFor: ["vegan"] },
      cola(150, 0),
      lemon(150, 0),
      { id: "chips", group: "snacks", label: "Chips", kind: "chips", unit: "g", amount: { adult: 25, kid: 25, step: 50 }, role: "core", why: "party snacks" },
      { id: "toffees", group: "snacks", label: "Toffees for return gifts", kind: "candy", unit: "pack", amount: { adult: 0, kid: 0.2, step: 1 }, role: "extra", why: "a pack per 5 kids" },
      cups(2),
      plates(2, "cake and snacks"),
      tissues,
    ],
  },
};

/** Checked in this order: the specific occasions before the generic "party". */
const DETECT_ORDER: Occasion[] = ["puja", "kids_birthday", "overnight_guests", "movie_night", "house_party"];

/** The occasion a request names, or null. "Birthday party" is a kids' birthday (its adult drinks cover a grown-up one too). */
export function detectOccasion(text: string): Occasion | null {
  const t = ` ${text.toLowerCase().replace(/[\s.,!?;:()"]+/g, " ")} `;
  for (const id of DETECT_ORDER) {
    // Latin triggers match at a word start, so "movies" and "dekhenge" match; Devanagari ones anywhere.
    if (TEMPLATES[id].triggers.some((w) => (/[a-z]/.test(w) ? new RegExp(`(^|[^a-z])${escape(w)}`).test(t) : t.includes(w)))) return id;
  }
  return null;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const roundUp = (x: number, step: number) => Math.max(step, Math.ceil(x / step - 1e-9) * step);

/** A template line's total for this many adults and kids, or 0 when it doesn't apply (kid-only lines with no kids). */
export function lineAmount(line: TemplateLine, adults: number, kids: number): number {
  const a = line.amount;
  const heads = adults + kids;
  if ("fixed" in a) return a.fixed;
  if ("every" in a) return Math.ceil(Math.max(heads, 1) / a.every) * a.each;
  const raw = adults * a.adult + kids * a.kid;
  return raw > 0 ? roundUp(raw, a.step) : 0;
}

/** One ready need from a template line (amount already a total). */
export function draftFor(line: TemplateLine, amount: number, role: Role = line.role): NeedDraft {
  return {
    id: line.id,
    group: line.group,
    label: line.label,
    kind: line.kind,
    amount,
    unit: line.unit,
    per_person: false,
    role,
    ticked: true,
    count: null,
    prefer: line.prefer ?? null,
    why: line.why,
    confidence: "guess",
    brand: line.brand ?? null,
  };
}

/**
 * The occasion's needs for this many adults and kids, with totals rounded up to sensible packs.
 * Kids count apart: they drink and eat less, and kid-only lines (juice, toffees) appear only with kids.
 * `diet` drops lines that can't fit it (eggs for a vegetarian stay, butter for a vegan one).
 */
export function servings(occasion: Occasion, adults: number, kids = 0, opts: { diet?: Diet | null } = {}): NeedDraft[] {
  const a = Math.max(0, Math.floor(adults));
  const k = Math.max(0, Math.floor(kids));
  return TEMPLATES[occasion].lines
    .filter((l) => !(opts.diet && l.notFor?.includes(opts.diet)))
    .map((l) => ({ l, amount: lineAmount(l, a || (k ? 0 : 1), k) }))
    .filter((x) => x.amount > 0)
    .map(({ l, amount }) => draftFor(l, amount));
}

/** The rules a puja usually brings, to offer the shopper (not to apply unasked). */
export function suggestedRules(occasion: Occasion): Rule[] {
  return TEMPLATES[occasion].suggestedRules ?? [];
}

/**
 * The block the system prompt carries (≤ 1,200 chars) so the model writes these needs itself.
 * Kinds are catalog names; amounts are totals the model works out from adults and kids.
 */
export function occasionGuide(): string {
  return `OCCASIONS: set brief.occasion (movie_night, house_party, puja, overnight_guests, kids_birthday) and brief.kids; people counts everyone. Write totals (per_person false): adults x adult amount + kids x kid amount.
- movie_night: soft_drink in 2 kinds, by default Coke (brand "coca cola") + Thums Up (brand "thums up") unless the shopper names others, 500 ml/adult, 300 ml/kid in all; chips + namkeen 60 g/head; popcorn 25 g/head; a dip (mayonnaise "dip") per 5; ice 1 kg per 6; disposable_cups_plates: cups 2/head, plates 1/head; tissues 1 pack per 10.
- house_party: same, drinks 600 ml/adult, plus soda_water, frozen_snacks 100 g/adult, ice 1 kg per 4, cups 3/head.
- puja: agarbatti, camphor (candles_matches), pooja_items, coconut, sweets 50 g/head, banana 1/head, dry_fruits; offer No onion/No garlic rules and veg, don't impose them.
- kids_birthday: cake 60 g/head, candles, party_supplies, juice + flavoured_milk for kids, soft_drink for adults, chips, cups and plates 2/head, tissues.
- overnight_guests: bread, eggs, butter, milk, tea, coffee; toothbrush 1/guest, toothpaste, soap; rice, toor_dal.
Ask at most one question, only if the head count or budget is missing; otherwise build and state assumptions.`;
}

/**
 * Brings a hosting need the model wrote far above the occasion's serving maths back to it: a dip "1 pack per
 * person" for 10 is 10 jars (₹880), where the template says one per 5 people. Only the head-count lines
 * (dips, ice, napkins), only in the same unit, and only when the model's total is over twice the template's.
 */
export function capToServings(occasion: Occasion, needs: Need[], adults: number, kids = 0): Need[] {
  const heads = Math.max(1, adults + kids);
  const lines = TEMPLATES[occasion].lines.filter((l) => "every" in l.amount);
  return needs.map((n) => {
    const l = lines.find((t) => t.unit === n.unit && (t.kind === n.kind || (t.essential === "dips" && /\bdips?\b|mayo|salsa|hummus/i.test(`${n.label} ${n.prefer ?? ""}`))));
    if (!l) return n;
    const total = n.per_person ? n.amount * heads : n.amount;
    const want = lineAmount(l, adults, kids);
    return want > 0 && total > want * 2 ? { ...n, amount: want, per_person: false } : n;
  });
}
