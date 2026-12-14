import { describe, expect, it } from "vitest";
import { createMemoryGroupStore, GROUP_ID } from "@/lib/group/store";
import { solveSession } from "@/lib/chat/loop";
import { emptySession } from "@/lib/chat/session";
import type { Session } from "@/lib/cart/types";
import { index, products } from "./cartFixtures";

const ctx = { products, index };
const solved = (s: Session = emptySession()) => solveSession(s, ctx);

describe("group store", () => {
  it("creates, loads and updates with a version", async () => {
    const store = createMemoryGroupStore();
    const { session, cart } = solved();
    const id = await store.create(session, cart, "hash");
    expect(id).toMatch(GROUP_ID);
    const g = await store.load(id);
    expect(g).toMatchObject({ version: 1, members: [], host_key_hash: "hash" });
    const next = { ...session, members: [{ name: "Priya", diet: "vegan" as const, avoid: [] }] };
    const u = await store.update(id, 1, next, cart);
    expect(u).toMatchObject({ ok: true, version: 2 });
    const g2 = await store.load(id);
    expect(g2?.version).toBe(2);
    expect(g2?.members).toEqual([{ name: "Priya", diet: "vegan", avoid: [] }]);
  });

  it("refuses a write against an old version, and a missing group", async () => {
    const store = createMemoryGroupStore();
    const { session, cart } = solved();
    const id = await store.create(session, cart);
    expect(await store.update(id, 1, session, cart)).toMatchObject({ ok: true });
    expect(await store.update(id, 1, session, cart)).toEqual({ ok: false, reason: "conflict" });
    expect(await store.update("nope000000", 1, session, cart)).toEqual({ ok: false, reason: "missing" });
    expect(await store.load("nope000000")).toBeNull();
  });

  it("hands out copies: changing what load returned doesn't change the store", async () => {
    const store = createMemoryGroupStore();
    const { session, cart } = solved();
    const id = await store.create(session, cart);
    const g = await store.load(id);
    g!.session.brief.summary = "changed";
    expect((await store.load(id))!.session.brief.summary).toBe("");
  });
});
