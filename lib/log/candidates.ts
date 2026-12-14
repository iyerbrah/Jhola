/**
 * Candidate eval cases from real runs: the runs that went badly become chats to add to the eval.
 *
 * A run is picked when the shopper rated it 1 or 2 stars, gave a reply a 👎, its last cart wasn't ready to
 * order, or a turn gave up or failed. Each becomes a scenario in the shape of evals/chat/scenarios.json, with
 * the shopper's messages as its turns, but `status: "candidate"` and no checks: a person reads it, decides
 * what the right cart would have been, writes the checks and moves it into the suite. Phone numbers and
 * emails are masked again here, so a candidate file is safe to commit even if the log held one.
 *
 * Pure: runs in, candidates out. scripts/file-candidates.ts reads the log and writes evals/chat/candidates.json.
 */
import { maskPii } from "./requestLog";
import type { RunDetail } from "./runs";

export type CandidateReason = "low_rating" | "thumbs_down" | "not_ready" | "gave_up" | "error";

export type CandidateScenario = {
  id: string;
  group: "candidate";
  /** Real runs start from an empty chat (or a saved order, which the eval can't replay yet). */
  start: null;
  turns: string[];
  /** None yet: a person writes them when the case joins the suite. */
  checks: [];
  status: "candidate";
  why: CandidateReason[];
  source: {
    session_id: string;
    last_at: string;
    stars: number | null;
    comment: string | null;
    /** Why the last cart wasn't ready, as logged. */
    not_ready: string[];
    /** The agent's last reply, for whoever triages it. */
    last_reply: string | null;
  };
};

export type CandidateOptions = {
  /** Highest star rating that counts as low. */
  maxStars?: number;
  /** Turns kept per candidate: eval chats are short. */
  maxTurns?: number;
};

/** Why a run should become a candidate, or [] when it went fine. */
export function reasonsFor(run: RunDetail, maxStars = 2): CandidateReason[] {
  const s = run.summary;
  const why: CandidateReason[] = [];
  if (s.order?.stars != null && s.order.stars <= maxStars) why.push("low_rating");
  if (s.down > 0) why.push("thumbs_down");
  if (s.ready === false) why.push("not_ready");
  if (s.gave_up > 0 || run.turns.some((t) => t.status === "gave_up")) why.push("gave_up");
  if (run.turns.some((t) => t.status === "error")) why.push("error");
  return why;
}

/** The candidate's id: stable for a run, so filing twice doesn't duplicate it. */
export const candidateId = (sessionId: string) => `cand-${sessionId.slice(0, 8).toLowerCase()}`;

/** Runs that went badly, as candidate scenarios, newest first. Runs without their messages (a public view) are skipped. */
export function selectCandidates(runs: RunDetail[], opts: CandidateOptions = {}): CandidateScenario[] {
  const maxStars = opts.maxStars ?? 2;
  const maxTurns = opts.maxTurns ?? 6;
  const out: CandidateScenario[] = [];
  const seen = new Set<string>();
  const sorted = [...runs].sort((a, b) => b.summary.last_at.localeCompare(a.summary.last_at));
  for (const run of sorted) {
    const why = reasonsFor(run, maxStars);
    if (!why.length) continue;
    const turns = [...run.turns].sort((a, b) => a.at.localeCompare(b.at));
    const messages = turns
      .map((t) => maskPii(t.private?.message ?? "").trim())
      .filter(Boolean)
      .slice(0, maxTurns);
    if (!messages.length) continue;
    // The same chat twice (a shopper retrying) is one case.
    const key = messages.join("\n").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const last = turns.at(-1);
    out.push({
      id: candidateId(run.summary.session_id),
      group: "candidate",
      start: null,
      turns: messages,
      checks: [],
      status: "candidate",
      why,
      source: {
        session_id: run.summary.session_id,
        last_at: run.summary.last_at,
        stars: run.summary.order?.stars ?? null,
        comment: run.summary.order?.comment ? maskPii(run.summary.order.comment) : null,
        not_ready: (last?.private?.not_ready ?? []).map(maskPii),
        last_reply: last?.private?.reply ? maskPii(last.private.reply) : null,
      },
    });
  }
  return out;
}

/** Adds new candidates to a saved list: a case already there (by id) is kept as it is, since someone may be editing it. */
export function mergeCandidates(saved: CandidateScenario[], fresh: CandidateScenario[]): CandidateScenario[] {
  const ids = new Set(saved.map((c) => c.id));
  return [...saved, ...fresh.filter((c) => !ids.has(c.id))];
}
