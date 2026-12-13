/**
 * npm run eval:promote -- evals/chat/results/<time>-final.json [--note="..."]
 *
 * Makes a full run of the final suite the site's latest run (evals/chat/results/latest-final.json, which
 * /results shows) and adds it to the history, as a plain full run would have. Used after a frontier run
 * (--frontier), so the model chosen from the frontier needs no second paid run.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { allScenarios } from "../evals/chatScenarios";
import { appendHistory, HISTORY_FILE, historyEntry, LATEST_FILE, type HistoryEntry } from "../evals/history";

const file = process.argv[2];
const note = process.argv.find((a) => a.startsWith("--note="))?.slice(7) ?? "";
if (!file || !existsSync(file)) {
  console.error("Usage: npm run eval:promote -- <results file of a full final-suite run> [--note=\"what changed\"]");
  process.exit(1);
}
const run = JSON.parse(readFileSync(file, "utf8"));
const final = allScenarios("final");
if (run.meta?.suite !== "final" || run.meta?.ci || run.meta?.skipped?.length || run.summary?.scenarios !== final.length) {
  console.error(`${file} isn't a complete run of the final suite (${final.length} chats), so it can't be the site's latest run.`);
  process.exit(1);
}
writeFileSync(LATEST_FILE, JSON.stringify({ ...run, meta: { ...run.meta, note: note || run.meta.note || "" } }, null, 1) + "\n");
const history: HistoryEntry[] = existsSync(HISTORY_FILE) ? JSON.parse(readFileSync(HISTORY_FILE, "utf8")) : [];
const next = appendHistory(history, historyEntry({ ran_at: run.meta.ran_at, model: run.meta.model, commit: run.meta.commit ?? null, note: note || run.meta.note || "", spent_usd: run.meta.spent_usd, summary: run.summary }));
writeFileSync(HISTORY_FILE, JSON.stringify(next, null, 1) + "\n");
console.log(`${LATEST_FILE} is now the ${run.meta.model} run of ${run.meta.ran_at}; added run ${next.length} to ${HISTORY_FILE}.`);
