/**
 * One real recorded run, for the "Watch it work" replay: no model call, ever.
 *
 * Source: the final eval run of 13 Dec 2026 on openai/gpt-6-luna (evals/chat/results/latest-final.json),
 * scenario `f-lang-hinglish-dish`, which passed every check. As recorded there: the message, the seven cart
 * lines and their total (₹212), the reply, the time (6,657 ms), the model and tool calls (2 and 2) and the cost.
 * Each line's price is that product's catalogue price (data/catalog.json, the ids below); they add up to the
 * recorded total.
 *
 * Rebuilt, not recorded: the eval file doesn't keep the understanding line or the shopping list, so
 * `understood`, `plan` and each line's `why` are written from the cart in the shape the app shows them.
 * `rebuilt` says so, and the replay says it on screen. `checks` names, in words, checks the run passed (its
 * cart was ready to order: every planned item in the cart and in stock, prices from the catalogue).
 */

export type ReplayLine = { product_id: string; qty: number; name: string; pack: string; price: number; why: string };

export type ReplayRun = {
  source: { file: string; scenario: string; ran_at: string; model: string };
  message: string;
  understood: string;
  plan: string[];
  lines: ReplayLine[];
  total: number;
  checks: string[];
  reply: string;
  ms: number;
  model_calls: number;
  tool_calls: number;
  cost_usd: number;
  rebuilt: ("understood" | "plan" | "why")[];
};

export const REPLAY_RUN: ReplayRun = {
  source: { file: "evals/chat/results/latest-final.json", scenario: "f-lang-hinglish-dish", ran_at: "2026-12-13T18:43:06.387Z", model: "openai/gpt-6-luna" },
  message: "rajma chawal ka saman chahiye 4 logon ke liye",
  understood: "Rajma chawal · 4 log",
  plan: ["rajma", "chawal", "pyaaz", "tamatar", "adrak", "lehsun", "dhaniya"],
  lines: [
    { product_id: "p118", qty: 1, name: "BB Royal Rajma - Kashmiri", pack: "500 g", price: 71, why: "rajma" },
    { product_id: "p122", qty: 1, name: "BB Popular New Rice - Sona Masoori", pack: "1 kg", price: 50, why: "chawal" },
    { product_id: "p4712", qty: 1, name: "Fresho Onion", pack: "500 g", price: 22, why: "masala" },
    { product_id: "p682", qty: 1, name: "Fresho Tomato - Local", pack: "500 g", price: 20, why: "masala" },
    { product_id: "p616", qty: 1, name: "Fresho Ginger", pack: "100 g", price: 18, why: "masala" },
    { product_id: "p4725", qty: 1, name: "Fresho Garlic - Indian", pack: "100 g", price: 16, why: "masala" },
    { product_id: "p599", qty: 1, name: "Fresho Coriander Leaves", pack: "100 g", price: 15, why: "garnish" },
  ],
  total: 212,
  checks: ["All in stock", "Everything on the list is in the cart", "Every price from the catalogue"],
  reply: "Aapka cart ready hai: 7 items, ₹212.",
  ms: 6657,
  model_calls: 2,
  tool_calls: 2,
  cost_usd: 0.00131636,
  rebuilt: ["understood", "plan", "why"],
};
