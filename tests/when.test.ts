import { describe, expect, it } from "vitest";
import { fixWhen, whenIn } from "@/lib/lang";

describe("whenIn: the day the shopper means", () => {
  it.each([
    ["kal raat 10 log aa rahe hain movie night ke liye, 2000 tak, jaldi chahiye", "tomorrow"],
    ["kal subah ke liye doodh", "tomorrow"],
    ["parso puja hai, 15 log", "day_after"],
    ["कल रात मूवी नाइट है", "tomorrow"],
    ["परसों पूजा है", "day_after"],
    ["aaj raat party hai", "tonight"],
    ["movie night tonight for 6", "tonight"],
    ["guests coming tomorrow", "tomorrow"],
    ["pasta night for 4", null],
    ["kalonji 100 g", null],
  ])("%s -> %s", (text, want) => expect(whenIn(text)).toBe(want));
});

describe("fixWhen: the summary keeps the shopper's day", () => {
  it("kal raat is tomorrow night, never tonight", () => {
    expect(fixWhen("Movie night for 10 tonight, snacks and drinks, under ₹2,000", whenIn("kal raat 10 log aa rahe hain"))).toBe(
      "Movie night for 10 tomorrow night, snacks and drinks, under ₹2,000",
    );
  });
  it("parso is the day after tomorrow", () => {
    expect(fixWhen("Puja tomorrow for 15", "day_after")).toBe("Puja the day after tomorrow for 15");
  });
  it("leaves a summary alone when the shopper named no day, or said tonight", () => {
    expect(fixWhen("Movie night for 10 tonight", null)).toBe("Movie night for 10 tonight");
    expect(fixWhen("Movie night for 10 tonight", "tonight")).toBe("Movie night for 10 tonight");
  });
});
