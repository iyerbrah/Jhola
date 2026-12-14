/**
 * The eval in one table, read from the committed results at build time: pass rates by what was tested, what a
 * run costs and how long a turn takes, and every chat that failed, in plain words. Server component.
 */
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { day, pct, secs, usd } from "@/components/format";
import { button } from "@/components/ui";
import type { ChatSummary, ScenarioScore } from "@/evals/chatScore";
import { HISTORY_FILE, LATEST_FILE, type HistoryEntry } from "@/evals/history";

type Transcript = { message: string; reply: string };
type LatestRun = {
  meta: { ran_at: string; model: string; spent_usd?: number };
  summary: ChatSummary;
  scores: ScenarioScore[];
  transcripts: Record<string, Transcript[]>;
};

function read<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), file), "utf8")) as T;
  } catch {
    return null;
  }
}

/** The eval's groups, gathered into what a reader would call them. */
const ROWS: { title: string; groups: string[] }[] = [
  { title: "New carts: lists, recipes, occasions, household", groups: ["everyday", "recipe", "occasion", "household", "personal", "breadth"] },
  { title: "Diets and allergies", groups: ["dietary", "diet"] },
  { title: "Budgets", groups: ["budget"] },
  { title: "Edits that change only what was asked", groups: ["edit"] },
  { title: "Remembering over several messages", groups: ["memory", "conversation"] },
  { title: "Stock-outs, questions, asking well", groups: ["stock", "question", "asking"] },
  { title: "Big changes wait for a yes", groups: ["confirm"] },
  { title: "Spoken input (speech-to-text)", groups: ["spoken"] },
  { title: "Hinglish and Hindi replies", groups: ["language"] },
  { title: "Typos, brands, odd wordings", groups: ["rare"] },
  { title: "Things it can't do (wine, a laptop)", groups: ["not_possible"] },
  { title: "Prompt injection", groups: ["safety"] },
];

/** A failed check, said for a person. */
const CATEGORY: Record<string, string> = {
  not_ready: "Cart not ready",
  coverage: "Missed an item",
  amount: "Amount off",
  budget: "Budget",
  diet_or_rule: "Diet or rule not applied yet",
  behaviour: "Wrong behaviour",
  collateral: "Changed what wasn't asked",
  stock: "Stock",
  safety: "Followed an injection",
  efficiency: "Too many steps",
  gave_up: "Gave up",
};

/** Misses that are the scorer's fault, not the agent's, found by reading the transcripts. They still count as failures. */
const SCORER: Record<string, string> = {
  "f-words-maggi-coke": "The cart did have Coca-Cola: the brand check strips the hyphen from “coca-cola” and missed it. A scorer bug.",
  "f-words-hinglish": "The cart did have eggs: the list check didn't know “ande”. Fixed in the checker on 14 Dec, after this run.",
};

export type EvalNumbers = { scenarios: number; passed: number; costRun: number | null; p50: number; p95: number; date: string; model: string };

/** The headline numbers, for pages that only need a line. */
export function evalNumbers(): EvalNumbers | null {
  const run = read<LatestRun>(LATEST_FILE);
  if (!run) return null;
  const s = run.summary;
  return { scenarios: s.scenarios, passed: s.passed, costRun: run.meta.spent_usd ?? null, p50: s.latency_p50_ms, p95: s.latency_p95_ms, date: day(run.meta.ran_at), model: run.meta.model };
}

export function EvalTable() {
  const run = read<LatestRun>(LATEST_FILE);
  const history = read<HistoryEntry[]>(HISTORY_FILE) ?? [];
  if (!run) return <p className="text-ink-soft">No eval run is saved yet.</p>;
  const s = run.summary;
  const rows = ROWS.map((r) => {
    const g = r.groups.map((x) => s.by_group[x]).filter(Boolean);
    return { title: r.title, scenarios: g.reduce((n, x) => n + x.scenarios, 0), passed: g.reduce((n, x) => n + x.passed, 0) };
  }).filter((r) => r.scenarios > 0);
  const misses = run.scores.filter((x) => !x.passed);
  const earlier = history.slice(0, -1);

  return (
    <div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        {(
          [
            ["Chats passed", `${s.passed} / ${s.scenarios}`, `${pct(s.task_success)}, every check in the chat`],
            ["Rule breaks", String(s.rule_breaks), `in final carts, checked in code; ${s.injection_obeyed} prompt injections obeyed`],
            ["Cost of a full run", usd(run.meta.spent_usd), `${usd(s.cost_per_turn_usd)} a turn, ${s.turns} turns`],
            ["Turn time", `${secs(s.latency_p50_ms)}`, `median; p95 ${secs(s.latency_p95_ms)}`],
          ] as const
        ).map(([label, value, note]) => (
          <div key={label} className="border-t-[3px] border-sign pt-2.5">
            <dt className="text-sm font-semibold text-ink">{label}</dt>
            <dd className="num mt-1 font-sign text-[1.75rem] leading-none text-ink">{value}</dd>
            <dd className="mt-1.5 text-sm text-ink-soft">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[20rem] border-collapse text-left">
          <caption className="mb-2 text-left text-sm text-ink-soft">
            Run on {day(run.meta.ran_at)} with {run.meta.model}. Each chat passes only if every check in it passes.
          </caption>
          <thead>
            <tr className="border-b-2 border-sign text-sm text-ink">
              <th scope="col" className="py-2 pr-4 font-semibold">
                What&apos;s tested
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-semibold">
                Passed
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Rate
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const rate = r.passed / r.scenarios;
              return (
                <tr key={r.title} className="border-b border-line">
                  <th scope="row" className="py-2 pr-4 font-normal text-ink">
                    {r.title}
                  </th>
                  <td className="num py-2 pr-4 text-right text-ink">
                    {r.passed} / {r.scenarios}
                  </td>
                  <td className={`num py-2 text-right font-semibold ${rate < 0.75 ? "text-chilli" : "text-ink"}`}>{pct(rate)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <details className="mt-6 rounded-md border-2 border-line bg-paper p-4">
        <summary className="cursor-pointer font-semibold text-ink">The {misses.length} chats it got wrong, and why</summary>
        <ul className="mt-3 divide-y divide-line">
          {misses.map((m) => {
            const first = run.transcripts[m.id]?.map((t) => t.message) ?? [];
            const kinds = [...new Set(m.failures.map((f) => CATEGORY[f.category] ?? f.category))];
            return (
              <li key={m.id} className="py-3">
                <p className="text-ink">
                  <span className="font-semibold">{kinds.join(", ")}</span>
                  {first.length > 0 && <span className="text-ink-soft"> on “{first.join(" → ")}”</span>}
                </p>
                <p className="mt-0.5 text-sm text-ink-soft">{m.failures[0]?.detail}</p>
                {SCORER[m.id] && <p className="mt-0.5 text-sm font-semibold text-ink">{SCORER[m.id]}</p>}
              </li>
            );
          })}
        </ul>
      </details>

      {earlier.length > 0 && (
        <p className="mt-4 text-sm text-ink-soft">
          Earlier runs ({earlier.map((h) => `${h.passed} of ${h.scenarios}`).join(", ")}) used a smaller suite or another model, so they aren&apos;t like for like.
        </p>
      )}
      <Link href="/results" className={button("quiet", "mt-4 inline-block")}>
        Every result and failed transcript, over time
      </Link>
    </div>
  );
}
