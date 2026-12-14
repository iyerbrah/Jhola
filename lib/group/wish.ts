/**
 * A friend's wish for a group cart: "[From Priya] I'm vegan, chips only" goes through one turn of the
 * same agent the host chats with, on the group's session. Code then scopes it (lib/group/merge.ts): the
 * member's diet stays on their own items, the new items are labelled for them, and they're listed as a
 * member. Limited and capped like the main chat: the chat's own per-address limit and daily spend cap,
 * plus a per-member and a per-group limit.
 */
import { createHash, randomUUID } from "node:crypto";
import { catalog, catalogIndex, type CatalogIndex } from "../catalog";
import { limiterFor, redisFromEnv, type Limiter } from "../ratelimit";
import { createSpendGuard, TURN_RESERVE_USD, type SpendGuard, type SpendRedis } from "../spend";
import { defaultRequestLog, errorRecord, logInBackground, maskPii, type RequestLog } from "../log/requestLog";
import { visitorId } from "../visitor";
import { createMemorySearch } from "../search";
import { detectLang, inLang } from "../lang";
import type { Product } from "../schema";
import type { Cart, Check, Member, Session } from "../cart/types";
import type { ChatApiDeps } from "../chat/api";
import { chatRecord } from "../chat/log";
import { runChatTurn, solveSession } from "../chat/loop";
import { openAiChatModel } from "../chat/model";
import { cleanName, cleanWish, hasMember, labelLines, MAX_MEMBERS, membersFrom, rebaseWish, scopeWish } from "./merge";
import { defaultGroupStore, GROUP_ID, type GroupStore } from "./store";
import { GROUP_WISHES, MEMBER_WISHES, windowLimiterFor } from "./limits";

export type WishDeps = {
  store: GroupStore;
  /** The main chat's limiter, by address: a wish is a chat turn. */
  limiter: Limiter;
  /** By group and visitor. */
  memberLimiter: Limiter;
  /** By group. */
  groupLimiter: Limiter;
  spend?: SpendGuard;
  requestLog?: RequestLog;
  products: Product[];
  index: CatalogIndex;
  run: ChatApiDeps["run"];
};

export type WishOk = {
  ok: true;
  /** done: the cart changed (or the agent asked a question). unchanged: the turn gave up or wanted a confirmation. */
  status: "done" | "unchanged";
  reply: string;
  question: { question: string; options: string[] } | null;
  session: Session;
  cart: Cart;
  checks: Check[];
  members: Member[];
  version: number;
};
export type WishFail = { ok: false; status: 400 | 404 | 409 | 429 | 503; error: string; retry_after?: number };
export type WishResult = WishOk | WishFail;

const noLimit: Limiter = { check: async () => ({ ok: true }) };
const num = (v: string | undefined, fallback: number) => (v && Number(v) > 0 ? Number(v) : fallback);

let defaults: WishDeps | null = null;
export function defaultWishDeps(): WishDeps {
  if (defaults) return defaults;
  const redis = redisFromEnv();
  const limitsOn = process.env.NODE_ENV === "production" || process.env.RATE_LIMIT_IN_DEV === "1";
  const search = createMemorySearch(catalog);
  const kinds = new Set(catalog.filter((p) => p.in_stock).map((p) => p.sub_category));
  defaults = {
    store: defaultGroupStore(),
    // Same prefix and limits as /api/chat, so a wish counts against the same per-address and daily limits.
    limiter: limitsOn ? limiterFor(redis, { perHour: num(process.env.CHAT_RATE_LIMIT_PER_HOUR, 40), perDay: num(process.env.CHAT_DAILY_CAP, 800) }, "acb:chat:rl") : noLimit,
    memberLimiter: limitsOn ? windowLimiterFor(redis, MEMBER_WISHES, "jhola:group:member") : noLimit,
    groupLimiter: limitsOn ? windowLimiterFor(redis, GROUP_WISHES, "jhola:group:day") : noLimit,
    // Same Redis key as the chat's guard (jhola:spend:<day>), so the daily cap is one cap.
    spend: createSpendGuard({
      capUsd: num(process.env.DAILY_SPEND_CAP_USD, 3),
      redis: redis as unknown as SpendRedis | null,
      onFallback: (err) => console.error("[spend] Redis unavailable, counting in memory:", err instanceof Error ? err.message : err),
    }),
    requestLog: defaultRequestLog(),
    products: catalog,
    index: catalogIndex,
    run: (input, { onEvent, signal, traceId }) =>
      runChatTurn(input, {
        model: openAiChatModel,
        products: catalog,
        index: catalogIndex,
        search,
        kinds,
        onEvent,
        signal,
        traceId,
        log: (line) => console.log(JSON.stringify(typeof line.message === "string" ? { ...line, message: maskPii(line.message) } : line)),
      }),
  };
  return defaults;
}

async function limited(l: Limiter, key: string, daily: string): Promise<WishFail | null> {
  try {
    const r = await l.check(key);
    if (!r.ok) return { ok: false, status: 429, error: r.scope === "daily" ? daily : "Thoda ruko: too many wishes in a short time. Try again in a few minutes.", retry_after: r.retryAfter };
    return null;
  } catch (err) {
    // Fails closed, like the main chat.
    console.error("[group] rate limiter failed:", err instanceof Error ? err.message : err);
    return { ok: false, status: 503, error: "Jhola can't take wishes for a moment. Please try again shortly.", retry_after: 30 };
  }
}

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const rupeesText = (n: number) => `₹${inr.format(n)}`;

/** One stable id per group, so a group's wishes read as one run in the request log. */
const runId = (groupId: string) => {
  const h = createHash("sha256").update(`group:${groupId}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

/** A reply written in code when the brief had to be put back: says what was added for whom. */
function scopedReply(name: string, cart: Cart, added: string[], text: string): string {
  const lang = detectLang(text);
  const lines = cart.lines.filter((l) => added.includes(l.need_id) && l.counted).map((l) => l.product.name);
  const total = rupeesText(cart.total);
  if (!lines.length) return inLang(lang, { en: `Noted for ${name}. Now ${total}.`, hinglish: `${name} ke liye note kar liya. Ab ${total}.`, hi: `${name} के लिए नोट कर लिया। अब ${total}।` });
  const list = lines.slice(0, 4).join(", ") + (lines.length > 4 ? ` +${lines.length - 4}` : "");
  return inLang(lang, { en: `Added for ${name}: ${list}. Now ${total}.`, hinglish: `${name} ke liye daala: ${list}. Ab ${total}.`, hi: `${name} के लिए डाला: ${list}। अब ${total}।` });
}

/**
 * Runs one wish. `opts.ip` is the caller's address, for limits (hashed to a daily visitor id for the
 * per-member limit; never stored).
 */
export async function runWish(groupId: string, rawName: unknown, rawText: unknown, deps: WishDeps, opts: { ip?: string; signal?: AbortSignal } = {}): Promise<WishResult> {
  if (!GROUP_ID.test(groupId)) return { ok: false, status: 404, error: "This group link doesn't exist." };
  const n = cleanName(rawName);
  if (!n.ok) return { ok: false, status: 400, error: n.error };
  const w = cleanWish(rawText);
  if (!w.ok) return { ok: false, status: 400, error: w.error };
  const name = n.name;
  const text = maskPii(w.text);

  const group = await deps.store.load(groupId).catch(() => null);
  if (!group) return { ok: false, status: 404, error: "This group link doesn't exist." };
  if (!hasMember(group.session, name) && membersFrom(group.session).length >= MAX_MEMBERS)
    return { ok: false, status: 409, error: `This jhola is full: ${MAX_MEMBERS} friends have added wishes already.` };

  const ip = opts.ip ?? "local";
  const visitor = visitorId(ip);
  for (const [l, key, daily] of [
    [deps.limiter, ip, "Jhola has reached its daily limit. Please try again tomorrow."],
    [deps.memberLimiter, `${groupId}:${visitor}`, "That's a lot of wishes. Try again in a few minutes."],
    [deps.groupLimiter, groupId, "This jhola has had its wishes for today."],
  ] as const) {
    const blocked = await limited(l, key, daily);
    if (blocked) return blocked;
  }

  const reservation = deps.spend ? await deps.spend.reserve(TURN_RESERVE_USD) : null;
  if (deps.spend && !reservation) return { ok: false, status: 503, error: "Jhola has used today's budget for AI replies. Try again tomorrow.", retry_after: 3600 };

  const id = randomUUID();
  const message = `[From ${name}] ${text}`;
  const started = Date.now();
  let spentUsd = 0;
  try {
    const before = solveSession(group.session, deps);
    spentUsd = TURN_RESERVE_USD; // if the turn fails, assume the worst
    const r = await deps.run({ session: before.session, message, history: [] }, { onEvent: () => {}, signal: opts.signal ?? new AbortController().signal, traceId: id });
    spentUsd = r.meta.cost_usd ?? TURN_RESERVE_USD;
    if (deps.requestLog) logInBackground(deps.requestLog, chatRecord({ id, parent_id: null, session_id: runId(groupId), visitor, message, before: before.cart, result: r, cached: false }));

    if (r.status !== "done") {
      // A turn that gave up, or a big change waiting for a confirmation a friend can't give: nothing changes.
      return { ok: true, status: "unchanged", reply: r.reply, question: null, session: group.session, cart: group.cart, checks: before.checks, members: group.members, version: group.version };
    }
    const scoped = scopeWish(before.session, r.session, name, text);
    let solved = solveSession(scoped.session, deps);
    let cart = labelLines(solved.session, solved.cart);
    let saved = await deps.store.update(groupId, group.version, solved.session, cart);
    if (!saved.ok && saved.reason === "conflict") {
      // Someone else wrote while the agent worked: put this wish's new items on top of theirs, once.
      const latest = await deps.store.load(groupId);
      if (latest) {
        solved = solveSession(rebaseWish(latest.session, solved.session, scoped.added), deps);
        cart = labelLines(solved.session, solved.cart);
        saved = await deps.store.update(groupId, latest.version, solved.session, cart);
      }
    }
    if (!saved.ok) return { ok: false, status: saved.reason === "missing" ? 404 : 409, error: saved.reason === "missing" ? "This group link doesn't exist." : "The jhola changed just now. Please send your wish again." };
    const reply = scoped.overridden ? scopedReply(name, cart, scoped.added, text) : r.reply;
    return { ok: true, status: "done", reply, question: r.question, session: solved.session, cart, checks: solved.checks, members: solved.session.members ?? [], version: saved.version };
  } catch (err) {
    console.error("[group] wish failed:", err);
    if (deps.requestLog) logInBackground(deps.requestLog, errorRecord({ id, kind: "agent", visitor, query: message, error_kind: "unexpected", latency_ms: Date.now() - started, parent_id: null }));
    return { ok: false, status: 503, error: "Something went wrong, so the jhola wasn't changed. Please try again." };
  } finally {
    if (reservation) await deps.spend!.settle(reservation, spentUsd);
  }
}
