import { describe, expect, it } from "vitest";
import { catalog, catalogIndex } from "@/lib/catalog";
import { solve } from "@/lib/cart/solve";
import type { Need, Session } from "@/lib/cart/types";

const need = (id: string, extra: Partial<Need> = {}): Need => ({
  id, group: "snacks", label: "Chips", kind: "chips", amount: 120, unit: "g", per_person: false, role: "core", ticked: true,
  count: null, prefer: null, why: "for the movie", confidence: "sure", ...extra,
});

describe("group cart lines that share a product", () => {
  it("keep the friend's name when their wish lands on the host's line", () => {
    const s: Session = {
      brief: { summary: "", people: 4, budget_inr: null, diet: null, quality: "balanced", rules: [], assumptions: [], plan: [] },
      needs: [need("chips"), need("priya-chips", { label: "Chips for Priya", for: "Priya", diet: "vegan" })],
      pins: [], picks: {}, choices: {},
    };
    const cart = solve(s, { products: catalog, index: catalogIndex });
    const shared = cart.lines.find((l) => l.also_for.includes("priya-chips") || l.need_id === "priya-chips")!;
    expect(shared).toBeTruthy();
    expect(shared.for).toMatch(/Priya/);
    expect(shared.product.tags).toContain("vegan");
  });
});
