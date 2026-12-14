/**
 * Limits for group wishes, on top of the main chat's own: a member may add a few wishes in a short
 * window, and a whole group only so many in a day. lib/ratelimit.ts counts by the hour and one global
 * day; these need their own windows per key, so they're built here from the same pieces (Upstash with an
 * in-memory stand-in).
 */
import { Ratelimit } from "@upstash/ratelimit";
import type { Redis } from "@upstash/redis";
import { createFailoverLimiter, type Limiter } from "../ratelimit";

export type WindowConfig = { limit: number; windowSec: number };

/** At most `limit` hits per key in any `windowSec` window, in memory. Counts reset on restart. */
export function createMemoryWindowLimiter(config: WindowConfig, now: () => number = Date.now): Limiter {
  const ms = config.windowSec * 1000;
  const hits = new Map<string, number[]>();
  return {
    async check(key) {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((x) => t - x < ms);
      if (recent.length >= config.limit) {
        hits.set(key, recent);
        return { ok: false, retryAfter: Math.max(1, Math.ceil((recent[0] + ms - t) / 1000)), scope: "ip" };
      }
      recent.push(t);
      hits.set(key, recent);
      return { ok: true };
    },
  };
}

export function createUpstashWindowLimiter(redis: Redis, config: WindowConfig, prefix: string): Limiter {
  const rl = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(config.limit, `${config.windowSec} s`), prefix });
  return {
    async check(key) {
      const r = await rl.limit(key);
      return r.success ? { ok: true } : { ok: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)), scope: "ip" };
    },
  };
}

export function windowLimiterFor(redis: Redis | null, config: WindowConfig, prefix: string): Limiter {
  if (!redis) return createMemoryWindowLimiter(config);
  return createFailoverLimiter(createUpstashWindowLimiter(redis, config, prefix), createMemoryWindowLimiter(config), {
    onFallback: (err) => console.error(`[ratelimit] ${prefix}: Upstash unavailable, using in-memory limits:`, err instanceof Error ? err.message : err),
  });
}

/** 6 wishes per member (a visitor in a group) per 10 minutes; 30 wishes per group per day. */
export const MEMBER_WISHES: WindowConfig = { limit: 6, windowSec: 600 };
export const GROUP_WISHES: WindowConfig = { limit: 30, windowSec: 86_400 };
