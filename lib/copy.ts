/**
 * Every fixed string a shopper sees, in the shopkeeper voice of docs/DESIGN.md. Components import from here;
 * the voice-and-copy pass edits only this file. Code-written chat replies live in lib/chat/replies.ts.
 */
export const COPY = {
  cta: "Pack my jhola",
  ctaBusy: "Packing…",
  demoRibbon: "Demo: nothing is bought or charged",
  emptyPrompt: "Bolo, kya laana hai?",
  inputPlaceholder: "Name a dish, a list or an occasion",
  inputPlaceholderCart: "Ask for any change…",
  inputBusy: "Jhola is on it…",
  listening: "Listening… bolo",
  listeningHi: "सुन रहा हूँ… बोलिए",
  holdToTalk: "Hold to talk",
  heroLine: "Tell me the occasion. I'll pack the jhola.",
  heroExample: "Movie night for 10, ₹2,000, jaldi chahiye",
  underTheHood: "Under the hood",
  groupInvite: "Send this to friends: they add their wishes, I pack one jhola.",
  groupAddPlaceholder: "What should I add for you?",
  groupYourName: "Your name",
  speak: {
    label: "Read replies aloud",
    auto: "Auto",
    on: "On",
    off: "Off",
    title: {
      auto: "I read my replies aloud when you speak to me",
      on: "I read every reply aloud",
      off: "Replies stay quiet",
    },
  },
  nav: { shop: "Shop", built: "How it's built" },
} as const;

/** Starter prompts on the empty screen: [chip label, full request]. */
export const STARTERS: { kind: string; text: string }[] = [
  { kind: "Movie night", text: "Movie night for 10 tonight, ₹2,000, jaldi chahiye" },
  { kind: "A meal", text: "Pasta night for 4, vegetarian, around ₹600" },
  { kind: "Puja", text: "Puja at home on Sunday for 15 people, ₹1,500" },
  { kind: "Kids' party", text: "Kids' birthday: 12 kids and 6 adults, ₹3,000" },
];
