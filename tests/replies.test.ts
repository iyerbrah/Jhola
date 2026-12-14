import { describe, expect, it } from "vitest";
import { diffCarts, type CartDiff } from "@/lib/cart/diff";
import type { Cart, Delivery, Line, Role } from "@/lib/cart/types";
import { budgetReply, codeReply, deliveryLine, inr, shortDiff } from "@/lib/chat/replies";

function line(id: string, name: string, price: number, o: { role?: Role; packs?: number; label?: string; counted?: boolean } = {}): Line {
  const packs = o.packs ?? 1;
  return {
    need_id: id,
    also_for: [],
    group: "party",
    label: o.label ?? name,
    why: "",
    role: o.role ?? "core",
    counted: o.counted ?? true,
    pinned: false,
    product: { id: `p-${id}-${name}`, name, brand: "", category: "snacks" as Line["product"]["category"], sub_category: id, pack_size: 1, unit: "pcs", pack_label: "1 pc", price, tags: [] },
    packs,
    line_total: price * packs,
    needed: null,
    per_person: false,
    picked: { kind: id, compared: [], rule: "" },
    substitution: null,
    warnings: [],
    flagged: false,
    uncertain: false,
  };
}

function cart(lines: Line[], o: Partial<Cart> = {}): Cart {
  return { lines, total: lines.reduce((s, l) => (l.counted ? s + l.line_total : s), 0), budget_inr: null, unmet: [], dropped: [], skipped: [], floor_inr: 0, ...o };
}

const empty = cart([]);
const party = cart([
  line("cola", "Coca-Cola 2 L", 100, { role: "main", label: "Coke", packs: 4 }),
  line("thumsup", "Thums Up 2 L", 100, { role: "main", label: "Thums Up", packs: 4 }),
  line("dip", "Salsa Dip", 150, { role: "core", label: "Dips", packs: 2 }),
  line("ice", "Ice Cubes", 60, { role: "core", label: "Ice", packs: 3 }),
  line("napkin", "Napkins", 40, { role: "extra", label: "Napkins" }),
]);
const T = party.total; // 400 + 400 + 300 + 180 + 40 = 1320

describe("first cart", () => {
  it("says how many things and the total, with the headline items", () => {
    expect(codeReply(true, empty, party, diffCarts(null, party), "en")).toBe(`Packed! 5 things for ₹1,320. Coke, Thums Up and Dips are in.`);
    expect(codeReply(true, empty, party, diffCarts(null, party), "hinglish")).toBe(`Jhola ready hai! 5 cheezein, ₹1,320. Coke, Thums Up aur Dips sab hai.`);
    expect(codeReply(true, empty, party, diffCarts(null, party), "hi")).toBe(`झोला तैयार है! 5 चीज़ें, ₹1,320। Coke, Thums Up और Dips सब है।`);
  });

  it("one item reads right", () => {
    const one = cart([line("milk", "Milk", 30, { role: "main", label: "Milk" })]);
    expect(codeReply(true, empty, one, diffCarts(null, one), "en")).toBe("Packed! 1 thing for ₹30. Milk is in.");
  });

  it("uncounted suggestions aren't counted or named", () => {
    const c = cart([...party.lines, line("chips", "Chips", 20, { role: "main", label: "Chips", counted: false })]);
    expect(codeReply(true, empty, c, diffCarts(null, c), "en")).toMatch(/^Packed! 5 things for ₹1,320\. Coke, Thums Up and Dips are in\.$/);
  });
});

describe("edits", () => {
  const without = cart(party.lines.filter((l) => l.need_id !== "dip"));
  const d = diffCarts(party, without);

  it("says what changed and both totals, before and after", () => {
    expect(codeReply(false, party, without, d, "en")).toBe("Salsa Dip out. Now ₹1,020 (was ₹1,320).");
    expect(codeReply(false, party, without, d, "hinglish")).toBe("Salsa Dip hata diya. Ab ₹1,020 (pehle ₹1,320).");
    expect(codeReply(false, party, without, d, "hi")).toBe("Salsa Dip हटाया। अब ₹1,020 (पहले ₹1,320)।");
  });

  it("pack changes and swaps keep their numbers", () => {
    const more = cart(party.lines.map((l) => (l.need_id === "ice" ? line("ice", "Ice Cubes", 60, { packs: 5 }) : l.need_id === "dip" ? line("dip", "Hummus", 150, { packs: 2 }) : l)));
    const r = codeReply(false, party, more, diffCarts(party, more), "en");
    expect(r).toBe("Hummus instead of Salsa Dip, 5 × Ice Cubes (was 3). Now ₹1,440 (was ₹1,320).");
  });

  it("an edit that left the total alone says so", () => {
    const swap = cart(party.lines.map((l) => (l.need_id === "dip" ? line("dip", "Hummus", 150, { packs: 2 }) : l)));
    expect(codeReply(false, party, swap, diffCarts(party, swap), "en")).toBe("Hummus instead of Salsa Dip. Still ₹1,320.");
  });

  it("nothing changed: the cart already fits", () => {
    expect(codeReply(false, party, party, diffCarts(party, party), "en")).toBe("Noted. The cart already fits: ₹1,320.");
  });

  it("more than three changes are summed up", () => {
    const d4: CartDiff = { added: ["A", "B", "C", "D", "E"].map((name) => ({ product_id: name, name, packs: 1 })), removed: [], swapped: [], packs: [], total_before: 0, total_after: 0 };
    expect(shortDiff(d4, "en")).toBe("A in, B in, C in, +2 more");
    expect(shortDiff(d4, "hinglish")).toBe("A daal diya, B daal diya, C daal diya, aur 2 badlaav");
  });

  it("never the old lab-report form", () => {
    for (const lang of ["en", "hinglish", "hi"] as const) expect(codeReply(false, party, without, d, lang)).not.toMatch(/Done:|→/);
  });
});

describe("delivery", () => {
  const delivery: Delivery = {
    offers: [
      { store_id: "a", name: "Gali No. 4 Store", eta_min: 12, items_inr: 1320, fee_inr: 30, total_inr: 1350, missing: [] },
      { store_id: "b", name: "Chowk Mart", eta_min: 35, items_inr: 1160, fee_inr: 30, total_inr: 1190, missing: [] },
    ],
    split: null,
    chosen: "a",
    alternative: "b",
    decision: "Fastest: Gali No. 4 Store in 12 min for ₹1,350. Or save ₹160 with Chowk Mart in 35 min.",
  };
  const withD = { ...party, delivery };

  it("English appends the planner's decision line", () => {
    expect(codeReply(true, empty, withD, diffCarts(null, withD), "en")).toBe(`Packed! 5 things for ₹1,320. Coke, Thums Up and Dips are in. ${delivery.decision}`);
  });

  it("Hinglish and Hindi build their own from the offers", () => {
    expect(deliveryLine(delivery, "hinglish")).toBe("Gali No. 4 Store se 12 min mein, ₹1,350. Ya Chowk Mart se ₹160 bachao, 35 min.");
    expect(deliveryLine(delivery, "hi")).toBe("Gali No. 4 Store से 12 मिनट में, ₹1,350। या Chowk Mart से ₹160 बचाइए, 35 मिनट।");
    const slow = { ...delivery, chosen: "b", alternative: "a" };
    expect(deliveryLine(slow, "hinglish")).toBe("Chowk Mart se 35 min mein, ₹1,190. Jaldi chahiye? Gali No. 4 Store 12 min mein, ₹160 zyada.");
  });

  it("a split names both stores", () => {
    const split = { ...delivery, split: { stores: ["a", "b"], eta_min: 35, total_inr: 1250 }, chosen: "split", alternative: null };
    expect(deliveryLine(split, "hinglish")).toBe("Gali No. 4 Store + Chowk Mart se 35 min mein, ₹1,250.");
  });

  it("no delivery, no line", () => {
    expect(deliveryLine(undefined, "en")).toBe("");
  });
});

describe("budget replies", () => {
  const v = { b: 1500, A: 1940, total: 1760, F: 1720 };

  it("over: the budget, the lowest it can go, and before and after", () => {
    const r = budgetReply("over", v, "en");
    for (const n of [1500, 1940, 1760, 1720]) expect(r).toContain(inr(n));
    expect(r).toMatch(/lowest is ₹1,720/);
    for (const lang of ["hinglish", "hi"] as const) for (const n of [1500, 1940, 1760, 1720]) expect(budgetReply("over", v, lang)).toContain(inr(n));
  });

  it("kept, in the sample's words", () => {
    expect(budgetReply("kept", { b: 300, A: 412, total: 284, F: 200 }, "hinglish")).toBe("Ho gaya, ₹300 ke andar: ab ₹284 (pehle ₹412).");
    expect(budgetReply("kept", { b: 300, A: 412, total: 284, F: 200 }, "en")).toBe("Done, inside ₹300: now ₹284 (was ₹412).");
  });

  it("fits, cheaper and floor keep their amounts", () => {
    expect(budgetReply("fits", { b: 5000, A: 612, total: 612, F: 400 }, "en")).toBe("Budget ₹5,000, noted. The cart already fits: ₹612.");
    expect(budgetReply("fits", { b: 5000, A: 612, total: 612, F: 400 }, "hinglish")).toMatch(/^Ho gaya.*₹5,000.*₹612/);
    expect(budgetReply("cheaper", { b: null, A: 612, total: 540, F: 400 }, "en")).toBe("Cheaper picks in: now ₹540 (was ₹612).");
    expect(budgetReply("floor", { b: null, A: 420, total: 420, F: 400 }, "en")).toMatch(/₹420 \(lowest ₹400\)/);
  });

  it("one rupee format: Indian grouping, no decimals", () => {
    expect(inr(123456)).toBe("₹1,23,456");
    expect(inr(1939.6)).toBe("₹1,940");
  });
});

it("the cart total in the tests adds up", () => expect(T).toBe(1320));
