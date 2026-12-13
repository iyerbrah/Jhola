import { describe, expect, it } from "vitest";
import { foodTags, importBigBasket, type CuratedRow } from "../scripts/catalog/bigbasket";
import type { Row } from "../scripts/catalog/grocery";

const row = (id: string, name: string, brand: string, kind: string, over: Partial<Row> = {}): Row => ({
  id,
  name,
  brand,
  category: "masalas_spices",
  kind,
  pack_size: "50",
  unit: "g",
  price: "60",
  in_stock: "true",
  diet: "veg|vegan|jain",
  contains: "",
  labels: "",
  search_terms: "",
  description: "",
  ...over,
});

// A broad kind big enough to stay a kind after refining takes some of it away.
const base = (): Row[] => [
  row("p1", "Cloves", "Catch", "whole_spices"),
  row("p2", "Black Cardamom", "Catch", "whole_spices"),
  row("p3", "Mace", "Catch", "whole_spices"),
  row("p4", "Javitri", "Everest", "whole_spices"),
  row("p5", "Nutmeg", "MDH", "whole_spices"),
];
const curated = (kind: string, brand: string, name: string, price = "80"): CuratedRow => ({ kind, brand, name, pack_size: "50", unit: "g", price });

describe("importing hand-curated rows", () => {
  it("adds them after every ID in use or retired, and records each in the ledger", () => {
    const out = importBigBasket({
      raw: [],
      curated: [curated("cloves", "Tata Sampann", "Cloves"), curated("cloves", "24 Mantra Organic", "Cloves")],
      rows: base(),
      retired: ["p40"],
      ledger: {},
    });
    const cloves = out.rows.filter((r) => r.kind === "cloves");
    expect(cloves.map((r) => r.brand).sort()).toEqual(["24 Mantra Organic", "Catch", "Tata Sampann"]); // p1 refined into it
    expect(cloves.filter((r) => r.id !== "p1").map((r) => r.id).sort()).toEqual(["p41", "p42"]);
    expect(Object.keys(out.ledger).sort()).toEqual(["curated:24 Mantra Organic|Cloves|50g", "curated:Tata Sampann|Cloves|50g"]);
  });

  it("imports nothing twice when run again on its own output", () => {
    const input = { raw: [], curated: [curated("cloves", "Tata Sampann", "Cloves"), curated("cloves", "24 Mantra Organic", "Cloves")], retired: [] };
    const first = importBigBasket({ ...input, rows: base(), ledger: {} });
    const again = importBigBasket({ ...input, rows: first.rows.map((r) => ({ ...r })), ledger: { ...first.ledger } });
    expect(again.rows.map((r) => r.id)).toEqual(first.rows.map((r) => r.id));
  });

  it("undoes a new kind that would be too thin, putting refined rows back where they were", () => {
    const out = importBigBasket({ raw: [], curated: [curated("cloves", "Tata Sampann", "Cloves")], rows: base(), retired: [], ledger: {} });
    expect(out.rows.some((r) => r.kind === "cloves")).toBe(false);
    expect(out.rows.find((r) => r.id === "p1")?.kind).toBe("whole_spices");
    expect(out.report.undone.cloves).toBe("2 products");
  });

  it("refuses a curated row for a kind it doesn't know", () => {
    expect(() => importBigBasket({ raw: [], curated: [curated("moon_rocks", "Acme", "Moon Rock")], rows: base(), retired: [], ledger: {} })).toThrow(/moon_rocks/);
  });
});

describe("allergens read from a product's name", () => {
  const plain = { diet: ["veg", "vegan", "jain"], contains: [] };
  it("matches whole words, not letters inside other words", () => {
    expect(foodTags("Tej Patta", plain).contains).not.toContain("gluten"); // not "atta"
    expect(foodTags("Pasta Sauce - Tomato Basil", plain).contains).not.toContain("gluten");
    expect(foodTags("Whole Wheat Pasta", plain).contains).toContain("gluten");
    expect(foodTags("Chakki Atta", plain).contains).toContain("gluten");
  });

  it("errs towards 'contains': a pesto is marked dairy and nuts, and loses vegan", () => {
    const t = foodTags("Basil Pesto", plain);
    expect(t.contains).toEqual(expect.arrayContaining(["dairy", "nuts"]));
    expect(t.diet).not.toContain("vegan");
  });
});
