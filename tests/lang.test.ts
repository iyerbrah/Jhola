import { describe, expect, it } from "vitest";
import { detectLang } from "@/lib/lang";

describe("detectLang", () => {
  it.each([
    ["milk, bread and eggs", "en"],
    ["make it 6 people", "en"],
    ["a dozen eggs and 6 bananas", "en"],
    ["do you have oat milk", "en"],
    ["add some dal and rice", "en"],
    ["doodh, dahi aur ande chahiye", "hinglish"],
    ["do kilo pyaaz aur ek litre doodh", "hinglish"],
    ["thoda sasta karo", "hinglish"],
    ["300 se kam mein kar do", "hinglish"],
    ["दो किलो प्याज़ और दूध", "hi"],
    ["मुझे 2 kg atta चाहिए", "hi"],
  ])("%s -> %s", (text, lang) => expect(detectLang(text)).toBe(lang));
});
