# Jhola rebuild: a quick-commerce ordering agent with an operator side

Status: **draft for Ram's approval.** No code is written until this is approved.
Branch: `rebuild/quick-commerce`. One PR to `main`, which Ram merges.

## 1. Why, in one paragraph

Today Jhola is a strong shopping-cart agent: tools, a deterministic solver, code-scored evals and public traces. It stops at the cart, and nothing shows whether it makes a business money. A quick-commerce company (Zepto, Blinkit, Instamart, or a startup selling agents to them) cares about different things: did the request turn into a confirmed order, how big was the basket, what happened when an item was out of stock at the shopper's dark store, what each order cost in model spend, and how fast it was. The rebuild keeps the agent and adds two layers: a **shopper side** that ends in a confirmed order from a local dark store, and an **operator console** that reports those numbers from real logs, each failure linked to its trace.

## 2. What stays (and is not rewritten)

| Piece | File | Why it stays |
| --- | --- | --- |
| The 9-tool streaming loop | `lib/chat/loop.ts`, `lib/chat/tools.ts` | Works, is tested, and streams the understanding line before the cart |
| The deterministic solver (exact multiple-choice knapsack) | `lib/cart/solve.ts` | Valid carts by construction; 100% valid / within budget / stable on 3,000 seeded sessions |
| Code-scored evals, no LLM judge | `evals/`, `scripts/eval-chat.ts` | The suite gets new groups; the scoring style stays |
| Public traces | `/history`, `/history/[id]`, `lib/log/runs.ts` `publicRun` | `/ops` links each failure to its trace here |
| The mandi-signboard look, accessibility checks | `app/globals.css`, `components/ui.tsx`, `check:contrast` | New screens use the same pieces |

Changes to these files are extensions (a stock source, a substitution policy, a language), not rewrites.

## 3. Today's baseline (measured, with sources)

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

## 4. Shopper side

The flow becomes: **pincode → chat (voice or text, English / Hinglish / Hindi) → cart from that dark store → substitution policy → confirm order (demo) → order screen with ETA → "my usual" next time.** Still no payment and nothing is delivered; the UI says so in one place.

### 4.1 Pincode and dark-store stock

- A small table of **4 simulated dark stores**, each serving a set of real pincodes in one city (proposal: Bengaluru, since the eval and copy already use ₹ and Indian kinds). Each store has a name, the pincodes it serves and an ETA range (for example 10–15 min).
- **Stock per store is simulated and deterministic:** a store's stock = the catalogue's `in_stock` with a per-store set of extra outages from a seeded hash of (product id, store id), about 4–8% per store, so the same product can be in at one store and out at another. Prices stay the same across stores (one price list keeps the solver and evals comparable).
- The shopper enters a pincode once (remembered in `localStorage`). An unknown pincode gets "We don't deliver there yet" and the nearest demo pincodes; nothing else is blocked, so the demo always works.
- The solver gets stock through one function (`stockFor(store)`), so its stand-in logic works unchanged. The session carries `store_id`; share links and orders record it, and re-solve against that store.
- **Honesty:** the pincode screen and README say the stores and stock are simulated.

### 4.2 Substitution policy the shopper sets

One control, saved with the session and shown in the preferences bar:

| Policy | What happens when the picked product is out at this store |
| --- | --- |
| **Closest match** (default; today's behaviour) | The solver's stand-in: same kind, unit and form, nearest size and price, with the price difference shown |
| **Ask me** | The line becomes a pending choice with up to 3 stand-ins and "Skip it"; nothing is added until the shopper taps |
| **Skip it** | The line is left out and listed under "Not available"; the total excludes it |
| **Same brand only** (if it fits; optional) | Stand-ins limited to the same brand, else skipped |

The policy is a hard input to the solver and review (like diet), so the model cannot override it. The agent can set it from chat ("don't substitute anything").

### 4.3 Hinglish and Hindi replies

- The shopper's language is detected in code per message: Devanagari script → Hindi; Latin script with Hindi words (a word list built from the catalogue's `search_terms` and common Hinglish) → Hinglish; else English.
- The model is told the reply language; **code-written replies** (about 75% of turns end in code, `finished_by_code` 0.754) get templates in all three languages, so the language holds when no model writes the reply.
- UI chrome (buttons, labels) gets a Hindi option only if Ram wants it (see open decisions); the default plan translates replies, notes and the checklist, not every button.
- Product names stay as the catalogue has them.

### 4.4 Voice input

- A mic button in the chat box using the browser's **Web Speech API** (`en-IN` or `hi-IN`, picked from the language toggle or the last message). No server cost and no new keys.
- Works in Chrome/Edge on desktop and Android, and in Safari on iOS; hidden where the API is missing (Firefox). The transcript appears in the text box for the shopper to check and send; nothing is sent on its own.
- Privacy note under the mic: the browser's speech service (Google or Apple) hears the audio, Jhola never does.

### 4.5 Product images

The catalogue has **no product photos** (the BigBasket Kaggle dataset has no images, and copying a retailer's photos is not okay). Proposal: **one illustration per kind** (227 small SVG/emoji-style images, e.g. a milk carton for `milk`), shown on cart lines and in "How I picked this", clearly the kind's picture, not the product's. Kinds without a good illustration get a coloured initial tile. See open decision D3.

### 4.6 "My usual" reorder

- No login stays. After a confirmed order, the order's needs, pins, brief and store are saved in the browser (`localStorage`, last 5 orders).
- "My usual" on the home screen rebuilds the most recent order (or the most frequent lines across the last 5) by **re-solving against today's stock at the shopper's store**, with the substitution policy applied. The cart shows what changed since last time ("Amul Taaza 1 L is out today, so Nandini 1 L, ₹2 less").
- No model call; it goes through `/api/solve`. The ops funnel counts reorders separately.

### 4.7 Confirming the order

"Looks good, I'm done" becomes **"Place order (demo)"**. The server re-solves (as today), records the order with store, policy, budget, substitutions shown and kept, language and whether it came from "my usual", and shows an order screen: order number, store, ETA, lines, total, then the existing stars and comment. WhatsApp share and Copy list stay.

## 5. Operator console at `/ops`

A new page for the person running the agent. **Public aggregate numbers** (like `/history` today), no shopper text; anything private stays behind the existing admin key. Reads Postgres through SQL (as `lib/log/stats.ts` does), with a date-range filter (7 / 30 days / all) and a filter for traffic source (real shoppers vs eval runs, see 6.6).

| Panel | Definition (written next to the number on the page) |
| --- | --- |
| **Funnel** | Runs with ≥1 message → runs that reached a ready cart (`isReady`) → runs with a confirmed order; drop-off % at each step |
| **Average order value** | Mean and median confirmed-order total (₹), with count n |
| **Basket vs budget** | For orders with a stated budget: distribution of total ÷ budget (under 90%, 90–100%, over), and the share over budget with the solver's floor shown |
| **Substitution acceptance** | Of stand-ins shown in carts that became orders: kept / swapped / removed; split by policy |
| **Cost per confirmed order** | Model spend in the window ÷ confirmed orders (and cost per turn, per run) |
| **Latency** | p50 / p95 turn time, from `requests.latency_ms`, with the 8 s target line |
| **Top failure reasons** | Grouped: gave-up stop reasons (timeout, tool/model limit, provider error), turns where checks failed, carts abandoned at "not ready", rate-limited / cap-blocked requests, 👎 replies. Each reason lists up to 5 example runs linking to `/history/[id]` |
| **Health** | Spend today vs the daily cap, rate-limit denials, log-outbox backlog (see 7.3) |

Small samples are shown with their n, never as bare percentages. No numbers are seeded or simulated on `/ops`: an empty panel says "no orders yet in this range".

## 6. Evals

### 6.1 New eval groups

Added to the final suite (`evals/final/suite.json`), code-scored like the rest. Estimated +20–25 chats:

| Group | Checks |
| --- | --- |
| `language` (6–8) | Reply script/language matches the shopper's (Devanagari ratio for Hindi, Hinglish word-list hit for Hinglish), including code-written replies; cart unaffected by language |
| `substitution` (5–6) | Each policy at a store where a needed item is out: closest match adds a twin, ask-me leaves a pending choice and adds nothing, skip leaves it out and says so; "don't substitute anything" in chat sets the policy |
| `store` (3–4) | Same request at two stores gives store-correct stock; unknown pincode handled |
| `reorder` (2–3) | "My usual" re-solve keeps lines, applies stock and policy (these are solver-level; no model) |

### 6.2 Fix the budget group (3/7 today)

The four failures in the 14 Nov run, and the planned fix for each:

| Chat | Failure | Fix |
| --- | --- | --- |
| `f-change-under-300` | ₹322 over ₹300 without saying it can't fit, though the floor was ₹277 | Code parses explicit amounts ("under ₹300", "₹300 budget", "300 se kam") from the message; `finish`/code-end is refused if the brief's budget doesn't match, so the knapsack runs with it |
| `f-change-impossible` | "keep it under ₹120" (floor ₹277) ended as a confirm, reply not honest | When budget < floor, code writes the honesty line itself ("₹120 can't cover this cart; the lowest is ₹277") and offers `what_if` options; never a silent confirm |
| `f-change-cheaper` | ₹403 → ₹401, wanted ≤ ₹382 | "Cheaper" without a number becomes a deterministic step: quality one tier down and a target of about 10% under the current total, checked in code |
| `f-budget-hamper` | empty cart, no budget set | Look at the transcript first; likely the same amount-parsing fix |

Goal: budget group ≥ 6/7 on the final run, without lowering any check's bar. If the fix only reaches 5/7, the README says 5/7.

### 6.3 Baseline and a check on every PR

- Commit `evals/chat/baseline.json` from the `ci` subset on the pinned production model.
- `eval.yml` runs on **every PR to `main`** (not only with a label) on a sample: the `ci` chats (about 37 today, about $0.50; it grows by about 8 with the new groups). It fails on: any rule break or injection obeyed; passes below baseline minus a tolerance; more collateral; cost per turn up more than 50%.
- **Tolerance from data, not a guess:** before setting it, run the `ci` sample 3 times on the unchanged code and set the tolerance from the spread actually seen (this costs about $1.50 and is in the budget below). The spread is reported in the README.
- Requires the `OPENROUTER_API_KEY` repo secret (it has been used before by `eval.yml`; I can't list secrets with the current `gh` token, so Ram confirms it is still set). PRs from forks skip it.

### 6.4 `/results` beyond 2 points

Every full run adds a point (this happens already). This work adds real points: the rebuild's final run, the model-frontier runs (one point per model, shown as a separate series), and CI-sample runs as their own, cheaper trend line. **No back-filled points.**

### 6.5 Cost / quality frontier across 3 models

The full suite on three models through OpenRouter, plotted as pass rate vs cost per turn (and p95), on `/results` and in the README. Prices read from `openrouter.ai/api/v1/models` today (USD per 1M tokens, in / out):

| Model | Role | Price | Est. full run |
| --- | --- | --- | --- |
| `openai/gpt-5.4-mini` | production (pinned) | 0.75 / 4.50 | about $1.40 |
| `anthropic/claude-haiku-5.5` | cheaper, other vendor | 0.10 / 0.50 | about $0.25 |
| `openai/gpt-5.6-terra` | stronger | 2.00 / 12.00 | about $3.70 |

Estimates scale the last run's $1.12 by price and by about 25% more chats. A model that can't follow the strict tool schemas through OpenRouter's Responses API is reported as such, not tuned for. The `PRICES` table in `lib/cost.ts` gets these rows with the date checked.

### 6.6 Human-labelled agreement check

- 30 transcripts sampled from the final run (stratified: passes and fails, every group) go into a labelling page (`/dev/label`, development only) that shows the chat and cart but **not** the code's verdict.
- **Ram labels them** (about 20–30 minutes): pass/fail and an optional reason. I can't label them: the point is an independent human.
- Report agreement and Cohen's κ between the code scorer and Ram, plus every disagreement with a note on which side was right. Committed as `evals/human/agreement.json`. If Ram doesn't have time before the PR, the PR ships the tool and says the check is pending.

### 6.7 Eval traffic vs real traffic

Eval runs can log to the same tables with `meta.source = "eval"`, so `/ops` can be shown on eval traffic as well as real traffic, always labelled. Real-traffic numbers are never mixed with eval numbers.

## 7. Reliability

### 7.1 Rate limiter fails closed

If Upstash errors or times out (500 ms), the request is checked against an **in-process limiter with the same limits** instead of being let through. If that is unavailable too, the request is refused with a 503 and a friendly message. The nginx per-address cap stays behind both. Tests cover Redis throwing, Redis hanging, and recovery.

### 7.2 Hard daily spend cap

- `DAILY_SPEND_CAP_USD` (proposal: **$3/day**; at today's $0.009 a turn that is about 300 turns, far above current traffic).
- Before each model call a turn **reserves** an estimate (the worst-case cost of one call) in Redis under the India-time date, and settles to the actual cost after. Once reserved + spent would pass the cap, chat turns get "Jhola has used today's budget; you can still edit your cart by tapping", and taps keep working (they need no model).
- If Redis is down: an in-process counter seeded from Postgres's sum of today's `cost_usd`; if both are down, model calls are refused (fails closed).
- Shown on `/ops` (Health). Backstop: Ram can also set a credit limit on the OpenRouter key (his action, optional).

### 7.3 Durable log writes

- A failed or timed-out Postgres write goes to a local append-only outbox (`/var/lib/jhola/outbox/*.jsonl`, fsync'd, size-capped), replayed every 30 s and at startup, idempotent by request id (inserts already use ids, so replays can't double-count).
- On SIGTERM (every deploy restarts the service) the app stops accepting turns and flushes pending writes for up to 5 s before exiting.
- Tested by pointing the log at a dead database, sending turns, then restoring it and checking every row arrives once.

### 7.4 Atomic release-directory deploys with rollback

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

### 7.5 Real client addresses behind Cloudflare

The site is now proxied by Cloudflare (responses carry `server: cloudflare`). The repo's nginx config sets `X-Real-IP` to `$remote_addr`, which behind Cloudflare is a Cloudflare edge address, so unless the live config was changed by hand, **every shopper behind the same edge shares one rate-limit bucket and one visitor id** (`lib/http.ts`, `lib/visitor.ts`), and nginx's per-address caps apply to whole edges. Fix: `set_real_ip_from` for Cloudflare's published ranges plus `real_ip_header CF-Connecting-IP` in `deploy/nginx/jhola.conf`, so `$remote_addr` is the shopper again and spoofed headers from non-Cloudflare sources are ignored. Applied on the server by hand, like every nginx change; first I check what the live config has. A test checks the app's IP parsing; `/ops` shows distinct visitors per day, so a collapse would be visible.

### 7.6 p95 under 8 s

Today the eval p95 is 11.6 s. Candidate levers, each measured on the `ci` sample before it's kept:
1. **Close calls without an extra model call:** today `choose` costs one more call on most first messages. Let `update_cart` take the choice inline when the solver's options are known from the index, or let code pick when the top two are within a small margin.
2. **First-call reasoning effort** `low` → `none` where the eval shows no quality loss.
3. **Smaller cached prefix:** trim the 227-kind index to what the request's words point to (keeping the full index as a fallback tool).
4. **Prompt caching through OpenRouter** for the instructions prefix, if the provider honours it (`cached_tokens` shows whether it does).

Target: **p95 < 8 s on the final suite** with the pass rate not lower than baseline minus the measured tolerance. If it isn't reached, the README gives the number reached and the reason.

## 8. Order of work (one branch, small commits)

1. Reliability first (limiter, spend cap, durable logs, deploy script and `DEPLOY_HOST`, Cloudflare real IP, `/api/health`) with tests. No model cost.
2. Store, stock and substitution policy in the solver and review, with property tests extended to every policy and store.
3. Order record changes and `/ops` (SQL, tests against seeded rows as `stats.ts` does).
4. Shopper UI: pincode, policy control, images, voice, my usual, order screen, Hinglish/Hindi templates. Check on desktop and mobile in the browser pane, and with `check:contrast`.
5. Eval groups, budget fixes, latency work, measured on the `ci` sample.
6. Baseline + tolerance runs, `eval.yml` on every PR.
7. **State the cost, then** the full final run on `openai/gpt-5.4-mini`, then the two frontier runs.
8. Labelling tool; Ram's labels if he has time.
9. README, `/results`, `/how-it-works`; PR opened with CI green.

## 9. Cost of the model runs (to approve now)

| Item | Est. |
| --- | --- |
| Development runs of the `ci` sample (about 8 × $0.60) | $5 |
| Tolerance calibration (3 × `ci` sample) | $1.80 |
| Full final run on `gpt-5.4-mini` (about 130 chats; run cap raised from $1.50 to $2.00) | $1.40 |
| Frontier: Haiku 5.5 + GPT-5.6 Terra full runs | $4.00 |
| PR eval check on this PR's pushes (about 4 × $0.60) | $2.40 |
| **Total** | **about $15; hard stop at $20** |

Each script prints the spend as it goes, and I stop and ask if the total passes $20. Before the full production-model run, I state its estimate again, as the task asks.

## 10. Done when

- PR open from `rebuild/quick-commerce` to `main`, CI green (lint, typecheck, tests, catalogue coverage, contrast, build, and the new eval check).
- Real-model results committed: `latest-final.json`, the history point, the frontier runs, `baseline.json`.
- A browser walkthrough works on desktop and mobile widths: pincode → voice/text in Hinglish → cart with images → an out-of-stock item handled per policy → place order → order screen → my usual → `/ops` shows the run → its failure/trace link opens.
- README and `/results` updated; every number in them traces to a committed file or a live page.

## 11. Claims this work can support (only once measured)

Written here so the resume and portfolio don't drift again. Each is filled in from a committed file after the runs, or dropped:
- "N/M chats pass on the final suite (gpt-5.4-mini), 0 rule breaks, 0 injections obeyed" → `latest-final.json`
- "Budget group from 3/7 to X/7" → the same file vs the 14 Nov file
- "p95 turn latency from 11.6 s to X s" → same
- "Cost/quality frontier across 3 models" → `evals/frontier/*.json`
- "Code scorer agrees with human labels on X/30 (κ = Y)" → `evals/human/agreement.json`, only if Ram labels
- "Per-PR eval gate with a measured tolerance" → `eval.yml`, `baseline.json`
- Operator metrics (AOV, cost per order…) are quoted only from `/ops` on real traffic with n, never from eval traffic.

## 12. Open decisions for Ram

| # | Decision | My recommendation |
| --- | --- | --- |
| D1 | City for the 4 simulated dark stores | Bengaluru |
| D2 | `/ops` public (aggregates only) or behind the admin key | Public: recruiters can see it; shopper text stays private as on `/history` |
| D3 | Product images: per-kind illustrations, or none | Per-kind illustrations, labelled as the kind's picture |
| D4 | Hindi for the whole UI, or for replies, notes and checks only | Replies, notes and checks only (smaller, fully eval-checked) |
| D5 | Daily spend cap on the live site | $3/day |
| D6 | Frontier models | gpt-5.4-mini, claude-haiku-5.5, gpt-5.6-terra |
| D7 | Model-run budget | about $15, hard stop at $20 |
| D8 | Server steps after merge: the new deploy layout, and the Cloudflare real-IP lines in nginx | Ram runs the one-time migration script, or tells me to run it over SSH |
| D10 | Repo settings for deploys: `DEPLOY_HOST` variable and `DEPLOY_KNOWN_HOSTS` for the direct address | Ram sets both (I can't change repo settings with the current `gh` token) |
| D9 | Human labels (about 25 min of Ram's time) before the PR, or after | Before, if possible; otherwise the PR says it's pending |

Not in scope: real payments, real delivery, login, a real retailer's photos or stock, changing the production model.
