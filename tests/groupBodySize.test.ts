import { describe, expect, it } from "vitest";
import { catalog, catalogIndex } from "@/lib/catalog";
import { servings } from "@/lib/cart/occasions";
import { solve } from "@/lib/cart/solve";
import { MAX_BODY_BYTES } from "@/lib/chat/api";
import type { Session } from "@/lib/cart/types";

describe("group link request size", () => {
  it("a movie night for 10 makes a link from its session well inside the request cap", () => {
    const brief: Session["brief"] = { summary: "Movie night for 10", people: 10, budget_inr: 2000, diet: null, quality: "balanced", rules: [], assumptions: [], plan: [], occasion: "movie_night", urgency: "now" };
    const session = { brief, needs: servings("movie_night", 10), pins: [], picks: {}, choices: {} } as unknown as Session;
    const cart = solve(session, { products: catalog, index: catalogIndex });
    expect(cart.lines.length).toBeGreaterThan(5);
    expect(JSON.stringify({ session }).length).toBeLessThan(MAX_BODY_BYTES / 2);
  });
});
