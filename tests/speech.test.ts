import { describe, expect, it } from "vitest";
import { nextListenLang, pickVoice, speakableText, SPEAK_MAX, type VoiceLike } from "@/lib/speech";

describe("nextListenLang", () => {
  it.each([
    ["milk and bread", "en-IN"],
    ["do kilo pyaaz aur doodh chahiye", "en-IN"],
    ["दो किलो प्याज़ और दूध", "hi-IN"],
    ["मुझे 2 kg atta चाहिए", "hi-IN"],
    ["", null],
    ["500", null],
  ] as const)("%s -> %s", (text, want) => expect(nextListenLang(text)).toBe(want));
});

describe("speakableText", () => {
  it("says rupees as words, in the reply's language", () => {
    expect(speakableText("Packed! 18 things for ₹1,940.", "en")).toBe("Packed! 18 things for 1940 rupees.");
    expect(speakableText("Jhola ready hai! 18 cheezein, ₹1,940.", "hinglish")).toBe("Jhola ready hai! 18 cheezein, 1940 rupaye.");
    expect(speakableText("झोला तैयार है: ₹1,940।", "hi")).toBe("झोला तैयार है: 1940 रुपये।");
  });

  it("picks the language itself when not told", () => {
    expect(speakableText("Ho gaya, ₹300 ke andar hai: ab ₹284.")).toBe("Ho gaya, 300 rupaye ke andar hai: ab 284 rupaye.");
  });

  it("reads arrows and drops emoji and markdown", () => {
    expect(speakableText("**Done** 🎉 ₹403 → ₹263", "en")).toBe("Done 403 rupees to 263 rupees");
    expect(speakableText("See [the cart](/c/abc) 👍🏽 now", "en")).toBe("See the cart now");
    expect(speakableText("- Coke\n- Thums Up", "en")).toBe("Coke Thums Up");
  });

  it("stops at a sentence end near the cap", () => {
    const long = `Packed! 18 things for ₹1,860. ${"Coke, Thums Up, dips and ice are in. ".repeat(10)}`;
    const t = speakableText(long, "en");
    expect(t.length).toBeLessThanOrEqual(SPEAK_MAX + 1);
    expect(t).toMatch(/\.$/);
    expect(t.startsWith("Packed! 18 things for 1860 rupees.")).toBe(true);
  });

  it("cuts a long sentence at a word, with an ellipsis", () => {
    const t = speakableText("word ".repeat(100), "en");
    expect(t.length).toBeLessThanOrEqual(SPEAK_MAX + 1);
    expect(t).toMatch(/word…$/);
  });
});

describe("pickVoice", () => {
  const v = (lang: string, name: string, localService = true): VoiceLike => ({ lang, name, localService });
  const all = [v("en-US", "Samantha"), v("en-IN", "Rishi"), v("en-IN", "Google English India", false), v("hi-IN", "Lekha"), v("hi-IN", "Google हिन्दी", false)];
  const noHindi = [v("en-US", "Samantha"), v("en_IN", "Rishi")];

  it("English gets an Indian English voice, preferring Google's", () => {
    expect(pickVoice(all, "en")).toEqual({ voice: all[2], lang: "en-IN" });
    expect(pickVoice(noHindi, "en")).toEqual({ voice: noHindi[1], lang: "en-IN" });
  });

  it("Hindi gets a Hindi voice", () => {
    expect(pickVoice(all, "hi")).toEqual({ voice: all[4], lang: "hi-IN" });
    expect(pickVoice(noHindi, "hi")).toEqual({ voice: null, lang: "hi-IN" });
  });

  it("Hinglish is read by a Hindi voice when there is one, else Indian English", () => {
    expect(pickVoice(all, "hinglish").lang).toBe("hi-IN");
    expect(pickVoice(noHindi, "hinglish")).toEqual({ voice: noHindi[1], lang: "en-IN" });
  });

  it("falls back to any English voice, then to none", () => {
    expect(pickVoice([v("en-US", "Samantha")], "en").voice?.name).toBe("Samantha");
    expect(pickVoice([], "en")).toEqual({ voice: null, lang: "en-IN" });
  });
});
