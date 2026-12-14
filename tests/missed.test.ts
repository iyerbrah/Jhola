import { describe, expect, it } from "vitest";
import { catalog, catalogIndex } from "@/lib/catalog";
import { GOES_WITH, missedFor } from "@/lib/cart/missed";
import { solve } from "@/lib/cart/solve";
import type { Need, Session } from "@/lib/cart/types";
import { solveSession } from "@/lib/chat/loop";
import { applyAction } from "@/lib/chat/session";

const ctx = { products: catalog, index: catalogIndex };
const need = (id: string, kind: string, o: Partial<Need> = {}): Need => ({ id, group: "g", label: kind, kind, amount: 1, unit: "pack", per_person: false, role: "core", ticked: true, count: null, prefer: null, why: "", confidence: "sure", ...o });
const session = (needs: Need[], brief: Partial<Session["brief"]> = {}): Session => ({
  brief: { summary: "", people: 2, budget_inr: null, diet: null, quality: "balanced", rules: [], assumptions: [], plan: [], ...brief },
  needs,
  pins: [],
  picks: {},
  choices: {},
});

describe("You might have missed", () => {
  it("names only kinds the catalogue has", () => {
    const kinds = new Set(catalog.map((p) => p.sub_category));
    const unknown = Object.entries(GOES_WITH).flatMap(([k, vs]) => [k, ...vs]).filter((k) => !kinds.has(k));
    expect(unknown).toEqual([]);
  });

  it("suggests what goes with the cart, never what's already in it, in stock and one per kind", () => {
    const s = session([need("bread", "bread"), need("butter", "butter")]);
    const m = missedFor(s, solve(s, ctx), catalog);
    expect(m.map((x) => x.kind)).toEqual(["jam", "eggs", "cheese"]);
    expect(m.every((x) => catalogIndex.get(x.product.id)?.in_stock)).toBe(true);
    expect(m[0].why).toBe("goes with bread");
  });

  it("keeps add-ons small next to the cart", () => {
    const s = session([need("atta", "atta")]);
    const cart = solve(s, ctx);
    for (const x of missedFor(s, cart, catalog)) expect(x.product.price).toBeLessThanOrEqual(Math.max(200, cart.total / 5));
  });

  it("respects the diet and allergies", () => {
    const veg = session([need("bread", "bread")], { diet: "vegan" });
    const m = missedFor(veg, solve(veg, ctx), catalog);
    expect(m.map((x) => x.kind)).not.toContain("eggs");
    for (const x of m) expect(catalogIndex.get(x.product.id)?.tags).toContain("vegan");
    const nodairy = session([need("pasta", "pasta")], { avoid: ["dairy"] });
    for (const x of missedFor(nodairy, solve(nodairy, ctx), catalog)) expect(catalogIndex.get(x.product.id)?.contains ?? []).not.toContain("dairy");
  });

  it("comes with every solved cart, and one tap adds it as a pinned pack", () => {
    const s = session([need("pasta", "pasta")]);
    const solved = solveSession(s, ctx);
    const first = solved.cart.missed![0];
    expect(first.kind).toBe("pasta_sauce");
    const next = applyAction(solved.session, { type: "add_product", product_id: first.product.id }, catalogIndex);
    if (typeof next === "string") throw new Error(next);
    const after = solveSession(next, ctx);
    expect(after.cart.lines.find((l) => l.product.id === first.product.id)).toMatchObject({ counted: true, packs: 1, pinned: true });
    expect(after.cart.missed!.map((x) => x.kind)).not.toContain("pasta_sauce");
    expect(applyAction(next, { type: "add_product", product_id: first.product.id }, catalogIndex)).toMatch(/already/);
  });
});
