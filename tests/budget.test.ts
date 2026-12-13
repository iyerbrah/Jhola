import { describe, expect, it } from "vitest";
import { budgetEdit, statedBudget } from "@/lib/chat/budget";

describe("statedBudget: the cart budget a message names", () => {
  it.each([
    ["dinner for 4 under ₹300", 300],
    ["monthly ration for 2 people under ₹4000", 4000],
    ["cheapest groceries for a student for a week, ₹700 max", 700],
    ["a premium breakfast hamper under ₹2000", 2000],
    ["₹200 of vegetables", 200],
    ["pasta night for 4, vegetarian, around ₹600", 600],
    ["party for 20, budget 3,000", 3000],
    ["sabzi 500 se kam mein", 500],
    ["weekly groceries for 2 under Rs. 1500", 1500],
    ["snacks for 10 kids within 800 rupees", 800],
  ])("%s -> %d", (msg, n) => expect(statedBudget(msg, true)).toBe(n));

  it.each([
    "dinner for 4",
    "atta 5kg, toor dal 1kg",
    "snacks for kids under 10",
    "2 litres of milk under 100 ml each", // amounts, not money
    "a dozen eggs and 6 bananas",
  ])("names no budget: %s", (msg) => expect(statedBudget(msg, true)).toBeNull());

  it("on an edit, counts only an amount about the whole cart", () => {
    expect(statedBudget("add chips under ₹50", false)).toBeNull();
    expect(statedBudget("keep it under ₹300", false)).toBe(300);
    expect(statedBudget("can the total be under 500", false)).toBe(500);
    expect(statedBudget("my budget is ₹900", false)).toBe(900);
  });

  it("is null when two different amounts are named", () => {
    expect(statedBudget("under ₹300, or ₹400 max", true)).toBeNull();
  });
});

describe("budgetEdit: a message that only changes the budget", () => {
  it.each([
    ["keep it under ₹300", 300],
    ["keep it under ₹120", 120],
    ["under 500 please", 500],
    ["budget ₹800", 800],
    ["my budget is 1,200", 1200],
    ["can you make it under rs 450", 450],
    ["300 se kam karo", 300],
    ["₹600 max", 600],
  ])("%s -> budget %d", (msg, n) => expect(budgetEdit(msg)).toEqual({ kind: "budget", amount: n }));

  it.each(["cheaper brands please", "make it cheaper", "something cheaper", "cheaper", "thoda sasta karo", "use budget brands"])("%s -> cheaper", (msg) =>
    expect(budgetEdit(msg)).toEqual({ kind: "cheaper" }),
  );

  it.each(["keep it under ₹300 and add a dessert", "cheaper paneer", "add chips under ₹50", "make it 6 people", "no onions", "is this under ₹300?"])(
    "leaves to the model: %s",
    (msg) => expect(budgetEdit(msg)).toBeNull(),
  );
});
