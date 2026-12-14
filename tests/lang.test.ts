import { describe, expect, it } from "vitest";
import { detectLang, hinglishScore } from "@/lib/lang";

describe("detectLang", () => {
  it.each([
    // English, including words Hindi shares ("do", "main", "dal", "kilo")
    ["milk, bread and eggs", "en"],
    ["make it 6 people", "en"],
    ["a dozen eggs and 6 bananas", "en"],
    ["do you have oat milk", "en"],
    ["add some dal and rice", "en"],
    ["main course for 4, keep it under ₹500", "en"],
    ["can you do it cheaper please", "en"],
    ["2 kilo onions and a litre of milk", "en"],
    ["[From Priya] I'm vegan, chips only", "en"],
    ["Maggi and Coke movie night for 4", "en"],
    ["swap the sprite for coke", "en"],
    ["paneer butter masala for 6", "en"],
    ["", "en"],
    ["₹500", "en"],
    // Hinglish
    ["doodh, dahi aur ande chahiye", "hinglish"],
    ["do kilo pyaaz aur ek litre doodh", "hinglish"],
    ["thoda sasta karo", "hinglish"],
    ["300 se kam mein kar do", "hinglish"],
    ["Ho gaya: ₹300 ke andar rakha", "hinglish"],
    ["sprite ki jagah coke aur thums up daal do", "hinglish"],
    ["4 log ke liye maggi aur cold drink, abhi chahiye", "hinglish"],
    ["cheese hata do aur thoda zyada pasta daal do", "hinglish"],
    ["milk aur bread", "hinglish"],
    ["kitne ka hai ye cart?", "hinglish"],
    ["Jhola ready hai! 5 cheezein, ₹420.", "hinglish"],
    ["onion mat dalo please", "hinglish"],
    ["budget 2000 tak rakho", "hinglish"],
    // Hindi
    ["दो किलो प्याज़ और दूध", "hi"],
    ["मुझे 2 kg atta चाहिए", "hi"],
    ["हो गया: ₹300 के अंदर रखा", "hi"],
  ])("%s -> %s", (text, lang) => expect(detectLang(text)).toBe(lang));

  it("counts phrases on top of words, and English function words against", () => {
    expect(hinglishScore("kar do").hindi).toBeGreaterThan(hinglishScore("do kar").hindi);
    expect(hinglishScore("do you have the milk").english).toBeGreaterThan(hinglishScore("do you have the milk").hindi);
  });
});
