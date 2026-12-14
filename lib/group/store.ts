/**
 * Group carts: one session and cart that a host and friends fill together through a link (/g/<id>).
 * Postgres when DATABASE_URL is set, memory otherwise. Unlike a shared snapshot, a group cart changes:
 * every write names the version it read, and a write against an older version is refused (optimistic
 * concurrency), so two wishes landing at once can't silently undo each other.
 *
 * The table lives here, not in lib/log/db.ts: this module creates it the first time it's used.
 */
import { randomBytes } from "node:crypto";
import { getSql, type Sql } from "../log/db";
import { SessionSchema, type Cart, type Member, type Session } from "../cart/types";

export type GroupRecord = {
  session: Session;
  cart: Cart;
  members: Member[];
  version: number;
  updated_at: string;
  /** sha256 of the host's key (hex), or null for a group made without one. */
  host_key_hash: string | null;
};

export type UpdateResult = { ok: true; version: number; updated_at: string } | { ok: false; reason: "conflict" | "missing" };

export interface GroupStore {
  create(session: Session, cart: Cart, hostKeyHash?: string | null): Promise<string>;
  load(id: string): Promise<GroupRecord | null>;
  update(id: string, expectedVersion: number, session: Session, cart: Cart): Promise<UpdateResult>;
}

/** 10 url-safe characters, like share ids: about 60 bits, not guessable. */
export function newGroupId(): string {
  return randomBytes(8).toString("base64url").slice(0, 10);
}
export const GROUP_ID = /^[A-Za-z0-9_-]{10}$/;

const membersOf = (s: Session): Member[] => s.members ?? [];

export function createMemoryGroupStore(now: () => Date = () => new Date()): GroupStore {
  const m = new Map<string, { session: Session; cart: Cart; version: number; updated_at: string; host_key_hash: string | null }>();
  return {
    async create(session, cart, hostKeyHash = null) {
      const id = newGroupId();
      m.set(id, structuredClone({ session, cart, version: 1, updated_at: now().toISOString(), host_key_hash: hostKeyHash }));
      return id;
    },
    async load(id) {
      const r = m.get(id);
      if (!r) return null;
      const c = structuredClone(r);
      return { ...c, members: membersOf(c.session) };
    },
    async update(id, expectedVersion, session, cart) {
      const r = m.get(id);
      if (!r) return { ok: false, reason: "missing" };
      if (r.version !== expectedVersion) return { ok: false, reason: "conflict" };
      const next = { ...r, session: structuredClone(session), cart: structuredClone(cart), version: r.version + 1, updated_at: now().toISOString() };
      m.set(id, next);
      return { ok: true, version: next.version, updated_at: next.updated_at };
    },
  };
}

const TABLE = `
create table if not exists group_carts (
  id            text primary key,     -- 10 url-safe characters
  session       jsonb not null,       -- brief, needs, pins and members
  cart          jsonb not null,       -- the last solve, so the link opens instantly
  version       integer not null default 1,
  host_key_hash text,                 -- sha256 of the host's key: only the host may overwrite the session
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists group_carts_updated_idx on group_carts (updated_at desc);
`;

const ready = new WeakMap<Sql, Promise<void>>();
function ensureTable(sql: Sql): Promise<void> {
  let p = ready.get(sql);
  if (!p) {
    p = sql
      .unsafe(TABLE)
      .then(() => undefined)
      .catch((err) => {
        ready.delete(sql);
        throw err;
      });
    ready.set(sql, p);
  }
  return p;
}

type Row = { session: unknown; cart: Cart; version: number; updated_at: Date | string; host_key_hash: string | null };
const iso = (d: Date | string) => (d instanceof Date ? d.toISOString() : new Date(d).toISOString());

export function createPgGroupStore(sql: Sql): GroupStore {
  return {
    async create(session, cart, hostKeyHash = null) {
      await ensureTable(sql);
      const id = newGroupId();
      await sql`insert into group_carts (id, session, cart, host_key_hash) values (${id}, ${sql.json(session as never)}, ${sql.json(cart as never)}, ${hostKeyHash})`;
      return id;
    },
    async load(id) {
      if (!GROUP_ID.test(id)) return null;
      await ensureTable(sql);
      const rows = await sql<Row[]>`select session, cart, version, updated_at, host_key_hash from group_carts where id = ${id}`;
      const row = rows[0];
      if (!row) return null;
      const parsed = SessionSchema.safeParse(row.session);
      if (!parsed.success) return null;
      return { session: parsed.data, cart: row.cart, members: membersOf(parsed.data), version: row.version, updated_at: iso(row.updated_at), host_key_hash: row.host_key_hash };
    },
    async update(id, expectedVersion, session, cart) {
      if (!GROUP_ID.test(id)) return { ok: false, reason: "missing" };
      await ensureTable(sql);
      const rows = await sql<{ version: number; updated_at: Date | string }[]>`
        update group_carts set session = ${sql.json(session as never)}, cart = ${sql.json(cart as never)}, version = version + 1, updated_at = now()
        where id = ${id} and version = ${expectedVersion}
        returning version, updated_at`;
      if (rows[0]) return { ok: true, version: rows[0].version, updated_at: iso(rows[0].updated_at) };
      const exists = await sql`select 1 from group_carts where id = ${id}`;
      return { ok: false, reason: exists.length ? "conflict" : "missing" };
    },
  };
}

const holder = globalThis as unknown as { __jholaGroups?: GroupStore };
export function defaultGroupStore(): GroupStore {
  if (holder.__jholaGroups) return holder.__jholaGroups;
  const sql = getSql();
  holder.__jholaGroups = sql ? createPgGroupStore(sql) : createMemoryGroupStore();
  return holder.__jholaGroups;
}
