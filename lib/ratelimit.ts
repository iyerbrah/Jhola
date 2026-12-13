import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export type LimitResult = { ok: true } | { ok: false; retryAfter: number; scope: "ip" | "daily" };

export interface Limiter {
  check(ip: string): Promise<LimitResult>;
}

export type LimitConfig = { perHour: number; perDay: number };

/** The Upstash Redis client, or null if it isn't configured. */
export function redisFromEnv(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}

const secondsUntil = (resetMs: number) => Math.max(1, Math.ceil((resetMs - Date.now()) / 1000));

/**
 * Limits stored in Upstash, so counts survive restarts and deploys of the server.
 * `prefix` keeps separate limiters (chat turns, taps, orders) from sharing counts.
 */
export function createUpstashLimiter(redis: Redis, config: LimitConfig, prefix = "acb:rl"): Limiter & { reset(ip: string): Promise<void> } {
  const perIp = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(config.perHour, "1 h"), prefix: `${prefix}:ip` });
  const daily = new Ratelimit({ redis, limiter: Ratelimit.fixedWindow(config.perDay, "1 d"), prefix: `${prefix}:day` });
  return {
    async check(ip) {
      const a = await perIp.limit(ip);
      if (!a.success) return { ok: false, retryAfter: secondsUntil(a.reset), scope: "ip" };
      const b = await daily.limit("global");
      if (!b.success) return { ok: false, retryAfter: secondsUntil(b.reset), scope: "daily" };
      return { ok: true };
    },
    async reset(ip) {
      await perIp.resetUsedTokens(ip);
    },
  };
}

/** Same limits kept in memory: a fallback when Upstash isn't configured, and for tests. Counts reset on restart. */
export function createMemoryLimiter(config: LimitConfig, now: () => number = Date.now): Limiter {
  const HOUR = 3600_000;
  const DAY = 24 * HOUR;
  const hits = new Map<string, number[]>();
  let day = { start: now(), count: 0 };
  return {
    async check(ip) {
      const t = now();
      const recent = (hits.get(ip) ?? []).filter((x) => t - x < HOUR);
      if (recent.length >= config.perHour) {
        hits.set(ip, recent);
        return { ok: false, retryAfter: Math.ceil((recent[0] + HOUR - t) / 1000), scope: "ip" };
      }
      recent.push(t);
      hits.set(ip, recent);
      if (t - day.start >= DAY) day = { start: t, count: 0 };
      if (day.count >= config.perDay) return { ok: false, retryAfter: Math.ceil((day.start + DAY - t) / 1000), scope: "daily" };
      day.count++;
      return { ok: true };
    },
  };
}

/**
 * Shared limits with a local stand-in. If Upstash errors or takes longer than `timeoutMs`, the request is
 * checked against the same limits kept in memory, so an outage never lets traffic through unchecked.
 * Only if that fails too does `check` throw, and callers refuse the request.
 */
export function createFailoverLimiter(primary: Limiter, fallback: Limiter, opts: { timeoutMs?: number; onFallback?: (err: unknown) => void } = {}): Limiter {
  const timeoutMs = opts.timeoutMs ?? 500;
  return {
    async check(ip) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          primary.check(ip),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error(`rate limiter took over ${timeoutMs} ms`)), timeoutMs);
          }),
        ]);
      } catch (err) {
        opts.onFallback?.(err);
        return fallback.check(ip);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/** The limiter for one kind of request: Upstash with a memory stand-in when Redis is configured, else memory. */
export function limiterFor(redis: Redis | null, config: LimitConfig, prefix: string): Limiter {
  if (!redis) return createMemoryLimiter(config);
  return createFailoverLimiter(createUpstashLimiter(redis, config, prefix), createMemoryLimiter(config), {
    onFallback: (err) => console.error(`[ratelimit] ${prefix}: Upstash unavailable, using in-memory limits:`, err instanceof Error ? err.message : err),
  });
}
