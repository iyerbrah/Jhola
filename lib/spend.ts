/**
 * A hard cap on what the model may cost in a day (India time). Before a chat turn, code reserves a
 * worst-case estimate; afterwards it settles to what the turn really cost. Once a reservation would pass
 * the cap, chat turns are refused (taps keep working: they need no model).
 *
 * The count lives in Redis so every server process shares it. If Redis fails, a count kept in this process
 * takes over, starting from the last total Redis reported; if Redis has never answered since this process
 * started, turns are refused (fails closed), because the day's spending is unknown.
 */
export type Reservation = { day: string; micros: number; where: "redis" | "memory" };

export interface SpendGuard {
  /** Reserves `usd` for a turn, or null when that would pass today's cap (or spending can't be checked). */
  reserve(usd: number): Promise<Reservation | null>;
  /** Settles a reservation to the turn's real cost. Never throws. */
  settle(r: Reservation, actualUsd: number): Promise<void>;
  /** Spent and reserved today, in USD, if known. */
  today(): Promise<number | null>;
  capUsd: number;
}

/** The few Redis commands this needs (Upstash's client has them). */
export type SpendRedis = {
  incrby(key: string, n: number): Promise<number>;
  get<T = unknown>(key: string): Promise<T | null>;
  expire(key: string, seconds: number): Promise<unknown>;
};

const MICROS = 1_000_000;
const toMicros = (usd: number) => Math.max(0, Math.round(usd * MICROS));

/** Today's date in India, "2026-12-13": the day the cap counts. */
export function indiaDay(now: Date = new Date()): string {
  return new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

export function createSpendGuard(opts: { capUsd: number; redis: SpendRedis | null; now?: () => Date; timeoutMs?: number; onFallback?: (err: unknown) => void }): SpendGuard {
  const cap = toMicros(opts.capUsd);
  const now = opts.now ?? (() => new Date());
  const timeoutMs = opts.timeoutMs ?? 500;
  // The in-process count, by day; `known` says whether it can be trusted when Redis is down.
  const local = { day: "", micros: 0, known: opts.redis == null };
  const sync = (day: string, micros: number) => {
    if (local.day !== day) Object.assign(local, { day, micros: 0 });
    local.micros = Math.max(local.micros, micros);
    local.known = true;
  };
  const key = (day: string) => `jhola:spend:${day}`;
  const timed = <T>(p: Promise<T>): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    return Promise.race([p, new Promise<never>((_, rej) => (timer = setTimeout(() => rej(new Error(`spend check took over ${timeoutMs} ms`)), timeoutMs)))]).finally(() => clearTimeout(timer));
  };

  const reserveLocal = (day: string, micros: number): Reservation | null => {
    // A new day starts from nothing, but only a process that has seen Redis answer knows no one else spent yet.
    if (local.day !== day) Object.assign(local, { day, micros: 0 });
    if (!local.known) return null;
    if (local.micros + micros > cap) return null;
    local.micros += micros;
    return { day, micros, where: "memory" };
  };

  return {
    capUsd: opts.capUsd,
    async reserve(usd) {
      const day = indiaDay(now());
      const micros = toMicros(usd);
      if (opts.redis) {
        try {
          const total = await timed(opts.redis.incrby(key(day), micros));
          void opts.redis.expire(key(day), 3 * 86_400).catch(() => {});
          if (total > cap) {
            await timed(opts.redis.incrby(key(day), -micros)).catch(() => {});
            sync(day, total - micros);
            return null;
          }
          sync(day, total);
          return { day, micros, where: "redis" };
        } catch (err) {
          opts.onFallback?.(err);
        }
      }
      return reserveLocal(day, micros);
    },
    async settle(r, actualUsd) {
      const delta = toMicros(actualUsd) - r.micros;
      if (delta === 0) return;
      if (r.where === "redis" && opts.redis) {
        try {
          const total = await timed(opts.redis.incrby(key(r.day), delta));
          sync(r.day, total);
          return;
        } catch (err) {
          opts.onFallback?.(err);
        }
      }
      if (local.day === r.day) local.micros = Math.max(0, local.micros + delta);
    },
    async today() {
      const day = indiaDay(now());
      if (opts.redis) {
        try {
          const v = Number((await timed(opts.redis.get<number | string>(key(day)))) ?? 0);
          sync(day, v);
          return v / MICROS;
        } catch {}
      }
      return local.day === day && local.known ? local.micros / MICROS : local.known ? 0 : null;
    },
  };
}

/** The most one chat turn can cost, reserved before it runs: well above a typical turn (about $0.01). */
export const TURN_RESERVE_USD = 0.05;
