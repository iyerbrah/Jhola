import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { catalog, catalogIndex } from "@/lib/catalog";
import { COVERS, essentialsCheck, missingNeeds } from "@/lib/cart/essentials";
import { capToServings, detectOccasion, occasionGuide, servings, suggestedRules, TEMPLATES } from "@/lib/cart/occasions";
import { solve } from "@/lib/cart/solve";
import { NeedSchema, OCCASIONS, type Cart, type Line, type Need, type Session } from "@/lib/cart/types";

/** The kinds in data/grocery.csv (the 5th column; quoted names may hold commas, so parse quotes). */
function csvKinds(): Set<string> {
  const csv = fs.readFileSync(path.join(__dirname, "../data/grocery.csv"), "utf8");
  const kinds = new Set<string>();
  for (const row of csv.split("\n").slice(1)) {
    if (!row.trim()) continue;
    const cells = row.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, ""));
    kinds.add(cells[4]);
  }
  return kinds;
}

let n = 0;
const line = (kind: string, name: string, o: Partial<Line> = {}): Line => {
  const id = `t${n++}`;
  return {
    need_id: id, also_for: [], group: "g", label: name, why: "", role: "core", counted: true, pinned: false,
    product: { id, name, brand: name.split(" ")[0], category: "snacks", sub_category: kind, pack_size: 1, unit: "pcs", pack_label: "1 pc", price: 10, tags: [] },
    packs: 1, line_total: 10, needed: null, per_person: false, picked: { kind, compared: [], rule: "" }, substitution: null,
    warnings: [], flagged: false, uncertain: false, ...o,
  };
};
const cart = (lines: Line[], o: Partial<Cart> = {}): Cart => ({ lines, total: 0, budget_inr: null, unmet: [], dropped: [], skipped: [], floor_inr: 0, ...o });
const need = (id: string, kind: string, o: Partial<Need> = {}): Need => ({ id, group: "g", label: kind, kind, amount: 1, unit: "pack", per_person: false, role: "core", ticked: true, count: null, prefer: null, why: "", confidence: "sure", ...o });

// Today's failing movie night: drinks of one flavour, no dips, ice or disposables.
const thinMovieNight = () =>
  cart([line("popcorn", "Act II Popcorn"), line("chips", "Appitas Pita Chips"), line("namkeen", "Haldiram's Aloo Bhujia"), line("soft_drink", "Sprite"), line("chocolate", "Dairy Milk")]);
const fullMovieNight = () =>
  cart([
    line("soft_drink", "Thums Up"), line("soft_drink", "Sprite"), line("chips", "Lay's Classic"), line("mayonnaise", "Wingreens Barbeque Mayo Dip & Spread"),
    line("ice", "Ice Cubes"), line("disposable_cups_plates", "BB Home Paper Cups - 150 ml"), line("disposable_cups_plates", "BB Home Paper Plates - 9 Inch"),
    line("tissues", "Premier Paper Napkins"),
  ]);

describe("detectOccasion", () => {
  it.each([
    ["Movie night for 10, ₹2,000, jaldi", "movie_night"],
    ["we're watching movies tonight, 6 friends", "movie_night"],
    ["aaj raat picture dekhenge, 8 log", "movie_night"],
    ["आज मूवी नाइट है, 10 लोग", "movie_night"],
    ["house party for 15 on saturday", "house_party"],
    ["kal doston ki party hai", "house_party"],
    ["पार्टी के लिए सामान", "house_party"],
    ["Satyanarayan puja at home on Sunday", "puja"],
    ["ghar pe pooja hai, 20 log", "puja"],
    ["कल घर में पूजा है", "puja"],
    ["4 guests staying over the weekend", "overnight_guests"],
    ["do mehmaan rukenge do din", "overnight_guests"],
    ["मेहमान रात रुकेंगे", "overnight_guests"],
    ["my son's 6th birthday, 12 kids", "kids_birthday"],
    ["bacchon ki party, 15 bacche", "kids_birthday"],
    ["बेटी का जन्मदिन है", "kids_birthday"],
  ] as const)("%s -> %s", (text, want) => expect(detectOccasion(text)).toBe(want));

  it("returns null for everyday shopping", () => {
    for (const t of ["paneer butter masala for 4", "weekly groceries under ₹1500", "do kilo pyaaz", "कटहल की सब्जी", "kathal 1 kg", "bathroom cleaning stuff"]) expect(detectOccasion(t)).toBeNull();
  });
});

describe("servings", () => {
  const byId = (ns: Need[]) => Object.fromEntries(ns.map((x) => [x.id, x]));

  it("counts kids apart: 10 adults and 6 adults + 4 kids get different amounts", () => {
    const adults = byId(servings("movie_night", 10, 0));
    const mixed = byId(servings("movie_night", 6, 4));
    // 500 ml a head in two flavours, each rounded up to 750 ml bottles: 2500 -> 3000; (1500 + 600) -> 2250.
    expect(adults.cola.amount).toBe(3000);
    expect(adults["thums-up"].amount).toBe(3000);
    expect(mixed.cola.amount).toBe(2250);
    expect(mixed.namkeen.amount).toBeLessThan(adults.namkeen.amount);
    // Head-count lines don't care who's a kid: 10 heads either way.
    expect(mixed.ice.amount).toBe(adults.ice.amount);
    expect(adults.ice).toMatchObject({ kind: "ice", unit: "g", amount: 2000 });
    expect(adults.cups).toMatchObject({ kind: "disposable_cups_plates", unit: "pcs", amount: 20, prefer: "cups" });
    expect(adults.plates.amount).toBe(10);
    expect(adults.tissues).toMatchObject({ unit: "pack", amount: 1 });
    expect(adults.dip.amount).toBe(2);
  });

  it("movie night has two drink flavours, dips, ice and disposables", () => {
    const kinds = servings("movie_night", 10).map((x) => `${x.kind}:${x.prefer ?? x.brand ?? ""}`);
    expect(kinds).toEqual(expect.arrayContaining(["soft_drink:coca-cola", "soft_drink:thums up", "mayonnaise:dip", "ice:", "disposable_cups_plates:cups", "disposable_cups_plates:plates", "tissues:napkins"]));
  });

  it("kid-only lines appear only with kids", () => {
    expect(servings("kids_birthday", 4, 0).map((x) => x.id)).not.toContain("juice");
    const party = byId(servings("kids_birthday", 2, 10));
    expect(party.juice.amount).toBe(1600); // 150 ml x 10 rounded to 200 ml
    expect(party.toffees.amount).toBe(2);
    expect(party.cake.amount).toBe(800); // 60 g x 12 = 720 -> 800
  });

  it("drops lines a diet rules out and suggests puja rules without forcing them", () => {
    expect(servings("overnight_guests", 4, 0, { diet: "veg" }).map((x) => x.id)).not.toContain("eggs");
    expect(servings("overnight_guests", 4, 0).map((x) => x.id)).toContain("eggs");
    expect(suggestedRules("puja").map((r) => r.value)).toEqual(["onion", "garlic"]);
    expect(TEMPLATES.puja.suggestedDiet).toBe("veg");
  });

  it("every need is valid, a fixed total, ticked, and within the shopping-list size", () => {
    for (const o of OCCASIONS)
      for (const [a, k] of [[1, 0], [10, 0], [6, 4], [0, 8], [40, 10]]) {
        const ns = servings(o, a, k);
        expect(ns.length).toBeGreaterThan(0);
        expect(ns.length).toBeLessThanOrEqual(16);
        expect(new Set(ns.map((x) => x.id)).size).toBe(ns.length);
        for (const x of ns) {
          expect(NeedSchema.parse(x)).toEqual(x);
          expect(x.per_person).toBe(false);
          expect(Number.isInteger(x.amount)).toBe(true);
        }
      }
  });

  it("every template and essential kind is a catalog kind", () => {
    const kinds = csvKinds();
    const pending = new Set<string>();
    const used = new Set([...Object.values(TEMPLATES).flatMap((t) => t.lines.map((l) => l.kind)), ...Object.values(COVERS).flatMap((c) => c.kinds)]);
    expect([...used].filter((k) => !kinds.has(k) && !pending.has(k))).toEqual([]);
  });
});

describe("occasionGuide", () => {
  it("is compact, names every occasion and carries the one-question rule", () => {
    const g = occasionGuide();
    expect(g.length).toBeLessThanOrEqual(1300);
    for (const o of OCCASIONS) expect(g).toContain(o);
    expect(g).toContain("Ask at most one question, only if the head count or budget is missing; otherwise build and state assumptions.");
  });
});

describe("essentialsCheck", () => {
  it("warns about today's thin movie night in the shopper's words", () => {
    const { check, missing } = essentialsCheck("movie_night", thinMovieNight(), []);
    expect(check).toEqual({ id: "occasion", status: "warn", label: "Missing for a movie night: a second drink, dips, ice, cups, plates, tissues" });
    expect(missing.map((m) => m.kind)).toEqual(["soft_drink", "mayonnaise", "ice", "disposable_cups_plates", "disposable_cups_plates", "tissues"]);
  });

  it("passes a full movie night", () => {
    expect(essentialsCheck("movie_night", fullMovieNight(), []).check).toEqual({ id: "occasion", status: "pass", label: "Party basics covered: drinks, dips, ice, cups, plates, tissues" });
  });

  it("doesn't count unticked lines, but respects what the shopper left out", () => {
    const c = fullMovieNight();
    const iceLine = c.lines.find((l) => l.product.sub_category === "ice")!;
    iceLine.counted = false;
    expect(essentialsCheck("movie_night", c, []).check.label).toBe("Missing for a movie night: ice");
    expect(essentialsCheck("movie_night", c, [need(iceLine.need_id, "ice", { label: "Ice", ticked: false })]).check.status).toBe("pass");
    const had = cart(c.lines.filter((l) => l !== iceLine), { skipped: [{ need_id: "ice", label: "Ice", rule: "Have ice", reason: "have" }] });
    expect(essentialsCheck("movie_night", had, [need("ice", "ice")]).check.status).toBe("pass");
  });

  it("checks each occasion for its own basics", () => {
    const puja = cart([line("agarbatti", "Cycle Three in One Agarbatti"), line("candles_matches", "Mangaldeep Camphor Tablets"), line("sweets", "Haldiram's Soan Papdi"), line("banana", "Fresho Banana")]);
    expect(essentialsCheck("puja", puja, []).check).toEqual({ id: "occasion", status: "pass", label: "Puja basics covered: agarbatti, camphor, sweets, fruit" });
    expect(essentialsCheck("overnight_guests", cart([line("bread", "Sandwich Bread"), line("tea", "Red Label Tea")]), []).check.label).toBe("Missing for overnight guests: toothbrushes, toothpaste, milk");
    // Matches can't stand in for birthday candles.
    expect(essentialsCheck("kids_birthday", cart([line("candles_matches", "Ship Safety Matches")]), []).missing.map((m) => m.label)).toContain("candles");
  });
});

describe("missingNeeds", () => {
  it("tops up the thin movie night with valid needs, adding the flavour it lacks", () => {
    const needs = [need("drinks", "soft_drink", { label: "Sprite", brand: "sprite" })];
    const add = missingNeeds("movie_night", thinMovieNight(), needs, 6, 4);
    for (const x of add) {
      expect(NeedSchema.parse(x)).toEqual(x);
      expect(x).toMatchObject({ ticked: true, confidence: "guess", per_person: false });
      expect(["core", "extra"]).toContain(x.role);
    }
    expect(add.map((x) => x.id)).toEqual(["cola", "dip", "ice", "cups", "plates", "tissues"]);
    expect(add.find((x) => x.id === "cola")!.amount).toBe(2250);
  });

  it("adds both flavours to a cart with no drinks, and nothing when the basics are covered", () => {
    expect(missingNeeds("movie_night", cart([]), [], 10).filter((x) => x.kind === "soft_drink").map((x) => x.id)).toEqual(["cola", "thums-up"]);
    expect(missingNeeds("movie_night", fullMovieNight(), [], 10)).toEqual([]);
  });

  it("never repeats a planned need, and keeps ids unique", () => {
    // The ice need is planned but the store can't fill it: no second ice need.
    const unmet = cart([], { unmet: [{ need_id: "ice", label: "Ice", reason: "unknown_kind", detail: "" }] });
    const add = missingNeeds("movie_night", unmet, [need("ice", "ice"), need("cups", "chips")], 10);
    expect(add.filter((x) => x.kind === "ice")).toEqual([]);
    expect(add.find((x) => x.prefer === "cups")!.id).toBe("cups-2");
  });

  const solveFor = (needs: Need[], people: number) =>
    solve(
      { brief: { summary: "", people, budget_inr: null, diet: null, quality: "balanced", rules: [], assumptions: [], plan: [] }, needs, pins: [], picks: {}, choices: {} } satisfies Session,
      { products: catalog, index: catalogIndex },
    );

  it("fills a real cart: servings solved against the catalogue bring two flavours, a dip, ice and napkins", () => {
    const needs = servings("movie_night", 10);
    const solved = solveFor(needs, 10);
    const of = (id: string) => solved.lines.find((l) => l.need_id === id)?.product;
    expect(of("cola")!.name).toBe("Coca-Cola");
    expect(of("thums-up")!.brand).toBe("Thums Up");
    expect(of("dip")!.name).toMatch(/dip/i);
    expect(of("tissues")!.name).toMatch(/napkin/i);
    expect(essentialsCheck("movie_night", solved, needs).missing.map((m) => m.label)).toEqual([]);
  });

  // preferScore leaves the kind's own name out, so "cups" can't land on a bowl just for being in disposable_cups_plates.
  it("puts cups on the cups line and plates on the plates line", () => {
    for (const o of ["movie_night", "house_party", "kids_birthday"] as const) {
      const needs = servings(o, 8, 2);
      const solved = solveFor(needs, 10);
      expect(solved.lines.find((l) => l.need_id === "cups")!.product.name).toMatch(/cup/i);
      expect(solved.lines.find((l) => l.need_id === "plates")!.product.name).toMatch(/plate/i);
      expect(essentialsCheck(o, solved, needs).missing.map((m) => m.label)).toEqual([]);
    }
  });
});

describe("capToServings", () => {
  const n = (extra: Partial<Need>): Need => ({
    id: "dip", group: "snacks", label: "Dip", kind: "mayonnaise", amount: 1, unit: "pack", per_person: true, role: "extra", ticked: true,
    count: null, prefer: "dip", why: "", confidence: "guess", ...extra,
  });
  it("a dip written per person for 10 becomes one per 5 people", () => {
    const [d] = capToServings("movie_night", [n({})], 10);
    expect(d).toMatchObject({ amount: 2, per_person: false });
  });
  it("leaves sane amounts, other kinds and other units alone", () => {
    const sane = n({ amount: 2, per_person: false });
    const chips = n({ id: "chips", kind: "chips", label: "Chips", prefer: null, amount: 60, unit: "g" });
    expect(capToServings("movie_night", [sane, chips], 10)).toEqual([sane, chips]);
  });
  it("caps napkins and ice too", () => {
    const out = capToServings("movie_night", [n({ id: "tissues", kind: "tissues", label: "Napkins", prefer: null }), n({ id: "ice", kind: "ice", label: "Ice", prefer: null, unit: "g", amount: 1000 })], 10);
    expect(out.map((x) => x.amount)).toEqual([1, 2000]);
  });
});
