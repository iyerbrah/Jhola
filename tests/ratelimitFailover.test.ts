import { describe, expect, it, vi } from "vitest";
import { createFailoverLimiter, createMemoryLimiter, type Limiter } from "@/lib/ratelimit";

const config = { perHour: 2, perDay: 100 };

describe("the failover limiter", () => {
  it("uses the shared limiter while it works", async () => {
    const primary: Limiter = { check: vi.fn(async () => ({ ok: true as const })) };
    const fallback: Limiter = { check: vi.fn(async () => ({ ok: true as const })) };
    const l = createFailoverLimiter(primary, fallback);
    expect(await l.check("1.1.1.1")).toEqual({ ok: true });
    expect(fallback.check).not.toHaveBeenCalled();
  });

  it("checks the same limits in memory when Redis throws, instead of letting everything through", async () => {
    const onFallback = vi.fn();
    const l = createFailoverLimiter({ check: async () => Promise.reject(new Error("ECONNREFUSED")) }, createMemoryLimiter(config), { onFallback });
    expect((await l.check("1.1.1.1")).ok).toBe(true);
    expect((await l.check("1.1.1.1")).ok).toBe(true);
    expect(await l.check("1.1.1.1")).toMatchObject({ ok: false, scope: "ip" });
    expect(onFallback).toHaveBeenCalledTimes(3);
  });

  it("doesn't wait on a Redis that hangs", async () => {
    const l = createFailoverLimiter({ check: () => new Promise(() => {}) }, createMemoryLimiter(config), { timeoutMs: 30 });
    const t = Date.now();
    expect((await l.check("2.2.2.2")).ok).toBe(true);
    expect(Date.now() - t).toBeLessThan(500);
  });

  it("goes back to Redis once it recovers", async () => {
    let down = true;
    const primary: Limiter = { check: vi.fn(async () => (down ? Promise.reject(new Error("down")) : { ok: true as const })) };
    const l = createFailoverLimiter(primary, createMemoryLimiter(config));
    await l.check("3.3.3.3");
    down = false;
    expect(await l.check("3.3.3.3")).toEqual({ ok: true });
    expect(primary.check).toHaveBeenCalledTimes(2);
  });

  it("throws only when the stand-in fails too, so the caller can refuse", async () => {
    const broken: Limiter = { check: async () => Promise.reject(new Error("no")) };
    await expect(createFailoverLimiter(broken, broken).check("4.4.4.4")).rejects.toThrow();
  });
});
