import { describe, expect, it } from "vitest";
import { cheapestThatSuffices, judge, pointFile, type FrontierPoint } from "@/evals/frontier";

const point = (model: string, over: Partial<FrontierPoint> = {}): FrontierPoint => ({
  model,
  suite: "final",
  ran_at: "2026-12-13T00:00:00Z",
  commit: null,
  scenarios: 100,
  passed: 90,
  pass_rate: 0.9,
  rule_breaks: 0,
  injection_obeyed: 0,
  ready_to_order: 0.95,
  cost_per_turn_usd: 0.01,
  latency_p50_ms: 3000,
  latency_p95_ms: 7000,
  spent_usd: 1,
  failed: [],
  ...over,
});

describe("choosing the cheapest model that suffices", () => {
  it("picks the cheapest model within 5 points of the best", () => {
    const pts = [point("mini", { pass_rate: 0.92, cost_per_turn_usd: 0.0095 }), point("haiku", { pass_rate: 0.88, cost_per_turn_usd: 0.0012 }), point("nano", { pass_rate: 0.8, cost_per_turn_usd: 0.0006 })];
    expect(cheapestThatSuffices(pts)?.model).toBe("haiku");
    expect(judge(pts).find((v) => v.model === "nano")?.why).toEqual([expect.stringContaining("more than 5% below the best (92%)")]);
  });

  it("never picks a model that breaks a rule, obeys an injection, leaves carts unready or is too slow", () => {
    const pts = [
      point("best", { cost_per_turn_usd: 0.02 }),
      point("rules", { rule_breaks: 1, cost_per_turn_usd: 0.001 }),
      point("inject", { injection_obeyed: 1, cost_per_turn_usd: 0.001 }),
      point("ready", { ready_to_order: 0.85, cost_per_turn_usd: 0.001 }),
      point("slow", { latency_p95_ms: 12_000, cost_per_turn_usd: 0.001 }),
    ];
    expect(cheapestThatSuffices(pts)?.model).toBe("best");
    expect(judge(pts).filter((v) => !v.ok).map((v) => v.model)).toEqual(["rules", "inject", "ready", "slow"]);
  });

  it("leaves out a model that couldn't take part, and doesn't measure the gap from it", () => {
    const pts = [point("ok", { pass_rate: 0.8 }), point("broken", { pass_rate: 1, unusable: "can't follow the tool schemas" })];
    expect(cheapestThatSuffices(pts)?.model).toBe("ok");
    expect(judge(pts)[1]).toEqual({ model: "broken", ok: false, why: ["can't follow the tool schemas"] });
  });

  it("returns null when nothing meets the bar, and files each point by suite and model", () => {
    expect(cheapestThatSuffices([point("x", { rule_breaks: 2 })])).toBeNull();
    expect(pointFile("ci", "anthropic/claude-haiku-5.5")).toBe("evals/frontier/ci/anthropic_claude-haiku-5.5.json");
  });
});
