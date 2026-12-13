import { describe, expect, it } from "vitest";
import { createSpendGuard, indiaDay, type SpendRedis } from "@/lib/spend";

/** A Redis stand-in that can be switched off. */
function fakeRedis() {
  const store = new Map<string, number>();
  const state = { down: false, hang: false };
  const guard = <T>(f: () => T): Promise<T> => (state.hang ? new Promise(() => {}) : state.down ? Promise.reject(new Error("down")) : Promise.resolve(f()));
  const redis: SpendRedis = {
    incrby: (k, n) => guard(() => store.set(k, (store.get(k) ?? 0) + n).get(k)!),
    get: (k) => guard(() => (store.get(k) ?? null) as never),
    expire: () => guard(() => 1),
  };
  return { redis, store, state };
}

const at = (iso: string) => () => new Date(iso);

describe("the daily spend cap", () => {
  it("counts by the day in India", () => {
    expect(indiaDay(new Date("2026-12-13T18:29:00Z"))).toBe("2026-12-13");
    expect(indiaDay(new Date("2026-12-13T18:31:00Z"))).toBe("2026-12-14");
  });

  it("reserves until the cap, refuses after, and settles to the real cost", async () => {
    const { redis } = fakeRedis();
    const g = createSpendGuard({ capUsd: 0.1, redis, now: at("2026-12-13T06:00:00Z") });
    const a = await g.reserve(0.05);
    const b = await g.reserve(0.05);
    expect(a && b).toBeTruthy();
    expect(await g.reserve(0.05)).toBeNull();
    await g.settle(a!, 0.01); // the turn cost less than reserved: room again
    expect(await g.reserve(0.04)).not.toBeNull();
    expect(await g.today()).toBeCloseTo(0.1, 5);
  });

  it("a new day starts from nothing", async () => {
    const { redis } = fakeRedis();
    let now = "2026-12-13T06:00:00Z";
    const g = createSpendGuard({ capUsd: 0.05, redis, now: () => new Date(now) });
    expect(await g.reserve(0.05)).not.toBeNull();
    expect(await g.reserve(0.05)).toBeNull();
    now = "2026-12-14T06:00:00Z";
    expect(await g.reserve(0.05)).not.toBeNull();
  });

  it("when Redis fails, keeps counting in memory from the last total it saw", async () => {
    const { redis, state } = fakeRedis();
    const g = createSpendGuard({ capUsd: 0.1, redis, now: at("2026-12-13T06:00:00Z"), timeoutMs: 30 });
    expect(await g.reserve(0.06)).toMatchObject({ where: "redis" });
    state.hang = true;
    expect(await g.reserve(0.03)).toMatchObject({ where: "memory" });
    expect(await g.reserve(0.03)).toBeNull(); // 0.06 + 0.03 + 0.03 > 0.1
  });

  it("fails closed when Redis has never answered: the day's spending is unknown", async () => {
    const { redis, state } = fakeRedis();
    state.down = true;
    const g = createSpendGuard({ capUsd: 3, redis, now: at("2026-12-13T06:00:00Z") });
    expect(await g.reserve(0.05)).toBeNull();
    expect(await g.today()).toBeNull();
  });

  it("without Redis at all (development), counts in memory", async () => {
    const g = createSpendGuard({ capUsd: 0.05, redis: null, now: at("2026-12-13T06:00:00Z") });
    expect(await g.reserve(0.05)).toMatchObject({ where: "memory" });
    expect(await g.reserve(0.01)).toBeNull();
  });
});
