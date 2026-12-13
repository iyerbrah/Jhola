import { randomBytes, randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chatRecord } from "@/lib/chat/log";
import { solveSession, type ChatTurnResult } from "@/lib/chat/loop";
import { diffCarts } from "@/lib/cart/diff";
import type { Sql } from "@/lib/log/db";
import { countLanguages, failureKind, groupFailures, queryOps } from "@/lib/log/ops";
import { createPgRequestLog, errorRecord, type RequestRecord } from "@/lib/log/requestLog";
import { ctx, pastaNeeds, session } from "./cartFixtures";

describe("/ops reasons and languages", () => {
  it("reduces a reason to its kind, keeping the shopper's words out", () => {
    expect(failureKind("no product for paneer (none in stock)")).toBe("a need with no product");
    expect(failureKind("checklist: Under ₹300")).toBe("failed check: other");
    expect(failureKind("checklist: Within budget")).toBe("failed check: budget");
    expect(failureKind("checklist: No nuts (allergy)")).toBe("failed check: allergy");
    expect(failureKind("the turn ended confirm (needs_yes)")).toBe("waiting for the shopper's yes");
    expect(failureKind("the turn ended gave_up (max_steps)")).toBe("turn ended: gave up");
    expect(failureKind("planned but not in the cart: eggs")).toBe("planned item missing from the cart");
    expect(failureKind("error: provider_error")).toBe("error: provider error");
    expect(failureKind("something new")).toBe("other");
  });

  it("counts each run once per kind, worst first, with the newest run as the example", () => {
    const rows = [
      { session_id: "new", reasons: ["no product for a", "no product for b", "checklist: Within budget"] },
      { session_id: "old", reasons: ["no product for c"] },
      { session_id: "x", reasons: ["no reply"] },
    ];
    expect(groupFailures(rows)).toEqual([
      { reason: "a need with no product", runs: 2, example: "new" },
      { reason: "failed check: budget", runs: 1, example: "new" },
      { reason: "no reply", runs: 1, example: "x" },
    ]);
  });

  it("tells English, Hinglish and Hindi apart", () => {
    expect(countLanguages(["pasta for 4 people", "do kilo pyaaz aur ek litre doodh chahiye", "दो किलो प्याज़"])).toEqual({ en: 1, hinglish: 1, hi: 1 });
  });
});

// ---------- Against a real Postgres (CI runs one; locally, set TEST_DATABASE_URL to try) ----------

const url = process.env.TEST_DATABASE_URL;
const before = solveSession(session(pastaNeeds()), ctx);
const result = (cost: number, latency: number): ChatTurnResult => ({
  status: "done",
  stop_reason: "finished",
  reply: "Done.",
  question: null,
  session: before.session,
  cart: before.cart,
  checks: before.checks,
  diff: diffCarts(null, before.cart),
  note: [],
  pending: null,
  meta: { trace_id: "t", finished_by: "code", model: "m", model_calls: 1, tool_calls: 1, latency_ms: latency, cost_usd: cost, cost_inr: 0, steps: [], input_tokens: 0, cached_tokens: 0, output_tokens: 0 },
});
const turn = (sid: string, message: string, ready: boolean, notReady: string[], opts: { cost?: number; ms?: number; at?: Date } = {}): RequestRecord => {
  const r = chatRecord({ id: randomUUID(), parent_id: null, session_id: sid, visitor: "v", message, before: before.cart, result: result(opts.cost ?? 0.01, opts.ms ?? 2000), cached: false });
  return { ...r, created_at: opts.at, meta: { ...r.meta, ready, not_ready: notReady } };
};

describe.skipIf(!url)("/ops numbers from Postgres", () => {
  const schema = `t_${randomBytes(6).toString("hex")}`;
  let admin: Sql;
  let sql: Sql;
  beforeAll(async () => {
    admin = postgres(url!, { onnotice: () => {} });
    await admin.unsafe(`create schema ${schema}`);
    sql = postgres(url!, { onnotice: () => {}, transform: { undefined: null }, connection: { search_path: schema } });
  });
  afterAll(async () => {
    await sql?.end();
    await admin?.unsafe(`drop schema if exists ${schema} cascade`);
    await admin?.end();
  });

  it("is honest when there's nothing yet", async () => {
    const ops = await queryOps(sql);
    expect(ops.funnel).toEqual({ runs: 0, ready: 0, ordered: 0 });
    expect(ops.orders).toMatchObject({ n: 0, avg_total: null, within_budget: null });
    expect(ops.cost.per_order_usd).toBeNull();
    expect(ops.failures).toEqual([]);
  });

  it("counts the funnel, orders against budget, cost per order, latency, languages and reasons", async () => {
    const log = createPgRequestLog(sql);
    const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
    const earlier = new Date(Date.now() - 60_000);
    // a: not ready, then ready, then ordered under budget. b: ready, ordered over budget (a reorder). c: never ready.
    await log.record(turn(a, "pasta for 4", false, ["no product for basil (none)"], { at: earlier, cost: 0.02, ms: 1000 }));
    await log.record(turn(a, "add basil", true, [], { cost: 0.01, ms: 3000 }));
    await log.record(turn(b, "do kilo pyaaz aur ek litre doodh chahiye", true, [], { cost: 0.01, ms: 5000 }));
    await log.record(turn(c, "दो किलो प्याज़", false, ["checklist: Within budget", "no product for x (y)"], { cost: 0.02, ms: 9000 }));
    await log.record(errorRecord({ id: randomUUID(), kind: "agent", visitor: "v", query: "boom", error_kind: "unexpected", latency_ms: 50 }));
    const order = (sid: string, total: number, budget: number | null, reorder = false) =>
      log.placeOrder({ id: randomUUID(), number: "JH-000001", session_id: sid, request_id: null, visitor: "v", total, items: 3, lines: [], failed: [], messages: 2, budget_inr: budget, reorder });
    await order(a, 450, 500);
    await order(b, 660, 600, true);

    const ops = await queryOps(sql);
    expect(ops.funnel).toEqual({ runs: 3, ready: 2, ordered: 2 });
    expect(ops.orders).toMatchObject({ n: 2, avg_total: 555, median_total: 555, with_budget: 2, within_budget: 0.5, reorders: 1 });
    expect(ops.orders.median_budget_use).toBeCloseTo((0.9 + 1.1) / 2, 6);
    expect(ops.cost.total_usd).toBeCloseTo(0.06, 6);
    expect(ops.cost.per_order_usd).toBeCloseTo(0.03, 6);
    expect(ops.latency).toEqual({ turns: 4, p50_ms: 3000, p95_ms: 9000 });
    expect(ops.languages).toEqual({ en: 1, hinglish: 1, hi: 1 });
    expect(ops.failures).toEqual([
      { reason: "a need with no product", runs: 1, example: c },
      { reason: "failed check: budget", runs: 1, example: c },
    ]);
  });
});
