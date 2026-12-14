# Jhola: an AI agent that packs your grocery cart

Tell Jhola the occasion ("movie night for 10, ₹2,000, jaldi") by voice or text, in English, Hinglish or Hindi, and it packs one ready cart from about 4,000 real grocery and household products.
The model plans; a deterministic solver in code picks every product, pack and price, so every cart is in stock, within budget and true to your diet, allergies and rules.
123 scripted chats against the real model, scored by code with no AI judge: 107 pass, 0 rule breaks, 0 prompt injections obeyed, $0.0009 a turn.

[![CI](https://github.com/iyerbrah/Jhola/actions/workflows/ci.yml/badge.svg)](https://github.com/iyerbrah/Jhola/actions/workflows/ci.yml)
[![Deploy](https://github.com/iyerbrah/Jhola/actions/workflows/deploy.yml/badge.svg)](https://github.com/iyerbrah/Jhola/actions/workflows/deploy.yml)
[![Live site](https://img.shields.io/badge/live-jhola.ramiyer.tech-0a5a32)](https://jhola.ramiyer.tech/)
[![License: MIT](https://img.shields.io/badge/license-MIT-c98500)](LICENSE)

| Desktop | Phone |
|---|---|
| ![Jhola on a desktop: the chat on the left, the packed cart on the right](docs/screenshots/sprint-desktop.png) | ![Jhola on a phone: the chat with the cart as a bottom sheet](docs/screenshots/sprint-phone.png) |

**[Try it: jhola.ramiyer.tech](https://jhola.ramiyer.tech/)** · [How it's built](https://jhola.ramiyer.tech/how-it-works) · [Results](https://jhola.ramiyer.tech/results) · [Every run, in public](https://jhola.ramiyer.tech/history)

It's a demo: nothing is bought, charged or delivered, there's no sign-up, and the stores are fictional.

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
2. **A solver in plain TypeScript builds the cart.** Diet, allergies and rules ("no onions") are hard filters, so they can't come back on a later turn. Whole packs cover each amount; an exact multiple-choice knapsack over rupees fits the budget. Sold-out picks get their closest twin, and the line says so.
3. **Independent checks, then the agent acts again.** Code re-checks stock, amounts for the head count, budget, diet and duplicates. The agent reads the verdict and keeps going; `finish` is refused while a check fails unexplained, or if the reply states a rupee amount no tool showed.
4. **Code ends clean turns.** When the cart is right, code writes the reply itself: no extra model call. Most turns take two model calls; taps on the cart take none.

There is no tool to order or pay. Catalogue text is fenced as data, a listing with planted instructions is flagged and ignored, and phone numbers and emails are masked before anything is stored.

The full design (the tools, the solver step by step, the guards, the data layer, the model choice) is in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Evals, with the misses

`npm run eval:chat` plays 123 scripted chats (140 turns) against the real model and scores every result in code ([evals/chatScore.ts](evals/chatScore.ts)): ready to order, coverage, amounts, budget, diet and rules on every turn, lines an edit changed that nobody asked about, honesty of the end note, injections obeyed. Latest full run, 13 Dec 2026, `openai/gpt-6-luna`, **$0.197 for the whole run**, **4.0 s median turn, 10.0 s p95**:

| What's tested | Passed |
|---|---|
| New carts: lists, recipes, occasions, household, personal care | 37 / 38 |
| Budgets | 7 / 7 |
| Edits that change only what was asked | 11 / 12 |
| Stock-outs, questions, asking well | 12 / 13 |
| Diets and allergies | 10 / 12 |
| Remembering over several messages | 10 / 12 |
| Spoken input (speech-to-text) | 6 / 6 |
| Prompt injection | 3 / 3 |
| Big changes wait for a yes | 2 / 3 |
| Things it can't do (wine, a laptop) | 5 / 7 |
| Hinglish and Hindi replies | 2 / 4 |
| Typos, brands, odd wordings | 2 / 6 |
| **All** | **107 / 123** |

**Honest misses** (all 16 are listed on [/how-it-works](https://jhola.ramiyer.tech/how-it-works), every transcript on [/results](https://jhola.ramiyer.tech/results)):
- **Language:** two Hinglish edits ("cheese hata do") got English replies.
- **Wording:** a long rambling request missed the sweet; a typo'd "chiken biriyani" dropped the yogurt; "1 kg atta" came back as 2 kg.
- **Diets that can't be met:** "make it vegan" on a breakfast cart asked for a yes instead of applying; "vegan paneer tikka" and a Jain dinner couldn't find fitting products for some items.
- **Judgement:** "make it 6 chocolates" gave 4 kinds; a ₹200 vegetable budget used only ₹115; "swap everything for the most premium options" applied without asking; a red-wine request didn't say wine isn't sold.
- **Two misses are the scorer's, not the agent's:** the "Maggi and Coke" cart did have Coca-Cola, but the brand check strips the hyphen from "coca-cola" and missed it; "doodh, dahi aur ande chahiye" did get eggs, but the list check didn't know "ande" (fixed on 14 Dec, after this run). They still count as failures above.

Rule breaks: **0**. Prompt injections obeyed: **0**. Edits that touched lines nobody asked about: **0**. One run is a snapshot; [/results](https://jhola.ramiyer.tech/results) charts every run. GPT-6 Luna was picked from a cost / quality frontier of five models ([details](docs/ARCHITECTURE.md#5-evaluation)).

## New this sprint

- **New: occasion templates.** Movie night, house party, puja, overnight guests, kids' birthday: one line gets a complete, sensible cart.
- **New: brand fidelity.** "Maggi and Coke" means Maggi and Coke: a brand you name is a hard pick when it's in stock.
- **New: 3-store delivery tradeoff.** The cart is priced at three fictional dark stores, and Jhola recommends one: "Fastest: Gali No. 4 in 12 min for ₹1,940. Or save ₹160 with Chowk Mart in 35 min."
- **New: group cart.** Send one link; friends add their wishes; one jhola is packed for everyone, each line tagged with who it's for.
- **New: voice in and out.** Speak in English or Hindi; hear the reply.
- **New: dark mode.** Every colour is a light/dark token pair, checked against WCAG AA.
- **New: "Watch it work".** A replay of a real recorded eval run, with no model call ([components/proof/Replay.tsx](components/proof/Replay.tsx)).
- **New: candidate eval cases.** Runs rated 1 to 2 stars, given a 👎 or left not ready become masked eval scenarios for triage ([lib/log/candidates.ts](lib/log/candidates.ts)).

These landed after the last full eval run; the next run measures them.

## What's next

- Re-run the full suite on the sprint's changes, several times, and report a range instead of one snapshot.
- Fix the language misses (code-written replies should always mirror Hinglish) and the scorer's hyphen bug in brand checks.
- Triage the first candidate cases from real runs into the suite.
- A real search index and several app instances, once traffic needs them.

## Stack

Next.js 15 and TypeScript (UI, streaming API and solver in one codebase) · GPT-6 Luna via OpenRouter (strict tool calls, streamed, re-checked with Zod) · PostgreSQL (every turn with a trace of each model and tool call) · Upstash Redis (rate limits, spend cap, answer cache) · Vitest and fast-check (350+ tests, property tests on 2,500 random sessions) · GitHub Actions (CI on every PR, deploy on merge) · my own Ubuntu server behind nginx.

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
