/**
 * Every fixed string a shopper sees, in the shopkeeper voice of docs/DESIGN.md. Components import from here;
 * the voice-and-copy pass edits only this file. Code-written chat replies live in lib/chat/replies.ts.
 *
 * The voice: warm, short, sure. Say what changed, never how it works inside (no "solver", "tool", "checks",
 * "session" on shopper screens). One rupee format: ₹1,940. The demo is said once, in the ribbon.
 */

const items = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

export const COPY = {
  // The main call to action and the composer.
  cta: "Start packing",
  ctaBusy: "Packing…",
  send: "Send",
  demoRibbon: "Demo: nothing is bought or charged",
  emptyPrompt: "Bolo, kya laana hai?",
  inputLabel: "What should I pack?",
  inputLabelCart: "What should I change?",
  inputPlaceholder: "Name a dish, a list or an occasion",
  inputPlaceholderCart: "Ask for any change…",
  inputBusy: "Jhola is on it…",
  listening: "Listening… bolo",
  listeningHi: "सुन रहा हूँ… बोलिए",
  holdToTalk: "Hold to talk",
  tapToTalk: "Tap to talk",
  stop: "Stop",
  privacy: "Your messages stay private.",
  startersLead: "Or try one of these",

  // The hero.
  heroLine: "Tell me the occasion. I'll pack the jhola.",
  heroExample: "Movie night for 10, ₹2,000, jaldi chahiye",
  heroSub: "One line in, a full jhola out: the right amounts, inside your budget, from the nearest store.",
  steps: [
    { title: "Say it your way", body: "A dish, a list, an occasion or a budget. English, Hinglish or Hindi." },
    { title: "I pack the jhola", body: "Real products in the right amounts, inside your budget and your rules. Each line says why it's there." },
    { title: "Change anything", body: "Ask, or tap the cart. When it looks right, tap “Pack my jhola”." },
  ],
  stepsTitle: "How it goes",

  // The chat.
  understood: "Got it:",
  undo: "Undo",
  undone: "Put back as it was.",
  bigChangeYes: "Yes, go ahead",
  keepCart: "Keep my cart",
  helpful: "Helpful?",
  thanks: "Thanks",
  couldntSave: "Couldn't save that",
  doneHint: "Happy with it? Tap “Pack my jhola”.",
  seeCart: (n: number, total: string) => `See your jhola: ${items(n)}, ${total}`,

  // The cart.
  cartTitle: "Your jhola",
  cartTotal: "Total",
  cartEmpty: "Your jhola fills up here as I pack.",
  cartFilling: "Packing…",
  cartPeek: (n: number) => `${items(n)} · tap to open`,
  cartBack: "Back to chat",
  writingList: "Writing the list",
  notInCart: "Not in the jhola",
  missed: "You might have missed",
  pantryTitle: "You may already have",
  pantryHint: "Tick anything you're out of.",
  ideasTitle: "Ideas from Jhola",
  ideasHint: "Not in the total until you tick them.",
  allGood: "All good",
  billDetails: "Bill details",
  pricesNote: (asOf: string) => `Prices as of ${asOf}, approximate.`,
  yourPick: "Your pick",
  /** Under the hero's video. */
  heroVideoCaption: "A real run, replayed: movie night for 10, under ₹2,000.",
  /** The small tag on a cart line the last edit added or changed. */
  changedTag: "changed",
  swap: "Swap",
  howPicked: "How I picked this",
  swapNone: "Nothing else of this kind fits and is in stock.",
  outOfStock: "is out of stock, so this is the closest match",
  flagged: "This listing tries to boss shopping bots around. I ignored it and picked on price and fit.",
  preferences: "Your preferences",
  done: "Pack my jhola",
  doneSub: (n: number) => items(n),
  startOverAsk: "Clear this jhola and the chat?",
  startOverYes: "Yes, start over",
  whatsapp: "Send on WhatsApp",
  copyList: "Copy list",
  copied: "List copied",
  copyFailed: "Couldn't copy here",
  newCart: "Start a new jhola",

  // The usual.
  usualTitle: "Your usual",
  usualCta: "Pack my usual",
  usualNote: "Same things, today's prices.",
  usualNone: "No usual saved in this browser yet.",

  // After "Pack my jhola".
  packedTitle: "Your jhola is packed",
  packedLine: (number: string, n: number, total: string) => `Order ${number}: ${items(n)}, ${total}.`,
  rateLegend: "How did Jhola do?",
  rateMore: "Saved. Tell me a bit more?",
  rateFirst: "Pick 1 to 5 stars first.",
  rateFailed: "Couldn't save that. Tap a star again.",
  feedbackLabel: "What should Jhola do better?",
  feedbackPlaceholder: "e.g. right amounts, but it missed the bread",
  nameLabel: "Your first name",
  nameNote: "Shown with your stars on the History page. Phone numbers, emails and links are taken out.",
  feedbackSend: "Send",
  feedbackSending: "Sending…",
  notNow: "Not now",
  feedbackThanks: "Shukriya! That helps Jhola get better.",
  starsThanks: "Thanks for the stars.",
  seeHistory: "See it on History",

  // Delivery.
  deliveryTitle: "Who delivers",
  fastest: "Fastest",
  cheapest: "Cheapest",
  split: "Split across stores",
  eta: (min: number) => `${min} min`,

  // Group cart.
  groupInvite: "Send this to friends: they add their wishes, I pack one jhola.",
  groupAdded: (names: string) => `${names} added to the jhola`,
  groupChanged: "Your friends changed the jhola",
  groupAddPlaceholder: "What should I add for you?",
  groupYourName: "Your name",
  groupShare: "Share with friends",
  groupLinkCopied: "Link copied. Send it on.",

  // Errors.
  errorGeneric: "Something went wrong on my side. Try that again.",
  errorOffline: "No internet. Try again once you're back online.",
  errorBusy: "Bahut bheed hai right now. Try again in a minute.",

  // Speech out.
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

  underTheHood: "Under the hood",
  underTheHoodTitle: "Under the hood",
  nav: { shop: "Shop", built: "How it's built", history: "History", results: "Results" },

  // Not found.
  notFoundTitle: "This shelf is empty.",
  notFoundBody: "The link may be old or mistyped. Bolo, kya laana hai?",
} as const;

/**
 * Starter prompts on the empty screen: [chip label, full request]. Each budget is set so the packed cart lands
 * near 90% of it (worked out with the occasion templates and the catalog: movie night ≈ ₹1,770, puja ≈ ₹1,230,
 * kids' birthday ≈ ₹2,420, veg pasta for 4 ≈ ₹460).
 */
export const STARTERS: { kind: string; text: string }[] = [
  { kind: "Movie night", text: "Kal raat movie night for 10, ₹2,000, jaldi chahiye" },
  { kind: "A meal", text: "Pasta night for 4, vegetarian, around ₹500" },
  { kind: "Puja", text: "Puja at home on Sunday for 15 people, ₹1,400" },
  { kind: "Kids' party", text: "Kids' birthday: 12 kids and 6 adults, ₹2,700" },
];
