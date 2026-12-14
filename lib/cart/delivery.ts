/**
 * Delivery planning: which fictional dark store (lib/cart/stores.ts) the cart ships from, and why.
 * Pure and deterministic: no I/O, no clock.
 *
 * API
 * - `planDelivery(cart, brief): Delivery` prices the cart's counted lines at every store (packs × the
 *   store's price, plus its small-cart fee), lists what each store can't supply, and recommends one option
 *   with one alternative and a one-line `decision` in English.
 * - `planDeliveryDetailed(cart, brief): { delivery, assign }`: the same, plus `assign` (product id -> store_id
 *   for every counted line; a cart has one line per product) when the recommendation is a split, else null.
 * - `applyDelivery(cart, brief): Cart` returns the cart with `delivery` set and, for a split, `store_id` on
 *   each counted line (stale `store_id`s are cleared otherwise). A cart with no counted lines gets no
 *   `delivery`. It never changes line products, packs, line totals or the cart's own `total`: `cart.total`
 *   stays the catalog price total; store prices and fees live only in `delivery`.
 * - `decisionFor(lang, d, brief?)` gives the decision line in "en", "hinglish" or "hi". Pass the brief to
 *   keep the "Within ₹2,000" lead when the budget changed the pick; `planDelivery` uses it for `decision`.
 *
 * The choice
 * - Only options that supply every counted line are compared (if none does, those missing the fewest).
 * - A split (at most two stores; each line from the cheaper of the two that stock it; ETA = the slower
 *   store; both fees) is offered only when it saves at least max(₹60, 5%) against the best single store
 *   that has everything, or when no single store has everything.
 * - urgency "now": the fastest (the line says so if it's more than 25% dearer than the cheapest);
 *   "later": the cheapest; otherwise the lowest total + ₹4 per minute; ties go to the faster.
 * - Budget: if the pick is over `budget_inr` and another option fits, the fitting one is picked the same
 *   way, and the line leads with "Within ₹X".
 * - Alternative: the cheapest option saving at least ₹20, else the fastest one at least 5 min quicker.
 * - `StoreOffer.missing` holds product names. `Delivery.chosen`/`alternative` are store ids or "split".
 */
import type { Brief, Cart, Delivery, Line, StoreOffer } from "./types";
import { feeAt, priceAt, STORE_BY_ID, STORES, stocks } from "./stores";

export type DeliveryBrief = Pick<Brief, "urgency" | "budget_inr">;
export type DeliveryLang = "en" | "hinglish" | "hi";

/** A minute of waiting is worth this many rupees when the shopper didn't say how soon. */
export const RUPEES_PER_MIN = 4;
/** A split must save at least this much, and at least SPLIT_MIN_SHARE of the best single store. */
export const SPLIT_MIN_INR = 60;
export const SPLIT_MIN_SHARE = 0.05;
/** "now" still takes the fastest, but says so when it costs more than this over the cheapest. */
export const PRICEY_SHARE = 0.25;
/** An alternative is worth mentioning when it saves this much, or is this many minutes quicker. */
export const ALT_MIN_SAVING_INR = 20;
export const ALT_MIN_FASTER_MIN = 5;

/** One option the decision compares: a store or the split. */
type Opt = { id: string; name: string; name_hi: string; eta: number; total: number; missing: string[] };

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
/** ₹1,940: en-IN grouping, no decimals, no space (DESIGN.md). */
const rupees = (n: number) => `₹${inr.format(Math.round(n))}`;

const counted = (cart: Pick<Cart, "lines">) => cart.lines.filter((l) => l.counted);
const cost = (storeId: string, l: Line) => priceAt(storeId, l.product) * l.packs;

function offerAt(storeId: string, lines: Line[]): StoreOffer {
  const s = STORE_BY_ID.get(storeId)!;
  let items = 0;
  const missing: string[] = [];
  for (const l of lines) {
    if (stocks(storeId, l.product.id)) items += cost(storeId, l);
    else missing.push(l.product.name);
  }
  const fee = feeAt(storeId, items);
  return { store_id: storeId, name: s.name, eta_min: s.eta_min, items_inr: items, fee_inr: fee, total_inr: items + fee, missing };
}

type SplitPlan = { stores: string[]; eta_min: number; total_inr: number; assign: Record<string, string> };

/** The cheapest two-store split that supplies every line, or null. Ties go to the faster pair. */
function bestSplit(lines: Line[]): SplitPlan | null {
  let best: SplitPlan | null = null;
  for (let i = 0; i < STORES.length; i++) {
    for (let j = i + 1; j < STORES.length; j++) {
      const pair = [STORES[i], STORES[j]].sort((a, b) => a.eta_min - b.eta_min);
      const assign: Record<string, string> = {};
      const items = new Map(pair.map((s) => [s.id, 0]));
      let complete = true;
      for (const l of lines) {
        let pick: string | null = null;
        for (const s of pair) {
          if (!stocks(s.id, l.product.id)) continue;
          if (pick === null || cost(s.id, l) < cost(pick, l)) pick = s.id;
        }
        if (pick === null) {
          complete = false;
          break;
        }
        assign[l.product.id] = pick;
        items.set(pick, items.get(pick)! + cost(pick, l));
      }
      // A "split" that uses one store is just that store.
      if (!complete || pair.some((s) => items.get(s.id) === 0)) continue;
      const total = pair.reduce((sum, s) => sum + items.get(s.id)! + feeAt(s.id, items.get(s.id)!), 0);
      const eta = Math.max(...pair.map((s) => s.eta_min));
      if (!best || total < best.total_inr || (total === best.total_inr && eta < best.eta_min)) {
        best = { stores: pair.map((s) => s.id), eta_min: eta, total_inr: total, assign };
      }
    }
  }
  return best;
}

function optsOf(d: Pick<Delivery, "offers" | "split">): { all: Opt[]; pool: Opt[] } {
  const all: Opt[] = d.offers.map((o) => ({
    id: o.store_id,
    name: o.name,
    name_hi: STORE_BY_ID.get(o.store_id)?.name_hi ?? o.name,
    eta: o.eta_min,
    total: o.total_inr,
    missing: o.missing,
  }));
  if (d.split) {
    const names = d.split.stores.map((id) => STORE_BY_ID.get(id));
    all.push({
      id: "split",
      name: names.map((s, i) => s?.name ?? d.split!.stores[i]).join(" + "),
      name_hi: names.map((s, i) => s?.name_hi ?? d.split!.stores[i]).join(" + "),
      eta: d.split.eta_min,
      total: d.split.total_inr,
      missing: [],
    });
  }
  const fewest = Math.min(...all.map((o) => o.missing.length));
  return { all, pool: all.filter((o) => o.missing.length === fewest) };
}

const faster = (a: Opt, b: Opt) => a.eta - b.eta || a.total - b.total;
const cheaper = (a: Opt, b: Opt) => a.total - b.total || a.eta - b.eta;
const score = (o: Opt) => o.total + RUPEES_PER_MIN * o.eta;
const first = (opts: Opt[], by: (a: Opt, b: Opt) => number) => [...opts].sort(by)[0];

function pickBy(pool: Opt[], urgency: DeliveryBrief["urgency"]): Opt {
  if (urgency === "now") return first(pool, faster);
  if (urgency === "later") return first(pool, cheaper);
  return first(pool, (a, b) => score(a) - score(b) || a.eta - b.eta || a.total - b.total);
}

/** The recommendation, before any text: what's picked, against what, and why. */
function choose(pool: Opt[], b: DeliveryBrief) {
  const plain = pickBy(pool, b.urgency);
  const budget = b.budget_inr ?? null;
  const fits = budget == null ? [] : pool.filter((o) => o.total <= budget);
  const forBudget = budget != null && plain.total > budget && fits.length > 0;
  const chosen = forBudget ? pickBy(fits, b.urgency) : plain;
  return { chosen, forBudget, budget, alternative: alternativeTo(chosen, pool) };
}

function alternativeTo(chosen: Opt, pool: Opt[]): { opt: Opt; kind: "cheaper" | "faster" } | null {
  const others = pool.filter((o) => o.id !== chosen.id);
  const cheaperOnes = others.filter((o) => chosen.total - o.total >= ALT_MIN_SAVING_INR);
  if (cheaperOnes.length) return { opt: first(cheaperOnes, cheaper), kind: "cheaper" };
  const quicker = others.filter((o) => chosen.eta - o.eta >= ALT_MIN_FASTER_MIN);
  if (quicker.length) return { opt: first(quicker, faster), kind: "faster" };
  return null;
}

type Words = {
  fastest: string;
  cheapest: string;
  both: string;
  best: string;
  /** The only option with everything (or, if none has everything, the one missing least). */
  only: string;
  closest: string;
  within: (budget: string) => string;
  main: (name: string, eta: number, total: string) => string;
  pricey: string;
  without: (missing: string[]) => string;
  end: string;
  cheaperAlt: (name: string, saving: string, eta: number) => string;
  fasterAlt: (name: string, eta: number, more: string | null) => string;
};

const WORDS: Record<DeliveryLang, Words> = {
  en: {
    fastest: "Fastest",
    cheapest: "Cheapest",
    both: "Fastest and cheapest",
    best: "Best pick",
    only: "Only one with everything",
    closest: "Most complete",
    within: (b) => `Within ${b}`,
    main: (n, eta, t) => `${n} in ${eta} min for ${t}`,
    pricey: ", but pricier",
    without: (m) => (m.length === 1 ? `, without ${m[0]}` : `, without ${m.length} items`),
    end: ".",
    cheaperAlt: (n, s, eta) => `Or save ${s} with ${n} in ${eta} min.`,
    fasterAlt: (n, eta, more) => `Or ${eta} min with ${n}${more ? ` for ${more} more` : " for the same"}.`,
  },
  hinglish: {
    fastest: "Sabse jaldi",
    cheapest: "Sabse sasta",
    both: "Sabse jaldi aur sasta",
    best: "Sabse badhiya",
    only: "Sab kuch yahin milega",
    closest: "Sabse zyada yahan",
    within: (b) => `${b} ke andar`,
    main: (n, eta, t) => `${n}, ${eta} min mein ${t}`,
    pricey: ", par thoda mehenga",
    without: (m) => (m.length === 1 ? `, ${m[0]} ke bina` : `, ${m.length} cheezon ke bina`),
    end: ".",
    cheaperAlt: (n, s, eta) => `Ya ${n} se ${s} bachao, ${eta} min.`,
    fasterAlt: (n, eta, more) => `Ya ${n} se ${eta} min mein${more ? `, ${more} zyada` : ", utne hi mein"}.`,
  },
  hi: {
    fastest: "सबसे जल्दी",
    cheapest: "सबसे सस्ता",
    both: "सबसे जल्दी और सस्ता",
    best: "सबसे बढ़िया",
    only: "सब कुछ यहीं मिलेगा",
    closest: "सबसे ज़्यादा यहाँ",
    within: (b) => `${b} के अंदर`,
    main: (n, eta, t) => `${n}, ${eta} मिनट में ${t}`,
    pricey: ", पर थोड़ा महँगा",
    without: (m) => (m.length === 1 ? `, ${m[0]} के बिना` : `, ${m.length} चीज़ों के बिना`),
    end: "।",
    cheaperAlt: (n, s, eta) => `या ${n} से ${s} बचाइए, ${eta} मिनट।`,
    fasterAlt: (n, eta, more) => `या ${n} से ${eta} मिनट में${more ? `, ${more} ज़्यादा` : ", उतने में ही"}।`,
  },
};

/**
 * The decision as one shopkeeper line: "Fastest: Gali No. 4 Store in 12 min for ₹1,940. Or save ₹160 with
 * Nukkad Depot in 35 min." Pass the brief to keep the budget lead ("Within ₹2,000: ...").
 */
export function decisionFor(lang: DeliveryLang, d: Delivery, brief?: DeliveryBrief): string {
  const { all, pool } = optsOf(d);
  const chosen = all.find((o) => o.id === d.chosen);
  if (!chosen) return "";
  const w = WORDS[lang];
  const name = (o: Opt) => (lang === "hi" ? o.name_hi : o.name);
  const among = pool.some((o) => o.id === chosen.id) ? pool : [...pool, chosen];
  const isFastest = among.every((o) => chosen.eta <= o.eta);
  const isCheapest = among.every((o) => chosen.total <= o.total);
  const minTotal = Math.min(...among.map((o) => o.total));
  const why = brief ? choose(among, brief) : null;
  const lead =
    why?.forBudget && why.chosen.id === chosen.id
      ? w.within(rupees(why.budget!))
      : among.length === 1 && all.length > 1
        ? chosen.missing.length
          ? w.closest
          : w.only
        : isFastest && isCheapest
        ? w.both
        : isFastest
          ? w.fastest
          : isCheapest
            ? w.cheapest
            : w.best;
  const pricey = isFastest && !isCheapest && chosen.total > minTotal * (1 + PRICEY_SHARE) ? w.pricey : "";
  const missing = chosen.missing.length ? w.without(chosen.missing) : "";
  let line = `${lead}: ${w.main(name(chosen), chosen.eta, rupees(chosen.total))}${pricey}${missing}${w.end}`;
  const alt = d.alternative ? all.find((o) => o.id === d.alternative) : undefined;
  if (alt) {
    const diff = alt.total - chosen.total;
    line +=
      diff < 0
        ? ` ${w.cheaperAlt(name(alt), rupees(-diff), alt.eta)}`
        : ` ${w.fasterAlt(name(alt), alt.eta, diff > 0 ? rupees(diff) : null)}`;
  }
  return line;
}

/** planDelivery plus, for a split, which store each counted line (by product id) comes from. */
export function planDeliveryDetailed(cart: Pick<Cart, "lines">, brief: DeliveryBrief): { delivery: Delivery; assign: Record<string, string> | null } {
  const lines = counted(cart);
  const offers = STORES.map((s) => offerAt(s.id, lines));
  if (lines.length === 0) {
    const fastest = [...offers].sort((a, b) => a.eta_min - b.eta_min)[0];
    return { delivery: { offers, split: null, chosen: fastest.store_id, decision: "", alternative: null }, assign: null };
  }
  const full = offers.filter((o) => o.missing.length === 0);
  const best = full.length ? Math.min(...full.map((o) => o.total_inr)) : null;
  const candidate = bestSplit(lines);
  const worthIt =
    candidate != null && (best == null || best - candidate.total_inr >= Math.max(SPLIT_MIN_INR, SPLIT_MIN_SHARE * best));
  const split = worthIt ? { stores: candidate!.stores, eta_min: candidate!.eta_min, total_inr: candidate!.total_inr } : null;

  const { pool } = optsOf({ offers, split });
  const { chosen, alternative } = choose(pool, brief);
  const delivery: Delivery = { offers, split, chosen: chosen.id, decision: "", alternative: alternative?.opt.id ?? null };
  delivery.decision = decisionFor("en", delivery, brief);
  return { delivery, assign: chosen.id === "split" ? candidate!.assign : null };
}

/** Where the cart ships from, and the one-line decision. Pure; never touches the cart. */
export function planDelivery(cart: Pick<Cart, "lines">, brief: DeliveryBrief): Delivery {
  return planDeliveryDetailed(cart, brief).delivery;
}

/**
 * The cart with `delivery` set and, when split, each counted line's `store_id`. Products, packs, line
 * totals and `cart.total` are untouched. A cart with nothing counted gets no delivery.
 */
export function applyDelivery(cart: Cart, brief: DeliveryBrief): Cart {
  const { delivery: _old, ...rest } = cart;
  void _old;
  const strip = (l: Line): Line => {
    if (l.store_id === undefined) return l;
    const { store_id: _s, ...bare } = l;
    void _s;
    return bare;
  };
  if (!cart.lines.some((l) => l.counted)) return { ...rest, lines: cart.lines.map(strip) };
  const { delivery, assign } = planDeliveryDetailed(cart, brief);
  const lines = cart.lines.map((l) => (assign && l.counted && assign[l.product.id] ? { ...l, store_id: assign[l.product.id] } : strip(l)));
  return { ...rest, lines, delivery };
}
