import { describe, expect, it } from "vitest";
import { catalog, catalogIndex } from "@/lib/catalog";
import type { Need, Session } from "@/lib/cart/types";
import { solveSession } from "@/lib/chat/loop";
import { parseUsual, usualFrom } from "@/lib/chat/usual";

const ctx = { products: catalog, index: catalogIndex };
const need = (id: string, kind: string, o: Partial<Need> = {}): Need => ({ id, group: "g", label: kind, kind, amount: 1, unit: "pack", per_person: false, role: "core", ticked: true, count: null, prefer: null, why: "", confidence: "sure", ...o });
const session: Session = {
  brief: { summary: "Weekly basics", people: 2, budget_inr: null, diet: null, quality: "balanced", rules: [], assumptions: ["Assumed 2 people"], plan: ["milk 2 l"] },
  needs: [need("milk", "milk", { amount: 2000, unit: "ml" }), need("bread", "bread"), need("salt", "salt", { role: "pantry", ticked: false })],
  pins: [],
  picks: {},
  choices: {},
};

describe("my usual", () => {
  it("keeps only what was ordered, with the same products and packs, not marked as the shopper's picks, and builds the same cart again", () => {
    const first = solveSession(session, ctx);
    const u = usualFrom(first.session, first.cart)!;
    expect(u.items).toBe(2);
    expect(u.session.needs.map((n) => n.id)).toEqual(["milk", "bread"]);
    expect(u.session.brief.plan).toEqual([]);
    const again = solveSession(parseUsual(JSON.stringify(u))!.session, ctx);
    const pick = (c: typeof first.cart) => c.lines.filter((l) => l.counted).map((l) => [l.product.id, l.packs]);
    expect(pick(again.cart)).toEqual(pick(first.cart));
    expect(again.cart.total).toBe(first.cart.total);
    expect(again.cart.lines.some((l) => l.pinned)).toBe(false);
  });

  it("saves nothing for an empty cart and ignores a broken saved value", () => {
    const empty = solveSession({ ...session, needs: [] }, ctx);
    expect(usualFrom(empty.session, empty.cart)).toBeNull();
    expect(parseUsual("{oops")).toBeNull();
    expect(parseUsual(JSON.stringify({ total: 1, items: 1, saved_at: "x", session: { needs: "no" } }))).toBeNull();
  });
});
