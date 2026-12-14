/**
 * Files candidate eval cases from the run log: runs rated 1–2 stars, given a 👎, left not ready or given up
 * become scenarios in evals/chat/candidates.json, with `status: "candidate"` and no checks yet
 * (lib/log/candidates.ts). Cases already in the file are kept as they are.
 *
 *   DATABASE_URL=postgres://… npx tsx scripts/file-candidates.ts [--days=30]
 *
 * It reads DATABASE_URL from the environment only, never from .env, so it can't reach a database by
 * accident. Point it at a copy or a staging database, not production. It changes no rows (like the app,
 * it creates missing tables on an empty database).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { mergeCandidates, selectCandidates, type CandidateScenario } from "../lib/log/candidates";
import { getSql } from "../lib/log/db";
import { createPgRequestLog } from "../lib/log/requestLog";

const OUT = "evals/chat/candidates.json";

async function main() {
  const days = Number(process.argv.find((a) => a.startsWith("--days="))?.slice(7) ?? 30);
  if (!process.env.DATABASE_URL) {
    console.log(
      [
        "No DATABASE_URL in the environment, so there's no run log to read.",
        "",
        "Run it against a copy or a staging database (it changes no rows):",
        "  DATABASE_URL=postgres://user:pass@host/db npx tsx scripts/file-candidates.ts --days=30",
        "",
        `It writes ${OUT}: one scenario per run rated 1–2 stars, given a thumbs down, left not ready or`,
        "given up, with the shopper's messages (phone numbers and emails masked) and no checks yet.",
      ].join("\n"),
    );
    return;
  }
  if (!Number.isFinite(days) || days <= 0) throw new Error(`--days must be a positive number, got ${days}`);
  const sql = getSql();
  if (!sql) throw new Error("couldn't connect: DATABASE_URL is set but no pool was made");
  try {
    const { runs } = await createPgRequestLog(sql).exportLogs(days);
    const fresh = selectCandidates(runs);
    const saved: CandidateScenario[] = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : [];
    const merged = mergeCandidates(saved, fresh);
    writeFileSync(OUT, JSON.stringify(merged, null, 1) + "\n");
    console.log(`${runs.length} runs in the last ${days} days, ${fresh.length} went badly, ${merged.length - saved.length} new candidates. Wrote ${OUT} (${merged.length} in all).`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
