/**
 * One real recorded run, for the "Watch it work" replay: no model call, ever.
 *
 * Source: the sprint eval run of 14 Dec 2026 on openai/gpt-6-luna
 * (evals/chat/results/2026-12-14T09-54-36-all.json), scenario `sprint-movie-night-10-2000`, which passed every
 * check (5 of 5 planned items covered, no rule broken, inside the budget). As recorded there: the message, the
 * ten cart lines and their total (₹1,886), the reply word for word, the time (12,022 ms), the model and tool
 * calls (2 and 2) and the cost. Each line's price is that product's catalogue price (data/catalog.json, the ids
 * below); they add up to the recorded total.
 *
 * Rebuilt, not recorded: the eval file doesn't keep the understanding line or the shopping list, so
 * `understood`, `plan` and each line's `why` are written from the cart in the shape the app shows them.
 * `rebuilt` says so, and the replay says it on screen. `checks` names, in words, checks the run passed.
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
  source: { file: "evals/chat/results/2026-12-14T09-54-36-all.json", scenario: "sprint-movie-night-10-2000", ran_at: "2026-12-14T09:54:36.100Z", model: "openai/gpt-6-luna" },
  message: "movie night for 10, ₹2000",
  understood: "Movie night · 10 log · ₹2,000",
  plan: ["Coke", "Thums Up", "chips", "namkeen", "popcorn", "dip", "ice", "cups", "plates", "napkins"],
  lines: [
    { product_id: "p273", qty: 7, name: "Coca-Cola", pack: "750 ml", price: 40, why: "drinks" },
    { product_id: "p275", qty: 7, name: "Thums Up", pack: "750 ml", price: 40, why: "drinks" },
    { product_id: "p2669", qty: 10, name: "Appitas Chips - Pita", pack: "60 g", price: 30, why: "snacks" },
    { product_id: "p952", qty: 4, name: "Tasties Origins Namkeen - Indori Mixture", pack: "150 g", price: 62, why: "snacks" },
    { product_id: "p4592", qty: 4, name: "Act II Classic Salted Popcorn", pack: "70 g", price: 40, why: "for the movie" },
    { product_id: "p5745", qty: 2, name: "HappyChef Cheesy Nacho Dip", pack: "180 g", price: 149, why: "for the chips" },
    { product_id: "p5747", qty: 2, name: "Fresho Ice Cubes", pack: "1 kg", price: 50, why: "keeps it cold" },
    { product_id: "p4898", qty: 1, name: "BB Home Paper Cups - 150 ml", pack: "50 pcs", price: 70, why: "for 10" },
    { product_id: "p4897", qty: 1, name: "BB Home Paper Plates - 9 Inch", pack: "25 pcs", price: 90, why: "for 10" },
    { product_id: "p4888", qty: 1, name: "Premier Paper Napkins", pack: "100 pcs", price: 60, why: "for guests" },
  ],
  total: 1886,
  checks: ["Party basics covered", "Under ₹2,000", "Every price from the catalogue"],
  reply: "Packed! 10 things for ₹1,886. Coca-Cola, Thums Up and Chips are in. Cheapest: Nukkad Depot in 35 min for ₹1,871. Or 12 min with Gali No. 4 Store for ₹150 more.",
  ms: 12022,
  model_calls: 2,
  tool_calls: 2,
  cost_usd: 0.00144394,
  rebuilt: ["understood", "plan", "why"],
};
