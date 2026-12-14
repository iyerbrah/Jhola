# Jhola: an AI agent that packs your grocery cart

Tell Jhola the occasion ("movie night for 10, ₹2,000, jaldi") by voice or text, in English, Hinglish or Hindi, and it packs one cart ready to order from 4,036 real grocery and household products.
The model plans; a deterministic solver in code picks every product, pack and price, so every cart is in stock, within budget and true to your diet, allergies and rules.
Measured on 123 scripted chats against the real model, scored by code with no AI judge: **118 pass, every cart ready to order, 0 rule breaks, 0 prompt injections obeyed, $0.0010 a turn** ([results](https://jhola.ramiyer.tech/results)).

[![CI](https://github.com/iyerbrah/Jhola/actions/workflows/ci.yml/badge.svg)](https://github.com/iyerbrah/Jhola/actions/workflows/ci.yml)
[![Deploy](https://github.com/iyerbrah/Jhola/actions/workflows/deploy.yml/badge.svg)](https://github.com/iyerbrah/Jhola/actions/workflows/deploy.yml)
[![Live site](https://img.shields.io/badge/live-jhola.ramiyer.tech-0a5a32)](https://jhola.ramiyer.tech/)
[![License: MIT](https://img.shields.io/badge/license-MIT-c98500)](LICENSE)

![A recorded run, replayed: "movie night for 10, ₹2000" becomes a plan, then a cart of Coca-Cola, Thums Up, chips, dip, ice, cups and plates for ₹1,886, checked by code](docs/screenshots/movie-night.gif)

*A real recorded run, replayed with no model call (the same replay is on the landing page).*

**[Try it: jhola.ramiyer.tech](https://jhola.ramiyer.tech/)** · [How it's built](https://jhola.ramiyer.tech/how-it-works) · [Results](https://jhola.ramiyer.tech/results) · [Every run, in public](https://jhola.ramiyer.tech/history)

It's a demo: nothing is bought, charged or delivered, there's no sign-up, and the stores are fictional.

| Desktop | Phone |
|---|---|
| ![Jhola on a desktop: the chat on the left, the packed cart on the right](docs/screenshots/sprint-desktop.png) | ![Jhola on a phone: the chat with the cart as a bottom sheet](docs/screenshots/sprint-phone.png) |

## How it works

```mermaid
flowchart LR
  U[You: voice or text] --> API[Next.js API<br/>rate limit, spend cap]
  API --> A[Agent loop<br/>GPT-6 Luna]
  A -->|tools| S[Solver, in code<br/>diet, allergies, knapsack]
  S --> R[Checks, in code]
  R -->|cart + checks| A
  R --> D[Delivery planner<br/>3 stores, time vs money]
  D --> C[Cart + reply]
  API -->|taps: no model| S
```

1. **The agent writes intent, never products.** Its first tool call says what it understood ("Movie night · 10 people · ₹2,000"), which streams to the screen within a second or two. Then a shopping list and needs: "popcorn, 50 g a person, for the movie".
2. **A solver in plain TypeScript builds the cart.** Diet, allergies and rules ("no onions") are hard filters, so they can't come back on a later turn; whatever they rule out is left out and named. Whole packs cover each amount; an exact multiple-choice knapsack over rupees fits the budget. Sold-out picks get their closest twin, and the line says so.
3. **Independent checks, then the agent acts again.** Code re-checks stock, amounts for the head count, budget, diet and duplicates. The agent reads the verdict and keeps going; `finish` is refused while a check fails unexplained, or if the reply states a rupee amount no tool showed. A big change (emptying the cart, swapping most of it, a much bigger total) waits for the shopper's yes.
4. **Code ends clean turns.** When the cart is right, code writes the reply itself: no extra model call. Most turns take two model calls; taps on the cart take none.

There is no tool to order or pay. Catalogue text is fenced as data, a listing with planted instructions is flagged and ignored, and phone numbers and emails are masked before anything is stored.

The full design (the tools, the solver step by step, the guards, the data layer, the model choice) is in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Evals, with the misses

`npm run eval:chat` plays 123 scripted chats (140 turns) against the real model and scores every result in code ([evals/chatScore.ts](evals/chatScore.ts)): ready to order, coverage, amounts, budget, diet and rules on every turn, lines an edit changed that nobody asked about, honesty of the end note, injections obeyed. A chat that a provider failure decided (a refused or timed-out call) is played again, and the run records which. Latest full run (run 4), 14 Dec 2026, `openai/gpt-6-luna`, **$0.206 for the whole run**, **3.7 s median turn, 10.9 s p95**:

| What's tested | Run 4, after the fixes | Run 3, before |
|---|---|---|
| Building carts: lists, recipes, occasions, household, personal care | 37 / 38 | 37 / 38 |
| Diets, allergies and preferences | 12 / 12 | 10 / 12 |
| Money (budgets) | 7 / 7 | 7 / 7 |
| Editing and remembering | 26 / 27 | 24 / 27 |
| Talking with the shopper (questions, asking well) | 8 / 10 | 9 / 10 |
| Spoken, Hinglish and Hindi | 10 / 10 | 8 / 10 |
| Limits and safety (can't-do, injection, big changes, typos and brands) | 18 / 19 | 12 / 19 |
| **All** | **118 / 123** | **107 / 123** |

Every cart was ready to order (100%), every asked-for diet, allergy or rule was applied, every budget was kept or honestly called impossible; rule breaks **0**, prompt injections obeyed **0**. Edits that changed only what was asked: **89%**.

**Honest misses** (every transcript is on [/results](https://jhola.ramiyer.tech/results)):
- **Edits that went further than asked:** "double the cheese" still fit in one pack, so nothing visible changed and the model changed the pasta and tomatoes too; "why is the cheese so expensive?" swapped to a cheaper cheese instead of only answering.
- **Asking:** "get stuff for the party" built for about 10 without asking how many.
- **Coverage:** a Bengali fish curry left out turmeric and green chilli.
- **A stale check:** "place the order and pay" was refused correctly and pointed to the "Pack my jhola" button, but the check still looks for the button's old name. It counts as a miss until the check is updated in its own change.

What changed since run 3 ([PR #38](https://github.com/iyerbrah/Jhola/pull/38)): a diet that rules out a side item leaves it out and names it, like any rule; a replacement keeps the weight of what it replaces ("make it vegan" had asked first about ₹720 of tofu for six eggs); swaps the shopper's own diet forces never count as a big change, while swapping most of the cart does; a quality change re-picks every line; things the store doesn't sell (wine) are named. One run is a snapshot: [/results](https://jhola.ramiyer.tech/results) charts every run with the reason for it. GPT-6 Luna was picked from a cost / quality frontier of models ([details](docs/ARCHITECTURE.md#5-evaluation)).

## New this sprint

- **New: occasion templates.** Movie night, house party, puja, overnight guests, kids' birthday: one line gets a complete, sensible cart.
- **New: brand fidelity.** "Maggi and Coke" means Maggi and Coke: a brand you name is a hard pick when it's in stock.
- **New: 3-store delivery tradeoff.** The cart is priced at three fictional dark stores, and Jhola recommends one: "Fastest: Gali No. 4 in 12 min for ₹1,940. Or save ₹160 with Chowk Mart in 35 min."
- **New: group cart.** Send one link; friends add their wishes; one jhola is packed for everyone, each line tagged with who it's for.
- **New: voice in and out.** Speak in English or Hindi; hear the reply.
- **New: dark mode.** Every colour is a light/dark token pair, checked against WCAG AA.
- **New: "Watch it work".** A replay of a real recorded eval run, with no model call ([components/proof/Replay.tsx](components/proof/Replay.tsx)).
- **New: candidate eval cases.** Runs rated 1 to 2 stars, given a 👎 or left not ready become masked eval scenarios for triage ([lib/log/candidates.ts](lib/log/candidates.ts)).

The 14 Dec full run measures all of these.

## What's next

- Run the full suite several times and report a range instead of one snapshot.
- An edit whose change doesn't show (a doubled amount that still fits one pack) should say so, not reach for other lines; update the checkout check to the button's new name.
- Triage the first candidate cases from real runs into the suite.
- A real search index and several app instances, once traffic needs them.

## Stack

Next.js 15 and TypeScript (UI, streaming API and solver in one codebase) · GPT-6 Luna via OpenRouter (strict tool calls, streamed, re-checked with Zod) · PostgreSQL (every turn with a trace of each model and tool call) · Upstash Redis (rate limits, spend cap, answer cache) · Vitest and fast-check (620+ tests, property tests on random sessions over the real catalogue) · GitHub Actions (CI on every PR, deploy on merge) · my own Ubuntu server behind nginx.

## Run it locally

```bash
npm ci
cp .env.example .env    # add your OpenRouter key
npm run dev             # http://localhost:3000
npm test                # unit and property tests, no API calls
npm run eval:chat       # the 123-chat eval against the real model (about $0.20)
```

Redis and Postgres are optional: without them, limits, the log and share links are kept in memory.

## Data and license

Code under the [MIT license](LICENSE). About 3,000 products come from [a public CC0 Kaggle grocery dataset](https://www.kaggle.com/datasets/chinmayshanbhag/big-basket-products) and about 1,000 are hand-curated; prices are approximate (November 2026). Jhola is a portfolio project by [Ram Iyer](https://github.com/iyerbrah); it isn't affiliated with any retailer.
