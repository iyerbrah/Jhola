import { describe, expect, it } from "vitest";
import { candidateId, mergeCandidates, reasonsFor, selectCandidates } from "@/lib/log/candidates";
import type { OrderView, RunDetail, RunSummary, TurnView } from "@/lib/log/runs";

const summary = (o: Partial<RunSummary> = {}): RunSummary => ({
  session_id: "aaaaaaaa-0000-4000-8000-000000000001",
  started_at: "2026-12-10T10:00:00.000Z",
  last_at: "2026-12-10T10:05:00.000Z",
  turns: 1,
  model_calls: 2,
  tool_calls: 2,
  latency_ms: 4000,
  slowest_ms: 4000,
  cost_usd: 0.001,
  input_tokens: 0,
  cached_tokens: 0,
  output_tokens: 0,
  code_finished: 1,
  gave_up: 0,
  ready: true,
  up: 0,
  down: 0,
  order: null,
  ...o,
});

const turn = (message: string, at: string, o: Partial<TurnView> = {}, priv: Partial<NonNullable<TurnView["private"]>> = {}): TurnView => ({
  id: `t-${at}`,
  at,
  status: "done",
  stop_reason: "finished",
  cached: false,
  finished_by: "code",
  latency_ms: 4000,
  cost_usd: 0.001,
  input_tokens: null,
  cached_tokens: null,
  output_tokens: null,
  model_calls: 2,
  tool_calls: 2,
  ready: true,
  failed_checks: 0,
  up: 0,
  down: 0,
  cart: { total: 200, items: 3 },
  steps: [],
  ...o,
  private: { message, reply: "Your cart is ready.", not_ready: [], lines: [], ...priv },
});

const order = (stars: number | null, comment: string | null = null): OrderView => ({
  number: "J-1",
  at: "2026-12-10T10:05:00.000Z",
  total: 200,
  items: 3,
  messages: 1,
  failed_checks: 0,
  stars,
  comment,
  name: null,
});

const run = (s: Partial<RunSummary>, turns: TurnView[]): RunDetail => ({ summary: summary(s), turns });

describe("reasonsFor", () => {
  it("passes a run that went fine", () => {
    expect(reasonsFor(run({ order: order(5) }, [turn("milk and bread", "2026-12-10T10:00:00Z")]))).toEqual([]);
  });

  it("picks ratings of 2 stars or fewer, but not 3", () => {
    expect(reasonsFor(run({ order: order(2) }, []))).toEqual(["low_rating"]);
    expect(reasonsFor(run({ order: order(1) }, []))).toEqual(["low_rating"]);
    expect(reasonsFor(run({ order: order(3) }, []))).toEqual([]);
    expect(reasonsFor(run({ order: order(null) }, []))).toEqual([]);
  });

  it("picks not-ready carts, give-ups and thumbs down", () => {
    expect(reasonsFor(run({ ready: false }, []))).toEqual(["not_ready"]);
    expect(reasonsFor(run({ gave_up: 1 }, []))).toEqual(["gave_up"]);
    expect(reasonsFor(run({}, [turn("x", "2026-12-10T10:00:00Z", { status: "gave_up" })]))).toEqual(["gave_up"]);
    expect(reasonsFor(run({ down: 1 }, []))).toEqual(["thumbs_down"]);
  });

  it("doesn't count a run whose readiness wasn't judged as not ready", () => {
    expect(reasonsFor(run({ ready: null }, []))).toEqual([]);
  });
});

describe("selectCandidates", () => {
  it("turns a bad run into a scenario with no checks, its messages in order", () => {
    const r = run({ ready: false, order: order(1, "it forgot the eggs") }, [
      turn("make it 6 people", "2026-12-10T10:02:00Z", {}, { reply: "Done.", not_ready: ["planned but not in the cart: ande 6 pcs"] }),
      turn("doodh, dahi aur ande chahiye", "2026-12-10T10:00:00Z"),
    ]);
    const [c] = selectCandidates([r]);
    expect(c).toEqual({
      id: "cand-aaaaaaaa",
      group: "candidate",
      start: null,
      turns: ["doodh, dahi aur ande chahiye", "make it 6 people"],
      checks: [],
      status: "candidate",
      why: ["low_rating", "not_ready"],
      source: {
        session_id: "aaaaaaaa-0000-4000-8000-000000000001",
        last_at: "2026-12-10T10:05:00.000Z",
        stars: 1,
        comment: "it forgot the eggs",
        not_ready: ["planned but not in the cart: ande 6 pcs"],
        last_reply: "Done.",
      },
    });
  });

  it("skips good runs", () => {
    expect(selectCandidates([run({ order: order(4) }, [turn("milk", "2026-12-10T10:00:00Z")])])).toEqual([]);
  });

  it("masks phone numbers and emails in messages, replies, reasons and comments", () => {
    const r = run({ ready: false, order: order(2, "call me on 98765 43210") }, [
      turn("deliver to ram@example.com, call +91 98765 43210", "2026-12-10T10:00:00Z", {}, { reply: "I can't call 9876543210", not_ready: ["note for a@b.co"] }),
    ]);
    const [c] = selectCandidates([r]);
    expect(c.turns).toEqual(["deliver to [email], call [phone]"]);
    expect(c.source.comment).toBe("call me on [phone]");
    expect(c.source.last_reply).toBe("I can't call [phone]");
    expect(c.source.not_ready).toEqual(["note for [email]"]);
    expect(JSON.stringify(c)).not.toMatch(/98765|example\.com/);
  });

  it("skips runs without their messages (a public view) and empty messages", () => {
    const pub: RunDetail = { summary: summary({ ready: false }), turns: [{ ...turn("x", "2026-12-10T10:00:00Z"), private: undefined }] };
    expect(selectCandidates([pub])).toEqual([]);
    expect(selectCandidates([run({ ready: false }, [turn("   ", "2026-12-10T10:00:00Z")])])).toEqual([]);
  });

  it("keeps the same chat once, newest first, and caps its turns", () => {
    const a = run({ session_id: "11111111-0000-4000-8000-000000000000", last_at: "2026-12-11T00:00:00Z", ready: false }, [turn("Maggi and Coke for 4", "2026-12-11T00:00:00Z")]);
    const b = run({ session_id: "22222222-0000-4000-8000-000000000000", last_at: "2026-12-12T00:00:00Z", ready: false }, [turn("maggi and coke for 4", "2026-12-12T00:00:00Z")]);
    const long = run(
      { session_id: "33333333-0000-4000-8000-000000000000", last_at: "2026-12-10T00:00:00Z", down: 2 },
      Array.from({ length: 9 }, (_, i) => turn(`message ${i}`, `2026-12-10T00:0${i}:00Z`)),
    );
    const out = selectCandidates([a, long, b], { maxTurns: 4 });
    expect(out.map((c) => c.id)).toEqual(["cand-22222222", "cand-33333333"]);
    expect(out[1].turns).toEqual(["message 0", "message 1", "message 2", "message 3"]);
  });
});

describe("mergeCandidates", () => {
  it("adds new cases and keeps saved ones as they are", () => {
    const [x] = selectCandidates([run({ ready: false }, [turn("jain dinner for 4", "2026-12-10T10:00:00Z")])]);
    const edited = { ...x, turns: ["jain dinner for 4 (edited)"] };
    const [y] = selectCandidates([run({ session_id: "bbbbbbbb-0000-4000-8000-000000000000", ready: false }, [turn("vegan paneer tikka", "2026-12-10T10:00:00Z")])]);
    const merged = mergeCandidates([edited], [x, y]);
    expect(merged.map((c) => c.id)).toEqual([candidateId(x.source.session_id), "cand-bbbbbbbb"]);
    expect(merged[0].turns).toEqual(["jain dinner for 4 (edited)"]);
  });
});
