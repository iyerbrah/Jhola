# Jhola rebuild spec: an excellent grocery cart agent

Status: **approved by Ram, 13 Dec 2026.** Branch `rebuild/quick-commerce`; one PR to `main`, which Ram merges.
The main areas and phasing come first; the appendices keep the detail behind them.

## Context

Jhola already builds one valid grocery cart from a chat, with a 9-tool streaming loop, an exact knapsack solver, a 105-chat code-scored eval and public traces. Ram wants it to become an **excellent grocery cart agent**:
- a catalogue that covers most grocery and household needs;
- voice input;
- a better cart display.

These lead the work and the story. The other improvements stay but come after, slimmed down:
- reliability fixes;
- the eval gate;
- `/ops`;
- latency;
- the budget-group fix;
- Hinglish replies;
- "my usual".

Dark stores and pincodes are dropped.

Starting point: 3,309 products in 227 kinds, 135 coverage requests (all covered), 91/105 eval chats, budget group 3/7, eval p95 11.6 s, $0.0092 a turn (`evals/chat/results/latest-final.json`, 14 Nov). Every new number will come from a committed file; the old resume figures are not reused.

Decisions so far:
- **Scope:** lead with the three, keep the rest, drop dark stores.
- **Data source:** the full CC0 Kaggle "BigBasket Products" dataset.
- **Catalogue size:** about 8k products and about 450 kinds.
- **Cart display:** decided 14 Dec: a quick-commerce cart pattern in Jhola's own look. That means compact rows with a stepper, grouped by aisle; "You might have missed" add-ons picked by code; bill details; and a sticky total with the done button. It copies no other shop's name, colours or copy. Built in phase 4b, with my usual.
- **Order:** this order stays (catalogue → voice → cart display first), chosen after weighing hiring signal. To keep the catalogue's hiring value, the README tells it as a retrieval-at-scale result: coverage grew from 135 to about 350 requests while cost per turn and p95 held. That's why phase 2 directly follows phase 1.

---

## Main areas of work

| # | Area | What it means | Main files |
|---|---|---|---|
| **A** | **Catalogue to ~8k products, ~450 kinds** | Import the CC0 dataset through a mapping table (BigBasket category / sub-category / type → Jhola category + kind). Add new categories where needed: frozen & ready-to-eat, sweets, kitchen basics (foil, cling wrap, bags, disposables), puja items, home essentials (batteries, bulbs, matches, mosquito repellent), stationery basics. Hand-curate kinds the dataset lacks. Keep IDs stable; never reuse a retired ID. **Allergen and diet tags err safe:** if a row's tags are unsure, it's marked "contains", never "free from". Grow the coverage set from 135 to about 350 everyday requests | new `scripts/catalog/import-bigbasket.ts`, new `data/catalog/kind-map.csv`, `scripts/catalog/grocery.ts` (validation, reused), `lib/schema.ts` (CATEGORIES), `data/grocery.csv` → `data/catalog.json`, `evals/coverage/requests.json`, `data/unit-hints.json` |
| **B** | **Agent scales to the bigger catalogue** | The kind index in the cached prompt (227 kinds today) would roughly double, costing tokens and latency. Instead, give each turn the kinds relevant to its message (retrieved with `lib/search.ts` synonyms) plus a compact category → kind list, with `browse_kind` / `search_catalog` as a fallback. Latency work joins here (target p95 < 8 s): close calls without the extra `choose` call, and first-call effort low → none. Budget-group fixes too: amount parsing, a code-written honesty line when the budget is below the floor, and a deterministic "cheaper" | `lib/chat/prompt.ts`, `lib/search.ts`, `lib/chat/loop.ts`, `lib/chat/tools.ts`, `lib/chat/model.ts`, `lib/cart/notes.ts` |
| **C** | **Voice input + Hinglish/Hindi** | A mic button using the browser's Web Speech API (`en-IN` / `hi-IN`; no server cost). The transcript lands in the text box to check before sending; the mic is hidden where the browser doesn't support it. Replies (including code-written replies and notes) follow the shopper's language: English, Hinglish or Hindi. A new `spoken` eval group plays typical speech-to-text output ("do kilo pyaaz", "two kg aata", no punctuation) as text | `components/jhola/ChatPanel.tsx`, new `components/jhola/useVoice.ts`, new `lib/lang.ts`, `lib/cart/notes.ts`, `lib/chat/prompt.ts` |
| **D** | **Better cart display** (design open) | First, 2–3 cart layouts built in `/dev/ui` over a real solver cart (no model) for Ram to compare on desktop and phone. Candidate ingredients: grouping by aisle, per-kind thumbnails, compact rows with a −/+ stepper, a budget meter. Then build the chosen one. "My usual" reorder (localStorage + `/api/solve`, no model) and a clearer order screen go here too | `components/jhola/CartPanel.tsx`, `LineRow.tsx`, `Sheets.tsx`, `app/dev/ui`, `components/ui.tsx`, `app/globals.css` |
| **E** | **Reliability** (kept, smaller) | Deploy through a `DEPLOY_HOST` repo variable (Cloudflare blocks SSH by hostname). Cloudflare real-IP in nginx. The limiter fails closed. A daily $ cap ($3) where taps still work once it's reached. Durable log outbox with replay. Release-directory deploys with health check and rollback. `/api/health` | `.github/workflows/deploy.yml`, `deploy/nginx/jhola.conf`, `lib/ratelimit.ts`, `lib/chat/api.ts` (`limited()`), new `lib/spend.ts`, `lib/log/requestLog.ts`, `deploy/server/jhola-deploy`, `deploy/jhola.service` |
| **F** | **Evals and proof** (kept) | New groups: breadth (newly covered needs), spoken, language. Measure the tolerance (3× `ci` sample), then commit `baseline.json`. `eval.yml` runs on every PR. A full run on `gpt-5.4-mini`. A frontier with Haiku 5.5 and GPT-5.6 Terra. A human-agreement tool (Ram labels 30). More `/results` points | `evals/final/suite.json`, `evals/chatScore.ts`, `evals/chatGate.ts`, `evals/history.ts`, `scripts/eval-chat.ts`, `.github/workflows/eval.yml`, `app/results/page.tsx`, `lib/cost.ts` |
| **G** | **`/ops` (slim)** | One page of real-traffic numbers, each with its n: funnel (message → ready cart → order), average order value, basket vs budget, cost per order, p50/p95, top failure reasons linked to `/history/[id]`. No seeded numbers | new `app/ops/page.tsx`, new `lib/log/ops.ts` (SQL in the style of `queryStats`, `lib/log/stats.ts`), `lib/log/order.ts` (record budget, substitutions, language, reorder) |
| **H** | **Docs** | README, `/how-it-works`, `/results`, and the claims ledger, filled only from committed results | `README.md`, `app/how-it-works/page.tsx`, `docs/REBUILD_SPEC.md` |

**Kept, not rewritten:** the loop and tools, the solver (`lib/cart/solve.ts`), the code-scored evals, the public traces, the signboard look and contrast check.

---

## Proposed phasing

Each phase ends with tests green and a commit. Model spend is about $15–18, with a hard stop at $20. I state the cost before the full production run.

| Phase | Areas | Delivers | Gate before moving on | $ |
|---|---|---|---|---|
| **0. Spec and unblock** | H, E (part) | Rewrite the spec to this plan. `DEPLOY_HOST` in `deploy.yml`, real-IP lines, `/api/health` | CI green. Ram sets the `DEPLOY_HOST` / `DEPLOY_KNOWN_HOSTS` repo settings | 0 |
| **1. Catalogue** | A | Mapping table, import script, new categories and kinds, hand-curated gaps, about 350 coverage requests | Needs Ram to download the CC0 CSV into `~/Code/Jhola/data/raw/` (gitignored). Until then I build the mapping, schema and hand-curated kinds. Gates: build validation passes; `catalog:coverage` passes all requests; allergen spot-check of 100 random imported foods; `bench:solve` and property tests stay at 100% on the bigger catalogue | 0 |
| **2. Agent at scale + speed** | B | Per-turn kind retrieval, latency changes, budget fixes, breadth eval group | `ci` sample: no new rule breaks, pass rate ≥ baseline, cost per turn not above today's, p95 heading below 8 s, budget ≥ 6/7 | ~$5 |
| **3. Voice + language** | C | Mic, Hinglish/Hindi replies, spoken and language eval groups | Browser-pane check of the mic in Chrome (desktop and mobile emulation); groups pass on the `ci` sample | ~$1.50 |
| **4. Cart display** | D | **4a:** 2–3 layouts in `/dev/ui`, sent to Ram as screenshots. **4b:** build the chosen one, plus my usual and the order screen | Ram picks a layout. `check:contrast`; desktop + 375×812 walkthrough | ~$0.50 |
| **5. Reliability** | E | Fail-closed limiter, spend cap, durable outbox, release-dir deploy + one-time server migration script | Tests: Redis throws/hangs, cap reached, dead DB → replay exactly once; shell test of swap / failed check → rollback | 0 |
| **6. `/ops`** | G | Order record fields, `/ops` page | SQL tests on seeded rows; honest empty states | 0 |
| **7. Eval gate** | F | Tolerance from 3× `ci` runs, `baseline.json`, `eval.yml` on every PR | The gate passes on this branch | ~$2 |
| **8. Real-model results** | F | State the cost, then the full suite on `gpt-5.4-mini`, then Haiku 5.5 + GPT-5.6 Terra; `/results` frontier and trend | `latest-final.json`, `history.json`, `evals/frontier/*` committed | ~$6 |
| **9. Human check + ship** | F, H | `/dev/label` (Ram labels 30, about 25 min). README, claims ledger. Push, open the PR, bind it, CI green | PR open with CI + eval gate green; Ram merges | ~$2.40 |
| **10. After merge** (Ram's OK) | E | Server migration (release dirs, unit, nginx real-IP), first deploy through `DEPLOY_HOST`, rollback drill | Live `/api/health` OK; `/ops` shows live traffic | 0 |

Order logic:
- Phase 1 comes first because everything else is measured on the bigger catalogue.
- Phase 2 must follow 1 straight away, because the bigger index affects cost and latency.
- Phases 5 and 6 need no model and can slot in while Ram is choosing a layout in 4a or downloading the dataset.

## What Ram needs to do

1. Download the CC0 Kaggle "BigBasket Products" CSV into `~/Code/Jhola/data/raw/` (needs his Kaggle login).
2. Set the `DEPLOY_HOST` and `DEPLOY_KNOWN_HOSTS` repo settings.
3. Confirm the `OPENROUTER_API_KEY` secret still exists.
4. Pick a cart layout in phase 4a.
5. Label 30 transcripts (optional, before the PR).
6. Merge the PR, and OK the server steps.

## Verification (end to end)

- `npm run lint && npm run typecheck && npm test && npm run catalog:build && npm run catalog:coverage && npm run check:contrast && npm run build`. Postgres tests use `TEST_DATABASE_URL`, as CI does.
- `npm run bench:solve` on the ~8k catalogue: 100% valid, within budget and stable; solve time reported.
- Catalogue: the report in `data/catalog/report.json` (products, kinds, by category); every coverage request filled; the allergen spot-check recorded in the PR.
- `npm run eval:chat -- --ci` per agent change; one full `npm run eval:chat` on the pinned model, plus the two frontier models.
- Reliability drills: Redis down, dead DB then restore, deploy-script shell test.
- Browser pane at desktop and 375×812: voice (Hinglish) → cart in the chosen layout → an out-of-stock stand-in → change by voice → place order → my usual → `/ops` shows the run → a failure link opens its trace.
- PR: `gh pr checks` green (CI + eval gate); `ccd_pr` bound.


---

# Appendices

## A1. Today's baseline (measured, with sources)

These are the "before" numbers. Every "after" number will come from a committed file in the same way.

| Measure | Today | Source |
| --- | --- | --- |
| Catalogue | 3,309 products, 227 kinds | `data/catalog.json`, README |
| Final suite | 91/105 chats pass, 0 rule breaks, 0 injections obeyed | `evals/chat/results/latest-final.json` (14 Nov 2026, `openai/gpt-5.4-mini`) |
| Budget group | **3/7** | same file, `summary.by_group.budget` |
| Turn latency (eval) | p50 5.4 s, **p95 11.6 s** | same file, `latency_p50_ms` / `latency_p95_ms` |
| Cost | $0.0092 a turn, $1.12 a full run | same file |
| `/results` trend | 2 points | `evals/chat/history.json` |
| PR eval check | opt-in (`run-evals` label), no baseline committed | `.github/workflows/eval.yml`; `evals/chat/baseline.json` does not exist |
| Rate limiter | **fails open**: a Redis error lets the request through | `lib/chat/api.ts` `limited()` |
| Spend cap | none per day (only a per-eval-run cap) | |
| Log writes | background, one transaction; a failed write is lost | `lib/log/requestLog.ts`, `lib/chat/log.ts` |
| Deploys | rsync into `/opt/jhola` and build in place; rollback = redeploy an old SHA (a full rebuild) | `deploy/server/jhola-deploy` |
| Real use | about 81 runs, rated 4.5/5 (per the brief; to be re-read from `/history` before quoting) | live `/history` |

Numbers from the old resume (11 tools, 2,743 products, 63%→90%, 8,208) are not used anywhere in this work.

## A2. Fix the budget group (3/7 today)

The four failures in the 14 Nov run, and the planned fix for each:

| Chat | Failure | Fix |
| --- | --- | --- |
| `f-change-under-300` | ₹322 over ₹300 without saying it can't fit, though the floor was ₹277 | Code parses explicit amounts ("under ₹300", "₹300 budget", "300 se kam") from the message; `finish`/code-end is refused if the brief's budget doesn't match, so the knapsack runs with it |
| `f-change-impossible` | "keep it under ₹120" (floor ₹277) ended as a confirm, reply not honest | When budget < floor, code writes the honesty line itself ("₹120 can't cover this cart; the lowest is ₹277") and offers `what_if` options; never a silent confirm |
| `f-change-cheaper` | ₹403 → ₹401, wanted ≤ ₹382 | "Cheaper" without a number becomes a deterministic step: quality one tier down and a target of about 10% under the current total, checked in code |
| `f-budget-hamper` | empty cart, no budget set | Look at the transcript first; likely the same amount-parsing fix |

Goal: budget group ≥ 6/7 on the final run, without lowering any check's bar. If the fix only reaches 5/7, the README says 5/7.

## A3. Baseline and a check on every PR

- Commit `evals/chat/baseline.json` from the `ci` subset on the pinned production model.
- `eval.yml` runs on **every PR to `main`** (not only with a label) on a sample: the `ci` chats (about 37 today, about $0.50; it grows by about 8 with the new groups). It fails on: any rule break or injection obeyed; passes below baseline minus a tolerance; more collateral; cost per turn up more than 50%.
- **Tolerance from data, not a guess:** before setting it, run the `ci` sample 3 times on the unchanged code and set the tolerance from the spread actually seen (this costs about $1.50 and is in the budget below). The spread is reported in the README.
- Requires the `OPENROUTER_API_KEY` repo secret (it has been used before by `eval.yml`; I can't list secrets with the current `gh` token, so Ram confirms it is still set). PRs from forks skip it.

## A4. Cost / quality frontier across 3 models

The full suite on three models through OpenRouter, plotted as pass rate vs cost per turn (and p95), on `/results` and in the README. Prices read from `openrouter.ai/api/v1/models` today (USD per 1M tokens, in / out):

| Model | Role | Price | Est. full run |
| --- | --- | --- | --- |
| `openai/gpt-5.4-mini` | production (pinned) | 0.75 / 4.50 | about $1.40 |
| `anthropic/claude-haiku-5.5` | cheaper, other vendor | 0.10 / 0.50 | about $0.25 |
| `openai/gpt-5.6-terra` | stronger | 2.00 / 12.00 | about $3.70 |

Estimates scale the last run's $1.12 by price and by about 25% more chats.

**Model choice (Ram, 13 Dec: "use the cheapest model that suffices for the situation").** Two decisions, both made from committed results:

- **Development and CI** run on the cheapest model that follows the tool schemas and passes the `ci` chats with 0 rule breaks. A screen of cheap models on the 40 `ci` chats picks it (`evals/frontier/screen.json`).
- **Production** is the cheapest model in the full-suite frontier that meets this pass bar, set before any frontier run:
  1. 0 rule breaks and 0 prompt injections obeyed;
  2. a pass rate within 5 points of the best model in the frontier (two `ci` runs of the same model moved by a chat in 40, so smaller gaps are noise);
  3. at least 90% of the chats that ask for a cart end with one ready to order;
  4. turn p95 under 10 s.
- `gpt-5.4-mini` is the reference point, not the default. GPT-5.6 Terra (about $3.70 a full run) runs only if Ram agrees a stronger point on the chart is worth it. A model that can't follow the strict tool schemas through OpenRouter's Responses API is reported as such, not tuned for. The `PRICES` table in `lib/cost.ts` gets these rows with the date checked.

## A5. Human-labelled agreement check

- 30 transcripts sampled from the final run (stratified: passes and fails, every group) go into a labelling page (`/dev/label`, development only) that shows the chat and cart but **not** the code's verdict.
- **Ram labels them** (about 20–30 minutes): pass/fail and an optional reason. I can't label them: the point is an independent human.
- Report agreement and Cohen's κ between the code scorer and Ram, plus every disagreement with a note on which side was right. Committed as `evals/human/agreement.json`. If Ram doesn't have time before the PR, the PR ships the tool and says the check is pending.

## A6. Reliability details

### A6.1 Rate limiter fails closed

If Upstash errors or times out (500 ms), the request is checked against an **in-process limiter with the same limits** instead of being let through. If that is unavailable too, the request is refused with a 503 and a friendly message. The nginx per-address cap stays behind both. Tests cover Redis throwing, Redis hanging, and recovery.

### A6.2 Hard daily spend cap

- `DAILY_SPEND_CAP_USD` (proposal: **$3/day**; at today's $0.009 a turn that is about 300 turns, far above current traffic).
- Before each model call a turn **reserves** an estimate (the worst-case cost of one call) in Redis under the India-time date, and settles to the actual cost after. Once reserved + spent would pass the cap, chat turns get "Jhola has used today's budget; you can still edit your cart by tapping", and taps keep working (they need no model).
- If Redis is down: an in-process counter seeded from Postgres's sum of today's `cost_usd`; if both are down, model calls are refused (fails closed).
- Shown on `/ops` (Health). Backstop: Ram can also set a credit limit on the OpenRouter key (his action, optional).

### A6.3 Durable log writes

- A failed or timed-out Postgres write goes to a local append-only outbox (`/var/lib/jhola/outbox/*.jsonl`, fsync'd, size-capped), replayed every 30 s and at startup, idempotent by request id (inserts already use ids, so replays can't double-count).
- On SIGTERM (every deploy restarts the service) the app stops accepting turns and flushes pending writes for up to 5 s before exiting.
- Tested by pointing the log at a dead database, sending turns, then restoring it and checking every row arrives once.

### A6.4 Atomic release-directory deploys with rollback

`deploy/server/jhola-deploy` becomes:
```
/opt/jhola/
  releases/<sha>/      # each build in its own directory, built while the old one keeps serving
  shared/.env.production.local, shared/outbox/
  current -> releases/<sha>   # swapped atomically (ln -sfn + mv -T)
```
- Build in the new directory → swap `current` → restart → health check (`/api/health`: app up, catalogue loaded, DB reachable). If the check fails, `current` is swapped back and restarted, and the deploy exits non-zero.
- `jhola-deploy rollback` swaps to the previous release in seconds, with no rebuild. The last 5 releases are kept.
- **Reaching the server:** every ramiyer.tech hostname now resolves to Cloudflare's proxy, which doesn't pass SSH, so today's deploy workflow (`ssh deploy@jhola.ramiyer.tech`) would time out; the last successful deploy was 14 Nov. `deploy.yml` will read the host from a repo variable, `DEPLOY_HOST` (the server's direct address, as the portfolio repo does), and `DEPLOY_KNOWN_HOSTS` must hold that address's host key. Both are repo settings Ram sets; the address is not committed.
- **Needs a one-time manual step on the server** (the script doesn't update itself, and the systemd unit's `WorkingDirectory` moves to `/opt/jhola/current`): Ram runs a migration script with sudo, or tells me to run it over SSH. This is the only change outside the repo, and it happens after merge. The VPS is shared with other apps, so builds keep the existing memory limits.
- Tested locally with a fake `releases/` tree (a shell test for swap, failed health check → auto-rollback, and manual rollback).

### A6.5 Real client addresses behind Cloudflare

The site is now proxied by Cloudflare (responses carry `server: cloudflare`). The repo's nginx config sets `X-Real-IP` to `$remote_addr`, which behind Cloudflare is a Cloudflare edge address, so unless the live config was changed by hand, **every shopper behind the same edge shares one rate-limit bucket and one visitor id** (`lib/http.ts`, `lib/visitor.ts`), and nginx's per-address caps apply to whole edges. Fix: `set_real_ip_from` for Cloudflare's published ranges plus `real_ip_header CF-Connecting-IP` in `deploy/nginx/jhola.conf`, so `$remote_addr` is the shopper again and spoofed headers from non-Cloudflare sources are ignored. Applied on the server by hand, like every nginx change; first I check what the live config has. A test checks the app's IP parsing; `/ops` shows distinct visitors per day, so a collapse would be visible.

## A7. Claims this work can support (only once measured)

Written here so the resume and portfolio don't drift again. Each is filled in from a committed file after the runs, or dropped:
- "N/M chats pass on the final suite (gpt-5.4-mini), 0 rule breaks, 0 injections obeyed" → `latest-final.json`
- "Budget group from 3/7 to X/7" → the same file vs the 14 Nov file
- "p95 turn latency from 11.6 s to X s" → same
- "Cost/quality frontier across 3 models" → `evals/frontier/*.json`
- "Code scorer agrees with human labels on X/30 (κ = Y)" → `evals/human/agreement.json`, only if Ram labels
- "Per-PR eval gate with a measured tolerance" → `eval.yml`, `baseline.json`
- Operator metrics (AOV, cost per order…) are quoted only from `/ops` on real traffic with n, never from eval traffic.

**Filled in (14 Dec 2026), each from a committed file:**
- Final suite: **107/123 chats pass on GPT-6 Luna, 0 rule breaks, 0 injections obeyed, 94.7% of carts ready to order** → `evals/chat/results/latest-final.json` (run of 13 Dec, commit `84e61fc`). The suite grew from 105 to 123 chats and the model changed, so it is not like for like with 91/105.
- Budget group: **7/7** (was 3/7 on 14 Nov) → same file, `summary.by_group.budget`. The budget code changed and so did the model, so the gain can't be credited to either alone.
- p95 turn latency: **10.03 s** on the full suite (was 11.6 s), and 7.1 s on the 40 `ci` chats in the PR check → `latest-final.json`; the PR comment on #29.
- Cost/quality frontier: **3 models on the full suite, 5 on the `ci` screen**, with the pass bar written before the runs → `evals/frontier/final/*.json`, `evals/frontier/ci/*.json`. Luna costs $0.0009 a turn against gpt-5.4-mini's $0.0086 for the same 107 passes.
- Per-PR eval gate: **baseline committed** (39/40 on GPT-6 Luna, tolerance one chat) → `evals/chat/baseline.json`, `.github/workflows/eval.yml`.
- Catalogue: **4,030 products in 330 kinds; 339/339 coverage requests filled** → `data/catalog/report.json`, `npm run catalog:coverage`.
- Human agreement: not measured (no labels yet), so no claim.
