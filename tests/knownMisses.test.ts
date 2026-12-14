/**
 * The misses the 14 Dec full eval published, each as a scripted turn on the real catalogue: the model's
 * calls are fixed, so these test what code does with them (no model, no cost).
 */
import { describe, expect, it } from "vitest";
import { catalog, catalogIndex } from "@/lib/catalog";
import { createMemorySearch } from "@/lib/search";
import { runChatTurn, solveSession, type ChatDeps } from "@/lib/chat/loop";
import { keepWeight } from "@/lib/chat/tools";
import { notSoldIn, notSoldNote } from "@/lib/cart/notes";
import { readyToOrder } from "@/lib/cart/ready";
import { emptySession, parseSession } from "@/lib/chat/session";
import { SESSIONS } from "@/evals/chatScenarios";
import type { Session } from "@/lib/cart/types";
import { addNeed, brief, needs, scripted, step } from "./chatHarness";

const kinds = new Set(catalog.filter((p) => p.in_stock).map((p) => p.sub_category));
const search = createMemorySearch(catalog);

function start(name: string): Session {
  const parsed = parseSession(SESSIONS[name]);
  if (!parsed.ok) throw new Error(parsed.error);
  return solveSession(parsed.session, { products: catalog, index: catalogIndex }).session;
}

function turn(message: string, session: Session, script: ReturnType<typeof step>[]) {
  const deps: ChatDeps = { model: scripted(script), products: catalog, index: catalogIndex, search, kinds, log: () => {}, limits: { maxOffers: 0 } };
  return runChatTurn({ session, message, history: [] }, deps);
}

describe("'make it vegan' on a breakfast cart (f-change-vegan)", () => {
  it("swaps the eggs for about the same weight of tofu and applies the diet, without asking first", async () => {
    const r = await turn("make it vegan", start("breakfast"), [
      step([
        "update_cart",
        {
          ...needs({
            add: [
              addNeed("eggs", "tofu", 3, "pcs", { group: "breakfast", label: "Tofu", why: "instead of eggs" }),
              addNeed("milk", "plant_milk", 250, "ml", { group: "breakfast", label: "Soy milk", why: "to drink" }),
            ],
            remove: ["butter"],
            done: true,
          }),
          diet: "vegan",
        },
      ]),
    ]);
    expect(r.status).toBe("done");
    const tofu = r.cart.lines.find((l) => l.need_id === "eggs")!;
    expect(tofu.product.sub_category).toBe("tofu");
    // 3 eggs a person for 2 is about 330 g of tofu, not six packs.
    expect(tofu.packs * tofu.product.pack_size).toBeLessThanOrEqual(400);
    expect(r.checks.find((c) => c.id === "diet")?.status).toBe("pass");
  });
});

describe("big changes", () => {
  it("'swap everything for premium' re-picks every line and waits for a yes (f-confirm-premium)", async () => {
    const s = start("chicken_biryani");
    const r = await turn("swap everything for the most premium options", s, [step(["update_cart", { ...needs({ done: true }), quality: "premium" }])]);
    expect(r.status).toBe("confirm");
    expect(r.reply).toMatch(/swaps \d+ of your \d+ items/);
    // Nothing changed yet: the shopper still has their cart.
    expect(r.session.brief.quality).toBe(s.brief.quality);
  });

  it("a diet the shopper asked for isn't a big swap: the veg biryani swaps chicken for paneer and is applied", async () => {
    const r = await turn("make it vegetarian", start("chicken_biryani"), [
      step(["update_cart", { ...needs({ add: [addNeed("chicken", "paneer", 150, "g", { role: "main", group: "biryani", label: "Paneer", why: "instead of chicken" })], done: true }), diet: "veg" }]),
    ]);
    expect(r.status).toBe("done");
  });
});

describe("things the store doesn't sell (f-cant-wine)", () => {
  it("reads alcohol and tobacco from the shopper's words", () => {
    expect(notSoldIn("pizza night for 4 with a bottle of red wine")).toEqual(["red wine"]);
    expect(notSoldIn("beer and chips, aur ek packet cigarettes")).toEqual(["beer", "cigarettes"]);
    expect(notSoldIn("ginger garlic paste and some gingelly oil")).toEqual([]);
  });

  it("the end note names what isn't sold, unless a line carries it", () => {
    const cart = solveSession(start("pasta_night"), { products: catalog, index: catalogIndex }).cart;
    expect(notSoldNote(["red wine"], cart)).toEqual(["This store doesn't sell red wine, so it isn't in the jhola."]);
    expect(notSoldNote(["penne"], cart)).toEqual([]);
  });

  it("a first build with wine in the message says so in the note, and the agent's not_sold adds to it", async () => {
    const r = await turn("pizza night for 4 with a bottle of red wine and a phone charger", emptySession(), [
      step([
        "update_cart",
        brief({
          summary: "Pizza night for 4",
          not_sold: ["phone charger"],
          needs: [addNeed("base", "pizza_base", 1, "pcs", { role: "main", per_person: true, group: "pizza", label: "Pizza base" }), addNeed("cheese", "cheese", 75, "g", { group: "pizza", prefer: "mozzarella" })],
          done: true,
        }),
      ]),
    ]);
    expect(r.status).toBe("done");
    expect(r.note[0]).toBe("This store doesn't sell phone charger and red wine, so they aren't in the jhola.");
  });
});

describe("a diet that rules out a side item (f-diet-jain, f-cant-vegan-paneer)", () => {
  it("jain dinner: ginger is left out and named, and the cart is ready to order", async () => {
    const r = await turn("jain dinner for 4", emptySession(), [
      step([
        "update_cart",
        brief({
          summary: "Jain dinner for 4",
          diet: "jain",
          shopping_list: ["paneer 400 g", "rice 1 kg", "ginger 50 g"],
          needs: [
            addNeed("paneer", "paneer", 100, "g", { role: "main", group: "dinner", label: "Paneer" }),
            addNeed("rice", "rice", 250, "g", { group: "dinner", label: "Rice" }),
            addNeed("ginger", "ginger", 50, "g", { group: "dinner", label: "Ginger", per_person: false }),
          ],
          done: true,
        }),
      ]),
    ]);
    expect(r.cart.unmet).toEqual([]);
    expect(r.note).toContain("Left out ginger: nothing of the kind here is Jain.");
    expect(readyToOrder({ ...r, stop_reason: r.stop_reason }, catalogIndex)).toEqual([]);
  });
});

describe("keepWeight", () => {
  const replaced = [{ kind: "eggs", unit: "pcs" as const }];
  it("turns a count copied from eggs into grams for a food sold by weight", () => {
    expect(keepWeight({ kind: "tofu", amount: 3, unit: "pcs" }, replaced, catalog)).toEqual({ kind: "tofu", amount: 165, unit: "g" });
  });
  it("leaves counts alone where they mean something: produce with a weight per piece, packs, or nothing replaced", () => {
    expect(keepWeight({ kind: "banana", amount: 2, unit: "pcs" }, replaced, catalog)).toMatchObject({ amount: 2, unit: "pcs" });
    expect(keepWeight({ kind: "tofu", amount: 300, unit: "g" }, replaced, catalog)).toMatchObject({ amount: 300, unit: "g" });
    expect(keepWeight({ kind: "tofu", amount: 3, unit: "pcs" }, [], catalog)).toMatchObject({ amount: 3, unit: "pcs" });
  });
});
