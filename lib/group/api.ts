/**
 * Group cart endpoints:
 *
 * - POST /api/group {session}: the host makes a group link. Returns {id, url, key, version}; the key
 *   stays with the host's browser and is the only way to overwrite the session later.
 * - GET /api/group/<id>: {session, cart, members, version, updated_at}, for the friend's page and the
 *   host's polling.
 * - PUT /api/group/<id> {key, version, session}: the host's own edits, so friends wish on the latest cart.
 * - POST /api/group/<id>/wish {name, text}: a friend's wish (lib/group/wish.ts).
 *
 * The browser's session and cart are untrusted: the session is parsed and the cart is solved again here.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { clientIp, json } from "../http";
import { maskPii } from "../log/requestLog";
import { limiterFor, redisFromEnv, type Limiter } from "../ratelimit";
import { MAX_BODY_BYTES } from "../chat/api";
import { solveSession } from "../chat/loop";
import { parseSession } from "../chat/session";
import type { Session } from "../cart/types";
import { labelLines, membersFrom } from "./merge";
import { GROUP_ID } from "./store";
import { defaultWishDeps, runWish, type WishDeps } from "./wish";

export type GroupApiDeps = WishDeps & {
  /** Making links and host edits: by address, generous (no model involved). */
  writeLimiter: Limiter;
};

let defaults: GroupApiDeps | null = null;
function defaultDeps(): GroupApiDeps {
  if (defaults) return defaults;
  const limitsOn = process.env.NODE_ENV === "production" || process.env.RATE_LIMIT_IN_DEV === "1";
  defaults = {
    ...defaultWishDeps(),
    writeLimiter: limitsOn ? limiterFor(redisFromEnv(), { perHour: 600, perDay: 50_000 }, "jhola:group:write") : { check: async () => ({ ok: true }) },
  };
  return defaults;
}

const WISH_BODY_BYTES = 4 * 1024;

async function readJson(req: Request, max: number): Promise<{ ok: true; body: unknown } | { ok: false; res: Response }> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return { ok: false, res: json({ error: "That request is too large." }, 413) };
  try {
    const text = await req.text();
    if (text.length > max) return { ok: false, res: json({ error: "That request is too large." }, 413) };
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, res: json({ error: "Send JSON." }, 400) };
  }
}

async function limited(l: Limiter, req: Request): Promise<Response | null> {
  try {
    const r = await l.check(clientIp(req));
    if (!r.ok) return json({ error: "Too many requests in a short time. Please try again later.", retry_after: r.retryAfter }, 429, { "Retry-After": String(r.retryAfter) });
    return null;
  } catch {
    return json({ error: "Jhola can't take requests for a moment. Please try again shortly.", retry_after: 30 }, 503, { "Retry-After": "30" });
  }
}

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");
function keyMatches(key: string, hash: string | null): boolean {
  if (!hash) return false;
  const a = Buffer.from(hashKey(key), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The host's own words are shown to anyone with the link: phone numbers and emails come out. */
const clean = (s: Session): Session => ({ ...s, brief: { ...s.brief, summary: maskPii(s.brief.summary), assumptions: s.brief.assumptions.map(maskPii) } });

const CreateSchema = z.object({ session: z.unknown(), cart: z.unknown().optional() });

/** POST /api/group */
export async function handleCreateGroup(req: Request, deps: GroupApiDeps = defaultDeps()): Promise<Response> {
  const read = await readJson(req, MAX_BODY_BYTES);
  if (!read.ok) return read.res;
  const body = CreateSchema.safeParse(read.body);
  if (!body.success) return json({ error: "Invalid request: send {session}." }, 400);
  const s = parseSession(body.data.session);
  if (!s.ok) return json({ error: s.error }, 400);
  const blocked = await limited(deps.writeLimiter, req);
  if (blocked) return blocked;
  const solved = solveSession(clean(s.session), deps);
  const session = { ...solved.session, members: membersFrom(solved.session) };
  const key = randomBytes(16).toString("base64url");
  try {
    const id = await deps.store.create(session, labelLines(session, solved.cart), hashKey(key));
    return json({ id, url: `/g/${id}`, key, version: 1 }, 200);
  } catch (err) {
    console.error("[group] create failed:", err instanceof Error ? err.message : err);
    return json({ error: "Couldn't make a group link right now. Please try again." }, 503);
  }
}

/** GET /api/group/<id> */
export async function handleGetGroup(id: string, deps: GroupApiDeps = defaultDeps()): Promise<Response> {
  if (!GROUP_ID.test(id)) return json({ error: "This group link doesn't exist." }, 404);
  const g = await deps.store.load(id).catch(() => null);
  if (!g) return json({ error: "This group link doesn't exist." }, 404);
  return json({ session: g.session, cart: g.cart, members: g.members, version: g.version, updated_at: g.updated_at }, 200);
}

const PutSchema = z.object({ key: z.string().min(1).max(64), version: z.number().int().min(1), session: z.unknown() });

/** PUT /api/group/<id>: the host's edits. Friends' names stay listed. */
export async function handleUpdateGroup(req: Request, id: string, deps: GroupApiDeps = defaultDeps()): Promise<Response> {
  if (!GROUP_ID.test(id)) return json({ error: "This group link doesn't exist." }, 404);
  const read = await readJson(req, MAX_BODY_BYTES);
  if (!read.ok) return read.res;
  const body = PutSchema.safeParse(read.body);
  if (!body.success) return json({ error: "Invalid request: send {key, version, session}." }, 400);
  const s = parseSession(body.data.session);
  if (!s.ok) return json({ error: s.error }, 400);
  const blocked = await limited(deps.writeLimiter, req);
  if (blocked) return blocked;
  const g = await deps.store.load(id).catch(() => null);
  if (!g) return json({ error: "This group link doesn't exist." }, 404);
  if (!keyMatches(body.data.key, g.host_key_hash)) return json({ error: "Only the host can change this jhola directly." }, 403);
  const incoming = clean(s.session);
  const solved = solveSession({ ...incoming, members: membersFrom({ ...incoming, members: g.members }) }, deps);
  const cart = labelLines(solved.session, solved.cart);
  const saved = await deps.store.update(id, body.data.version, solved.session, cart).catch(() => ({ ok: false as const, reason: "missing" as const }));
  if (!saved.ok) {
    if (saved.reason === "missing") return json({ error: "This group link doesn't exist." }, 404);
    const latest = await deps.store.load(id);
    return json({ error: "A friend added something just now.", latest: latest && { session: latest.session, cart: latest.cart, members: latest.members, version: latest.version } }, 409);
  }
  return json({ session: solved.session, cart, members: solved.session.members ?? [], version: saved.version, updated_at: saved.updated_at }, 200);
}

const WishSchema = z.object({ name: z.string().max(200), text: z.string().max(2000) });

/** POST /api/group/<id>/wish */
export async function handleWish(req: Request, id: string, deps: GroupApiDeps = defaultDeps()): Promise<Response> {
  const read = await readJson(req, WISH_BODY_BYTES);
  if (!read.ok) return read.res;
  const body = WishSchema.safeParse(read.body);
  if (!body.success) return json({ error: "Send your name and your wish." }, 400);
  const r = await runWish(id, body.data.name, body.data.text, deps, { ip: clientIp(req), signal: req.signal });
  if (!r.ok) return json({ error: r.error, retry_after: r.retry_after }, r.status, r.retry_after ? { "Retry-After": String(r.retry_after) } : {});
  return json({ status: r.status, reply: r.reply, question: r.question, session: r.session, cart: r.cart, checks: r.checks, members: r.members, version: r.version }, 200);
}
