import { describe, expect, it } from "vitest";
import { catalog, catalogIndex } from "@/lib/catalog";
import { servings } from "@/lib/cart/occasions";
import { solve } from "@/lib/cart/solve";
import { applyDelivery } from "@/lib/cart/delivery";
import { diffCarts } from "@/lib/cart/diff";
import { payableOf, type Cart, type Session } from "@/lib/cart/types";
import { codeReply } from "@/lib/chat/replies";
import { amountsIn } from "@/lib/chat/tools";

const brief: Session["brief"] = { summary: "", people: 10, budget_inr: 2000, diet: null, quality: "balanced", rules: [], assumptions: [], plan: [], urgency: "now" };
const build = (needs: Session["needs"]): Cart => applyDelivery(solve({ brief, needs, pins: [], picks: {}, choices: {} }, { products: catalog, index: catalogIndex }), brief);

/** Every amount the cart and its delivery card can show: what you pay, each store's total, each saving against it. */
function shown(cart: Cart): Set<number> {
  const pay = payableOf(cart);
  const totals = [pay, ...(cart.delivery?.offers.map((o) => o.total_inr) ?? []), ...(cart.delivery?.split ? [cart.delivery.split.total_inr] : [])];
  return new Set([...totals, ...totals.map((t) => Math.abs(t - pay))]);
}

describe("reply numbers come from the cart", () => {
  const needs = servings("movie_night", 10);
  const cart = build(needs);
  const counted = cart.lines.filter((l) => l.counted).length;

  it.each(["en", "hinglish", "hi"] as const)("a first cart's reply quotes only what the cart shows (%s)", (lang) => {
    const reply = codeReply(true, { ...cart, lines: [], total: 0, delivery: undefined }, cart, diffCarts(null, cart), lang);
    expect(cart.delivery).toBeTruthy();
    expect(reply).toContain(`₹${payableOf(cart).toLocaleString("en-IN")}`);
    expect(reply).toMatch(new RegExp(`\\b${counted}\\b`));
    for (const n of amountsIn(reply)) expect(shown(cart).has(n)).toBe(true);
  });

  it("an edit's now/was are what the shopper pays before and after", () => {
    const fewer = build(needs.filter((n) => n.id !== "popcorn"));
    const reply = codeReply(false, cart, fewer, diffCarts(cart, fewer), "en");
    expect(reply).toContain(`Now ₹${payableOf(fewer).toLocaleString("en-IN")} (was ₹${payableOf(cart).toLocaleString("en-IN")})`);
    for (const n of amountsIn(reply)) expect(shown(fewer).has(n) || n === payableOf(cart)).toBe(true);
  });

  it("the change list's totals are the payable ones", () => {
    const fewer = build(needs.filter((n) => n.id !== "popcorn"));
    const d = diffCarts(cart, fewer);
    expect([d.total_before, d.total_after]).toEqual([payableOf(cart), payableOf(fewer)]);
  });
});
