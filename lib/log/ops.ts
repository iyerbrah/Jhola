/**
 * The numbers behind /ops: how real shoppers' runs went over the last N days, each with the count it is
 * out of. Computed from the request log (Postgres); nothing here is seeded or estimated.
 *
 * A run is one chat (its turns share meta.session_id). Its outcome is its last turn's: "ready" when that
 * turn's cart passed every check of lib/cart/ready.ts. Only totals and coarse reasons leave this file;
 * the example links go to /history/<run>, which is public already.
 */
import { detectLang, type Lang } from "../lang";
import { ensureSchema, getSql, type Sql } from "./db";

export type FailureRow = { reason: string; runs: number; example: string };

export type Ops = {
  days: number;
  funnel: {
    /** Runs with at least one chat message. */
    runs: number;
    /** Runs whose last turn ended with a cart ready to order. */
    ready: number;
    /** Runs the shopper ordered ("Looks good, I'm done"). */
    ordered: number;
  };
  orders: {
    n: number;
    avg_total: number | null;
    median_total: number | null;
    /** Orders whose run had a budget, the median of total ÷ budget, and the share at or under it. */
    with_budget: number;
    median_budget_use: number | null;
    within_budget: number | null;
    /** Orders that began from "my usual". */
    reorders: number;
  };
  cost: {
    total_usd: number;
    /** Everything the model cost in the window, divided by the orders placed in it. */
    per_order_usd: number | null;
    per_turn_usd: number | null;
  };
  latency: { turns: number; p50_ms: number | null; p95_ms: number | null };
  /** The language of each run's first message. */
  languages: Record<Lang, number>;
  /** Why runs ended not ready, worst first; each run counts once per reason. */
  failures: FailureRow[];
};

const num = (v: unknown): number | null => (v == null ? null : Number(v));

/**
 * A reason from lib/cart/ready.ts (or a failed turn) reduced to its kind: product names and amounts are
 * the shopper's own words, so they stay out of a public page.
 */
export function failureKind(reason: string): string {
  const r = reason.trim();
  const ended = r.match(/^the turn ended (\w+)/);
  if (ended) return ended[1] === "confirm" ? "waiting for the shopper's yes" : ended[1] === "question" ? "asked the shopper a question" : `turn ended: ${ended[1].replace(/_/g, " ")}`;
  if (r.startsWith("checklist:")) {
    const label = r.slice("checklist:".length).trim().toLowerCase();
    for (const k of ["budget", "allerg", "diet", "stock", "price", "rule"]) if (label.includes(k)) return `failed check: ${k === "allerg" ? "allergy" : k}`;
    return "failed check: other";
  }
  if (r.startsWith("no product for")) return "a need with no product";
  if (r.startsWith("planned but not in the cart")) return "planned item missing from the cart";
  if (r.startsWith("not orderable")) return "an item not orderable as listed";
  if (r.startsWith("bought in the wrong unit")) return "wrong unit";
  if (r === "no reply") return "no reply";
  if (r === "the cart is empty") return "empty cart";
  if (r.startsWith("error:")) return `error: ${r.slice(6).trim().replace(/_/g, " ")}`;
  return "other";
}

/** Counts each run once per kind of reason, worst first, with the newest run as the example. */
export function groupFailures(rows: { session_id: string; reasons: string[] }[], limit = 8): FailureRow[] {
  const by = new Map<string, { runs: number; example: string }>();
  for (const row of rows) {
    for (const kind of new Set(row.reasons.map(failureKind))) {
      const g = by.get(kind);
      if (g) g.runs++;
      else by.set(kind, { runs: 1, example: row.session_id });
    }
  }
  return [...by].map(([reason, g]) => ({ reason, ...g })).sort((a, b) => b.runs - a.runs || a.reason.localeCompare(b.reason)).slice(0, limit);
}

export function countLanguages(messages: string[]): Record<Lang, number> {
  const out: Record<Lang, number> = { en: 0, hinglish: 0, hi: 0 };
  for (const m of messages) out[detectLang(m)]++;
  return out;
}

export async function queryOps(sql: Sql, days = 30): Promise<Ops> {
  await ensureSchema(sql);
  const since = sql`((date_trunc('day', now() at time zone 'Asia/Kolkata') - make_interval(days => ${days - 1})) at time zone 'Asia/Kolkata')`;
  const turns = sql`select * from requests where kind = 'agent' and meta ->> 'chat' = 'true' and meta ? 'session_id' and created_at >= ${since}`;

  // Each run's last turn (failed turns included: a run that ended on an error didn't end ready).
  const last = sql`
    select distinct on (meta ->> 'session_id') meta ->> 'session_id' as sid, status, error_kind, (meta ->> 'ready')::boolean as ready, meta -> 'not_ready' as not_ready, created_at
    from (${turns}) t
    order by meta ->> 'session_id', created_at desc`;
  const ordersIn = sql`select distinct on (session_id) * from orders where created_at >= ${since} order by session_id, created_at desc`;

  const [f] = await sql`
    select (select count(*)::int from (${last}) l)                              as runs,
           (select count(*)::int from (${last}) l where l.ready)                as ready,
           (select count(*)::int from (${ordersIn}) o)                          as ordered`;

  const [o] = await sql`
    select count(*)::int                                                               as n,
           avg(total)::float8                                                          as avg_total,
           percentile_cont(0.5) within group (order by total)::float8                  as median_total,
           count(*) filter (where budget_inr > 0)::int                                 as with_budget,
           (percentile_cont(0.5) within group (order by total::float8 / budget_inr) filter (where budget_inr > 0))::float8 as median_budget_use,
           (avg((total <= budget_inr)::int) filter (where budget_inr > 0))::float8     as within_budget,
           count(*) filter (where reorder)::int                                        as reorders
    from orders where created_at >= ${since}`;

  const [c] = await sql`
    select coalesce(sum(cost_usd), 0)::float8                                          as total_usd,
           (avg(cost_usd) filter (where status <> 'error'))::float8                    as per_turn_usd,
           count(*) filter (where status <> 'error')::int                              as turns,
           percentile_disc(0.5)  within group (order by latency_ms) filter (where status <> 'error') as p50_ms,
           percentile_disc(0.95) within group (order by latency_ms) filter (where status <> 'error') as p95_ms
    from requests where kind = 'agent' and created_at >= ${since}`;

  const firsts = await sql`
    select distinct on (meta ->> 'session_id') query from (${turns}) t where query is not null
    order by meta ->> 'session_id', created_at asc`;

  const notReady = await sql`
    select sid, status, error_kind, not_ready from (${last}) l
    where l.ready is not true
    order by created_at desc
    limit 2000`;

  const failures = groupFailures(
    notReady.map((r) => ({
      session_id: r.sid as string,
      reasons:
        r.status === "error"
          ? [`error: ${r.error_kind ?? "unexpected"}`]
          : Array.isArray(r.not_ready) && r.not_ready.length
            ? (r.not_ready as string[])
            : [`the turn ended ${r.status}`],
    })),
  );

  return {
    days,
    funnel: { runs: f.runs, ready: f.ready, ordered: f.ordered },
    orders: {
      n: o.n,
      avg_total: num(o.avg_total),
      median_total: num(o.median_total),
      with_budget: o.with_budget,
      median_budget_use: num(o.median_budget_use),
      within_budget: num(o.within_budget),
      reorders: o.reorders,
    },
    cost: { total_usd: Number(c.total_usd), per_order_usd: o.n ? Number(c.total_usd) / o.n : null, per_turn_usd: num(c.per_turn_usd) },
    latency: { turns: c.turns, p50_ms: num(c.p50_ms), p95_ms: num(c.p95_ms) },
    languages: countLanguages(firsts.map((r) => r.query as string)),
    failures,
  };
}

const memo = globalThis as unknown as { __jholaOps?: { at: number; ops: Ops } };

/** The /ops numbers, at most a minute old, or null when there's no database (your own machine). */
export async function loadOps(): Promise<Ops | null> {
  const sql = getSql();
  if (!sql) return null;
  if (memo.__jholaOps && Date.now() - memo.__jholaOps.at < 60_000) return memo.__jholaOps.ops;
  const ops = await queryOps(sql);
  memo.__jholaOps = { at: Date.now(), ops };
  return ops;
}
