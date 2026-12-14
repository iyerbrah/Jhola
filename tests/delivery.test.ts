/**
 * Delivery planning: three fictional dark stores, a recommendation and one alternative, in one line.
 * Stock and prices are hashed from (store, product), so tests find product ids with the stock pattern
 * they need instead of hard-coding outcomes.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalog } from "@/lib/catalog";
import { applyDelivery, decisionFor, planDelivery, planDeliveryDetailed, SPLIT_MIN_INR, SPLIT_MIN_SHARE, type DeliveryBrief } from "@/lib/cart/delivery";
import { feeAt, PRICE_JITTER, priceAt, STORE_BY_ID, STORES, stocks } from "@/lib/cart/stores";
import { cartTotal, type Cart, type Delivery, type Line } from "@/lib/cart/types";

const IDS = STORES.map((s) => s.id); // gali4 (12 min), chowk (22), nukkad (35)
const used = new Set<string>();

/** A fresh product id stocked exactly where `where` says (in STORES order). */
function idWhere(where: [boolean, boolean, boolean]): string {
  for (let i = 0; ; i++) {
    const id = `p9${String(i).padStart(4, "0")}`;
    if (used.has(id)) continue;
    if (IDS.every((s, k) => stocks(s, id) === where[k])) {
      used.add(id);
      return id;
    }
  }
}
const ALL: [boolean, boolean, boolean] = [true, true, true];

function line(id: string, price: number, o: Partial<Line> = {}): Line {
  return {
    need_id: id,
    also_for: [],
    group: "main",
    label: `Item ${id}`,
    why: "",
    role: "core",
    counted: true,
    pinned: false,
    product: { id, name: `Thing ${id}`, brand: "Test", category: "snacks", sub_category: "chips", pack_size: 1, unit: "pcs", pack_label: "1 pc", price, tags: [] },
    packs: 1,
    line_total: price * (o.packs ?? 1),
    needed: null,
    per_person: false,
    picked: { kind: "chips", compared: [], rule: "" },
    substitution: null,
    warnings: [],
    flagged: false,
    uncertain: false,
    ...o,
  };
}
function cartOf(lines: Line[], budget: number | null = null): Cart {
  return { lines, total: cartTotal(lines), budget_inr: budget, unmet: [], dropped: [], skipped: [], floor_inr: 0 };
}
const brief = (urgency: DeliveryBrief["urgency"] = null, budget_inr: number | null = null): DeliveryBrief => ({ urgency, budget_inr });
const offer = (d: Delivery, id: string) => d.offers.find((o) => o.store_id === id)!;
const optTotal = (d: Delivery, id: string) => (id === "split" ? d.split!.total_inr : offer(d, id).total_inr);
const optEta = (d: Delivery, id: string) => (id === "split" ? d.split!.eta_min : offer(d, id).eta_min);
/** The options a decision compares: those with everything, else those missing the fewest. */
function pool(d: Delivery): string[] {
  const full = [...d.offers.filter((o) => o.missing.length === 0).map((o) => o.store_id), ...(d.split ? ["split"] : [])];
  if (full.length) return full;
  const fewest = Math.min(...d.offers.map((o) => o.missing.length));
  return d.offers.filter((o) => o.missing.length === fewest).map((o) => o.store_id);
}
/** ₹ amounts with en-IN grouping, never ₹1940. */
const RUPEES_OK = /^(?!.*₹\d{4}).*₹\d/;

describe("stores", () => {
  it("are fictional, fast-to-slow, and the slow one is cheapest", () => {
    expect(STORES.map((s) => s.name)).toEqual(["Gali No. 4 Store", "Chowk Mart", "Nukkad Depot"]);
    const eta = STORES.map((s) => s.eta_min);
    expect([...eta].sort((a, b) => a - b)).toEqual(eta);
    const markup = STORES.map((s) => s.markup);
    expect([...markup].sort((a, b) => b - a)).toEqual(markup);
    const rate = STORES.map((s) => s.stock_rate);
    expect([...rate].sort((a, b) => a - b)).toEqual(rate);
  });

  it("price and stock are deterministic, near the store's level, in whole rupees", () => {
    for (const s of STORES) {
      let stocked = 0;
      for (const p of catalog) {
        const price = priceAt(s.id, p);
        expect(priceAt(s.id, p)).toBe(price);
        expect(stocks(s.id, p.id)).toBe(stocks(s.id, p.id));
        expect(Number.isInteger(price) && price >= 1).toBe(true);
        expect(price).toBeGreaterThanOrEqual(Math.floor(p.price * s.markup * (1 - PRICE_JITTER)) - 0.5);
        expect(price).toBeLessThanOrEqual(Math.ceil(p.price * s.markup * (1 + PRICE_JITTER)) + 0.5);
        if (stocks(s.id, p.id)) stocked++;
      }
      expect(Math.abs(stocked / catalog.length - s.stock_rate)).toBeLessThan(0.02);
    }
    expect(stocks("nowhere", catalog[0].id)).toBe(false);
  });

  it("small-cart fees by band, none for an empty order", () => {
    expect(feeAt("gali4", 0)).toBe(0);
    expect(feeAt("gali4", 198)).toBe(30);
    expect(feeAt("gali4", 199)).toBe(20);
    expect(feeAt("gali4", 499)).toBe(0);
    expect(feeAt("chowk", 150)).toBe(25);
    expect(feeAt("chowk", 300)).toBe(15);
    expect(feeAt("chowk", 600)).toBe(0);
    expect(feeAt("nukkad", 298)).toBe(20);
    expect(feeAt("nukkad", 299)).toBe(0);
  });
});

describe("planDelivery", () => {
  const big = () => [line(idWhere(ALL), 600), line(idWhere(ALL), 450, { packs: 2, line_total: 900 }), line(idWhere(ALL), 520)];

  it("prices counted lines at each store plus its fee, and is deterministic", () => {
    const lines = [...big(), line(idWhere(ALL), 80, { counted: false, role: "pantry" })];
    const d = planDelivery(cartOf(lines), brief());
    expect(planDelivery(cartOf(lines), brief())).toEqual(d);
    for (const o of d.offers) {
      const items = lines.filter((l) => l.counted).reduce((s, l) => s + priceAt(o.store_id, l.product) * l.packs, 0);
      expect(o.items_inr).toBe(items);
      expect(o.fee_inr).toBe(feeAt(o.store_id, items));
      expect(o.total_inr).toBe(items + o.fee_inr);
      expect(o.missing).toEqual([]);
      expect(o.name).toBe(STORE_BY_ID.get(o.store_id)!.name);
    }
  });

  it("urgency now picks the fastest store and offers the saving", () => {
    const d = planDelivery(cartOf(big()), brief("now"));
    expect(d.chosen).toBe("gali4");
    expect(d.alternative).toBe("nukkad");
    const save = offer(d, "gali4").total_inr - offer(d, "nukkad").total_inr;
    expect(save).toBeGreaterThan(0);
    expect(d.decision).toBe(
      `Fastest: Gali No. 4 Store in 12 min for ₹${offer(d, "gali4").total_inr.toLocaleString("en-IN")}. Or save ₹${save.toLocaleString("en-IN")} with Nukkad Depot in 35 min.`,
    );
  });

  it("urgency later picks the cheapest and offers the faster one", () => {
    const d = planDelivery(cartOf(big()), brief("later"));
    expect(d.chosen).toBe("nukkad");
    for (const o of d.offers) expect(offer(d, "nukkad").total_inr).toBeLessThanOrEqual(o.total_inr);
    expect(d.decision).toMatch(/^Cheapest: Nukkad Depot in 35 min for ₹[\d,]+\. Or 12 min with Gali No\. 4 Store for ₹[\d,]+ more\.$/);
  });

  it("otherwise weighs ₹4 a minute: a small cart goes to the fast store, a big one to the cheaper", () => {
    const small = planDelivery(cartOf([line(idWhere(ALL), 120), line(idWhere(ALL), 90)]), brief());
    expect(small.chosen).toBe("gali4");
    const huge = planDelivery(cartOf([line(idWhere(ALL), 3000), line(idWhere(ALL), 2500)]), brief("today"));
    expect(huge.chosen).not.toBe("gali4");
    const score = (id: string) => optTotal(huge, id) + 4 * optEta(huge, id);
    for (const id of pool(huge)) expect(score(huge.chosen)).toBeLessThanOrEqual(score(id));
  });

  it("says so when the fastest is much dearer", () => {
    const d = planDelivery(cartOf([line(idWhere(ALL), 20)]), brief("now"));
    expect(d.chosen).toBe("gali4");
    const min = Math.min(...d.offers.map((o) => o.total_inr));
    expect(offer(d, "gali4").total_inr).toBeGreaterThan(min * 1.25);
    expect(d.decision).toMatch(/^Fastest: Gali No\. 4 Store in 12 min for ₹\d+, but pricier\./);
  });

  it("never picks a store missing items when one has everything", () => {
    const lines = [...big(), line(idWhere([false, true, true]), 300)];
    const d = planDelivery(cartOf(lines), brief("now"));
    expect(offer(d, "gali4").missing).toEqual([lines[3].product.name]);
    expect(d.chosen).toBe("chowk");
    expect(d.decision.startsWith("Fastest: Chowk Mart in 22 min")).toBe(true);
  });

  it("names the only store with everything", () => {
    const d = planDelivery(cartOf([line(idWhere([false, false, true]), 200), line(idWhere(ALL), 300)]), brief("now"));
    expect(d.chosen).toBe("nukkad");
    expect(d.alternative).toBeNull();
    expect(d.decision).toMatch(/^Only one with everything: Nukkad Depot in 35 min for ₹\d+\.$/);
  });

  it("splits across two stores when no single store has everything, and marks each line's store", () => {
    const lines = [line(idWhere([true, false, false]), 150), line(idWhere([false, false, true]), 250), line(idWhere(ALL), 400)];
    const cart = cartOf(lines);
    const { delivery: d, assign } = planDeliveryDetailed(cart, brief());
    expect(d.offers.every((o) => o.missing.length > 0)).toBe(true);
    expect(d.split).not.toBeNull();
    expect(d.split!.stores).toEqual(["gali4", "nukkad"]);
    expect(d.split!.eta_min).toBe(35);
    expect(d.chosen).toBe("split");
    expect(assign![lines[0].product.id]).toBe("gali4");
    expect(assign![lines[1].product.id]).toBe("nukkad");
    const applied = applyDelivery(cart, brief());
    expect(applied.lines.map((l) => l.store_id)).toEqual([assign![lines[0].product.id], assign![lines[1].product.id], assign![lines[2].product.id]]);
    expect(d.decision).toMatch(/^Only one with everything: Gali No\. 4 Store \+ Nukkad Depot in 35 min for ₹[\d,]+\.$/);
  });

  it("offers a split only when it saves at least max(₹60, 5%) on the best full store", () => {
    // Only the dear fast store has everything; the cheap one lacks one small thing.
    const lines = [line(idWhere([true, false, false]), 40), line(idWhere(ALL), 2500), line(idWhere(ALL), 2200)];
    const d = planDelivery(cartOf(lines), brief("later"));
    const fullBest = Math.min(...d.offers.filter((o) => !o.missing.length).map((o) => o.total_inr));
    expect(d.split).not.toBeNull();
    expect(fullBest - d.split!.total_inr).toBeGreaterThanOrEqual(Math.max(SPLIT_MIN_INR, SPLIT_MIN_SHARE * fullBest));
    expect(d.chosen).toBe("split");
    expect(planDelivery(cartOf(lines), brief("now")).chosen).toBe("gali4");
    // Everything everywhere: the price spread alone never pays for a second fee and a slower van.
    expect(planDelivery(cartOf(big()), brief("later")).split).toBeNull();
    // A small saving isn't worth it: the missing thing is cheap and so is the rest.
    const small = planDelivery(cartOf([line(idWhere([true, false, false]), 40), line(idWhere(ALL), 300)]), brief("later"));
    expect(small.split).toBeNull();
    expect(small.chosen).toBe("gali4");
  });

  it("keeps to the budget when an option fits, and says so", () => {
    const lines = big();
    const plain = planDelivery(cartOf(lines), brief("now"));
    const budget = offer(plain, "gali4").total_inr - 1;
    const d = planDelivery(cartOf(lines, budget), brief("now", budget));
    expect(d.chosen).toBe("chowk");
    expect(offer(d, "chowk").total_inr).toBeLessThanOrEqual(budget);
    expect(d.decision.startsWith(`Within ₹${budget.toLocaleString("en-IN")}: Chowk Mart in 22 min`)).toBe(true);
    // Nothing fits: still the fastest, no budget lead.
    const tight = planDelivery(cartOf(lines, 100), brief("now", 100));
    expect(tight.chosen).toBe("gali4");
    expect(tight.decision.startsWith("Fastest:")).toBe(true);
  });

  it("writes the same line in Hinglish and Hindi", () => {
    const d = planDelivery(cartOf(big()), brief("now"));
    const t = offer(d, "gali4").total_inr.toLocaleString("en-IN");
    const save = (offer(d, "gali4").total_inr - offer(d, "nukkad").total_inr).toLocaleString("en-IN");
    expect(decisionFor("en", d, brief("now"))).toBe(d.decision);
    expect(decisionFor("hinglish", d)).toBe(`Sabse jaldi: Gali No. 4 Store, 12 min mein ₹${t}. Ya Nukkad Depot se ₹${save} bachao, 35 min.`);
    expect(decisionFor("hi", d)).toBe(`सबसे जल्दी: गली नं. 4 स्टोर, 12 मिनट में ₹${t}। या नुक्कड़ डिपो से ₹${save} बचाइए, 35 मिनट।`);
  });
});

describe("applyDelivery", () => {
  it("sets delivery without touching products, packs, line totals or the cart total", () => {
    const lines = [line(idWhere(ALL), 500), line(idWhere(ALL), 300, { packs: 3, line_total: 900 }), line(idWhere(ALL), 60, { counted: false })];
    const cart = cartOf(lines);
    const before = structuredClone(cart);
    const out = applyDelivery(cart, brief("now"));
    expect(cart).toEqual(before); // not mutated
    expect(out.total).toBe(cart.total);
    expect(out.lines.map((l) => [l.product, l.packs, l.line_total])).toEqual(cart.lines.map((l) => [l.product, l.packs, l.line_total]));
    expect(out.delivery).toEqual(planDelivery(cart, brief("now")));
    expect(out.lines.every((l) => l.store_id === undefined)).toBe(true);
  });

  it("clears stale store ids, and leaves an empty cart without a delivery", () => {
    const stale = cartOf([line(idWhere(ALL), 500, { store_id: "nukkad" })]);
    expect(applyDelivery(stale, brief()).lines[0].store_id).toBeUndefined();
    const empty = applyDelivery({ ...cartOf([line(idWhere(ALL), 50, { counted: false })]), delivery: planDelivery(stale, brief()) }, brief());
    expect(empty.delivery).toBeUndefined();
  });
});

// ---------- Property test: random carts of real catalog products ----------

const inStock = catalog.filter((p) => p.in_stock);
const cartArb = fc
  .record({
    picks: fc.uniqueArray(fc.integer({ min: 0, max: inStock.length - 1 }), { minLength: 1, maxLength: 20 }),
    packs: fc.array(fc.integer({ min: 1, max: 5 }), { minLength: 20, maxLength: 20 }),
    counted: fc.array(fc.boolean(), { minLength: 20, maxLength: 20 }),
    urgency: fc.constantFrom(null, "now", "today", "later"),
    budget: fc.option(fc.integer({ min: 50, max: 15000 }), { nil: null }),
  })
  .map(({ picks, packs, counted, urgency, budget }) => {
    const lines = picks.map((i, k) => {
      const p = inStock[i];
      return line(p.id, p.price, {
        need_id: `n${k}`,
        packs: packs[k],
        line_total: p.price * packs[k],
        counted: k === 0 || counted[k],
        product: { id: p.id, name: p.name, brand: p.brand, category: p.category, sub_category: p.sub_category, pack_size: p.pack_size, unit: p.unit, pack_label: "", price: p.price, tags: p.tags },
      });
    });
    return { cart: cartOf(lines, budget), brief: brief(urgency, budget) };
  });

describe("delivery invariants (random carts, real catalog)", () => {
  it("always holds", () => {
    fc.assert(
      fc.property(cartArb, ({ cart, brief: b }) => {
        const d = planDelivery(cart, b);
        expect(planDelivery(cart, b)).toEqual(d);
        const countedLines = cart.lines.filter((l) => l.counted);
        for (const o of d.offers) {
          const here = countedLines.filter((l) => stocks(o.store_id, l.product.id));
          expect(o.items_inr).toBe(here.reduce((s, l) => s + priceAt(o.store_id, l.product) * l.packs, 0));
          expect(o.total_inr).toBe(o.items_inr + feeAt(o.store_id, o.items_inr));
          expect(o.missing.length).toBe(countedLines.length - here.length);
        }
        const full = d.offers.filter((o) => o.missing.length === 0);
        if (d.split) {
          if (full.length) {
            const best = Math.min(...full.map((o) => o.total_inr));
            expect(best - d.split.total_inr).toBeGreaterThanOrEqual(Math.max(SPLIT_MIN_INR, SPLIT_MIN_SHARE * best));
          }
          expect(d.split.stores.length).toBe(2);
          expect(d.split.eta_min).toBe(Math.max(...d.split.stores.map((s) => STORE_BY_ID.get(s)!.eta_min)));
        }
        // Never a store with gaps when some option has everything.
        if (full.length || d.split) expect(d.chosen === "split" || offer(d, d.chosen).missing.length === 0).toBe(true);
        const options = pool(d);
        expect(options).toContain(d.chosen);
        const fits = b.budget_inr == null ? [] : options.filter((id) => optTotal(d, id) <= b.budget_inr!);
        if (fits.length) expect(optTotal(d, d.chosen)).toBeLessThanOrEqual(b.budget_inr!);
        else if (b.urgency === "now") for (const id of options) expect(optEta(d, d.chosen)).toBeLessThanOrEqual(optEta(d, id));
        else if (b.urgency === "later") for (const id of options) expect(optTotal(d, d.chosen)).toBeLessThanOrEqual(optTotal(d, id));
        if (d.alternative) {
          expect(d.alternative).not.toBe(d.chosen);
          expect(options).toContain(d.alternative);
        }
        // One line, rupees en-IN style, same from decisionFor; Hinglish and Hindi too.
        expect(d.decision).toMatch(RUPEES_OK);
        expect(d.decision).not.toMatch(/\n/);
        expect(decisionFor("en", d, b)).toBe(d.decision);
        expect(decisionFor("hinglish", d, b)).toMatch(RUPEES_OK);
        expect(decisionFor("hi", d, b)).toMatch(/मिनट/);
        // Applying it changes nothing the solver guarantees.
        const out = applyDelivery(cart, b);
        expect(out.total).toBe(cart.total);
        expect(out.lines.map((l) => [l.need_id, l.product.id, l.packs, l.line_total, l.counted])).toEqual(
          cart.lines.map((l) => [l.need_id, l.product.id, l.packs, l.line_total, l.counted]),
        );
        for (const l of out.lines) {
          if (d.chosen === "split" && l.counted) {
            expect(d.split!.stores).toContain(l.store_id);
            expect(stocks(l.store_id!, l.product.id)).toBe(true);
          } else expect(l.store_id).toBeUndefined();
        }
      }),
      { numRuns: 1000 },
    );
  });
});
