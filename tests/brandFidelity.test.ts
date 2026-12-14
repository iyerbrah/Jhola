/**
 * Brand fidelity and group-cart needs on the real catalogue: a named brand is a hard pick within its kind,
 * "sprite ki jagah coke aur thums up" swaps one brand for two, and a member's diet binds their needs only.
 */
import { describe, expect, it } from "vitest";
import { catalog, catalogIndex } from "@/lib/catalog";
import { createMemorySearch } from "@/lib/search";
import { brandMatches, headcount, needBrand, solve } from "@/lib/cart/solve";
import { namesWord } from "@/lib/cart/quality";
import type { Need, Session } from "@/lib/cart/types";
import { fitsDiet } from "@/lib/requirements";
import { emptySession } from "@/lib/chat/session";
import { addNeed, brief, build, needs, setup, step, toolResults } from "./chatHarness";

const ctx = { products: catalog, index: catalogIndex };
const real = { products: catalog, index: catalogIndex, search: createMemorySearch(catalog), kinds: new Set(catalog.filter((p) => p.in_stock).map((p) => p.sub_category)) };

const need = (id: string, kind: string, amount: number, unit: Need["unit"], o: Partial<Need> = {}): Need => ({
  id,
  group: "party",
  label: id,
  kind,
  amount,
  unit,
  per_person: false,
  role: "core",
  ticked: true,
  count: null,
  prefer: null,
  why: "",
  confidence: "sure",
  ...o,
});
const session = (ns: Need[], b: Partial<Session["brief"]> = {}): Session => ({ ...emptySession(), brief: { ...emptySession().brief, people: 4, ...b }, needs: ns });
const brandOf = (cart: ReturnType<typeof solve>, id: string) => cart.lines.find((l) => l.need_id === id || l.also_for.includes(id))?.product.brand;

describe("brands in the catalogue", () => {
  it("stocks Coca-Cola and Thums Up, and each soft drink carries only its own brand words", () => {
    const drinks = catalog.filter((p) => p.sub_category === "soft_drink");
    expect(drinks.some((p) => p.brand === "Coca-Cola" && p.in_stock)).toBe(true);
    expect(drinks.some((p) => p.brand === "Thums Up" && p.in_stock)).toBe(true);
    for (const p of drinks.filter((d) => d.brand !== "Coca-Cola")) expect(p.search_terms ?? []).not.toContain("coke");
    for (const p of drinks.filter((d) => d.brand !== "Pepsi")) expect(p.search_terms ?? []).not.toContain("pepsi");
    for (const p of catalog.filter((d) => d.sub_category === "noodles" && !/maggi/i.test(d.brand))) expect(p.search_terms ?? []).not.toContain("maggi");
    for (const p of catalog.filter((d) => d.sub_category === "chips" && d.brand !== "Lay's")) expect(p.search_terms ?? []).not.toContain("lays");
  });

  it("search finds the brand a shopper names first", async () => {
    const search = createMemorySearch(catalog);
    expect((await search.search({ text: "coke" }))[0].brand).toBe("Coca-Cola");
    expect((await search.search({ text: "thums up" }))[0].brand).toBe("Thums Up");
    expect((await search.search({ text: "lays" }))[0].brand).toBe("Lay's");
    expect((await search.search({ text: "barf" }))[0].sub_category).toBe("ice");
    expect((await search.search({ text: "dip" }))[0].sub_category).toBe("dips_dressings");
    expect((await search.search({ text: "paper cups" }))[0].sub_category).toBe("disposable_cups_plates");
    expect((await search.search({ text: "napkins" }))[0].sub_category).toBe("tissues");
  });

  it("namesWord reads a hyphen as a space: coca-cola names Coca-Cola", () => {
    expect(namesWord("Coca-Cola Coca-Cola", "coca-cola")).toBe(true);
    expect(namesWord("Coca-Cola", "coca cola")).toBe(true);
    expect(namesWord("Thums Up", "thums-up")).toBe(true);
    expect(namesWord("Pepsi", "coca-cola")).toBe(false);
  });

  it("matches brands the way shoppers say them", () => {
    const coke = catalog.find((p) => p.brand === "Coca-Cola" && p.name === "Coca-Cola")!;
    const thums = catalog.find((p) => p.brand === "Thums Up")!;
    expect(brandMatches(coke, "coke")).toBe(true);
    expect(brandMatches(coke, "Coca-Cola")).toBe(true);
    expect(brandMatches(thums, "thumbs up")).toBe(true);
    expect(brandMatches(thums, "coke")).toBe(false);
    const drinks = catalog.filter((p) => p.sub_category === "soft_drink");
    expect(needBrand({ brand: null, label: "Coke", prefer: null }, drinks)).toBe("coke");
    expect(needBrand({ brand: null, label: "Cold drink", prefer: null }, drinks)).toBeNull();
  });
});

describe("the solver keeps a named brand", () => {
  it("fills coke with Coca-Cola and thums up with Thums Up: two lines, two brands", () => {
    const cart = solve(session([need("coke", "soft_drink", 750, "ml", { brand: "coke", label: "Coke" }), need("thums-up", "soft_drink", 750, "ml", { brand: "thums up", label: "Thums Up" })]), ctx);
    expect(brandOf(cart, "coke")).toBe("Coca-Cola");
    expect(brandOf(cart, "thums-up")).toBe("Thums Up");
    expect(cart.lines.filter((l) => l.product.sub_category === "soft_drink")).toHaveLength(2);
    // Plain Coke, not Diet Coke or Coke Zero, unless asked.
    expect(cart.lines.find((l) => l.need_id === "coke")!.product.name).toBe("Coca-Cola");
  });

  it("reads the brand from the label when the agent leaves brand empty", () => {
    const cart = solve(session([need("coke", "soft_drink", 750, "ml", { label: "Coke" }), need("maggi", "noodles", 4, "pcs", { label: "Maggi noodles" })]), ctx);
    expect(brandOf(cart, "coke")).toBe("Coca-Cola");
    expect(brandOf(cart, "maggi")?.toLowerCase()).toBe("maggi");
  });

  it("a brand never beats a rule or the diet", () => {
    const cart = solve(session([need("coke", "soft_drink", 750, "ml", { brand: "coke" })], { rules: [{ kind: "exclude_brand", value: "coca-cola", label: "No Coca-Cola" }] }), ctx);
    const l = cart.lines.find((x) => x.need_id === "coke")!;
    expect(l.product.brand).not.toBe("Coca-Cola");
    expect(l.warnings.join(" ")).toMatch(/no coke/i);
  });

  it("stands in for a sold-out brand and says so", () => {
    const products = catalog.map((p) => (p.brand === "Thums Up" ? { ...p, in_stock: false } : p));
    const cart = solve(session([need("thums-up", "soft_drink", 750, "ml", { brand: "thums up" })]), { products, index: new Map(products.map((p) => [p.id, p])) });
    const l = cart.lines.find((x) => x.need_id === "thums-up")!;
    expect(l.product.brand).not.toBe("Thums Up");
    expect(l.warnings.join(" ")).toMatch(/out of stock/i);
    expect(l.substitution?.wanted.brand).toBe("Thums Up");
  });
});

describe("group-cart needs", () => {
  it("a member's diet binds their needs only, and the line says who it's for", () => {
    const cart = solve(
      session([need("chips", "chips", 2, "pack", { for: "Priya", diet: "vegan", label: "Chips" }), need("host-chips", "chips", 2, "pack", { label: "Cheese nachos", prefer: "cheese" })]),
      ctx,
    );
    const mine = cart.lines.find((l) => l.need_id === "chips")!;
    expect(fitsDiet(catalogIndex.get(mine.product.id)!, "vegan")).toBe(true);
    expect(mine.for).toBe("Priya");
    const host = cart.lines.find((l) => l.need_id === "host-chips")!;
    expect(host.for).toBeUndefined();
  });

  it("counts kids as half a person for food, everyone for non-food", () => {
    expect(headcount({ people: 18, kids: 12 }, true)).toBe(12);
    expect(headcount({ people: 18, kids: 12 }, false)).toBe(18);
    expect(headcount({ people: 4, kids: null }, true)).toBe(4);
    const cart = solve(session([need("chips", "chips", 50, "g", { per_person: true })], { people: 18, kids: 12 }), ctx);
    expect(cart.lines[0].needed).toEqual({ amount: 600, unit: "g" });
  });
});

describe("the agent swaps brands (scripted model)", () => {
  const sprite = addNeed("sprite", "soft_drink", 750, "ml", { label: "Sprite", brand: "sprite", per_person: false, group: "drinks" });
  const first = () => brief({ summary: "Movie night drinks", people: null, needs: [sprite], done: true });

  it("'sprite ki jagah coke aur thums up daal do' ends with one Coke line and one Thums Up line, no Sprite", async () => {
    const one = setup([step(["update_cart", first()])], real);
    const t1 = await one.turn("sprite for movie night");
    expect(t1.cart.lines.map((l) => l.product.brand)).toEqual(["Sprite"]);

    const two = setup(
      [
        step([
          "update_cart",
          needs({
            remove: ["sprite"],
            add: [
              addNeed("coke", "soft_drink", 750, "ml", { label: "Coke", brand: "coke", per_person: false, group: "drinks" }),
              addNeed("thums-up", "soft_drink", 750, "ml", { label: "Thums Up", brand: "thums up", per_person: false, group: "drinks" }),
            ],
            done: true,
          }),
        ]),
      ],
      real,
    );
    const t2 = await two.turn("sprite ki jagah coke aur thums up daal do", t1.session);
    const brands = t2.cart.lines.map((l) => l.product.brand).sort();
    expect(brands).toEqual(["Coca-Cola", "Thums Up"]);
  });

  it("keeps the swap right when the model reuses the old id and forgets the brand field", async () => {
    const one = setup([step(["update_cart", first()])], real);
    const t1 = await one.turn("sprite for movie night");
    // The model rewrites the sprite need as Coke (no brand field) and adds Thums Up.
    const two = setup(
      [
        step([
          "update_cart",
          needs({
            add: [
              addNeed("sprite", "soft_drink", 750, "ml", { label: "Coke", per_person: false, group: "drinks" }),
              addNeed("thums-up", "soft_drink", 750, "ml", { label: "Thums Up", per_person: false, group: "drinks" }),
            ],
            done: true,
          }),
        ]),
      ],
      real,
    );
    const t2 = await two.turn("sprite ki jagah coke aur thums up daal do", t1.session);
    expect(t2.cart.lines.map((l) => l.product.brand).sort()).toEqual(["Coca-Cola", "Thums Up"]);
  });

  it("a [From Name] wish becomes that member's need; their diet never becomes the host's", async () => {
    const one = setup([step(["update_cart", brief({ summary: "Movie night for 4", people: null, needs: [sprite], done: true })])], real);
    const t1 = await one.turn("movie night for 4");
    const two = setup(
      [
        step([
          "update_cart",
          { ...needs({ add: [addNeed("priya-chips", "chips", 2, "pack", { label: "Chips", per_person: false, diet: "vegan", group: "snacks" })], done: true }), diet: "vegan" },
        ]),
        step(["update_cart", needs({ add: [addNeed("priya-chips", "chips", 2, "pack", { label: "Chips", per_person: false, diet: "vegan", group: "snacks" })], done: true })]),
        step(["finish", { reply: "Added vegan chips for Priya." }]),
      ],
      real,
    );
    const t2 = await two.turn("[From Priya] I'm vegan, chips only", t1.session);
    expect(t2.session.brief.diet).toBeNull();
    const n = t2.session.needs.find((x) => x.id === "priya-chips")!;
    expect(n.for).toBe("Priya");
    expect(n.diet).toBe("vegan");
    const l = t2.cart.lines.find((x) => x.need_id === "priya-chips")!;
    expect(fitsDiet(catalogIndex.get(l.product.id)!, "vegan")).toBe(true);
    expect(l.for).toBe("Priya");
  });

  it("sets urgency, kids and occasion from the brief tool", async () => {
    const one = setup([step(["update_cart", brief({ summary: "Kids' birthday", people: 18, kids: 12, occasion: "kids_birthday", urgency: null, needs: [], done: true })])], real);
    const t1 = await one.turn("kids birthday 12 kids 6 adults, abhi chahiye");
    expect(t1.session.brief.kids).toBe(12);
    expect(t1.session.brief.occasion).toBe("kids_birthday");
    expect(t1.session.brief.urgency).toBe("now");
  });

  it("a first movie-night build gets the essentials the plan left out, with a delivery plan, in one model call", async () => {
    const chips = addNeed("chips", "chips", 60, "g", { label: "Chips", per_person: true, group: "snacks" });
    const { turn, model } = setup([step(["update_cart", brief({ summary: "Movie night for 6", people: 6, occasion: "movie_night", needs: [chips], done: true })])], real);
    const r = await turn("movie night for 6");
    expect(model.sent).toHaveLength(1);
    const kinds = r.cart.lines.map((l) => l.product.sub_category);
    expect(kinds).toEqual(expect.arrayContaining(["chips", "ice", "disposable_cups_plates", "tissues", "soft_drink"]));
    expect(r.cart.delivery?.offers.length).toBeGreaterThan(0);
    expect(r.checks.find((c) => c.id === "occasion")?.status).toBe("pass");
  });

  it("a first build that leaves most of a stated budget unused steps quality up, within the budget", async () => {
    const fill = needs({ add: [addNeed("pasta", "pasta", 200, "g", { role: "main", prefer: "penne" }), addNeed("cheese", "cheese", 60, "g")], done: true });
    const { turn, model } = setup([step(["update_cart", build({ budget_inr: 600 })]), step(["update_cart", fill])], real);
    const r = await turn("pasta night for 4, vegetarian, around ₹600");
    // Still under 70% after the quality step, so the agent was asked once to fill it, and its fill ended the turn.
    expect(model.sent).toHaveLength(2);
    expect(toolResults(model.sent[1]).join(" ")).toMatch(/fill it toward 80-95%/);
    const plain = setup([step(["update_cart", build({ budget_inr: null })])], real);
    const p = await plain.turn("pasta night for 4, vegetarian");
    expect(r.cart.total).toBeLessThanOrEqual(600);
    if (p.cart.total < 600 * 0.6) {
      expect(r.session.brief.quality).toBe("premium");
      expect(r.cart.total).toBeGreaterThan(p.cart.total);
    }
  });
});
