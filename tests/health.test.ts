import { describe, expect, it } from "vitest";
import { checkHealth } from "../lib/health";
import type { Sql } from "../lib/log/db";

const fakeSql = (impl: () => Promise<unknown>) => (() => impl()) as unknown as Sql;

describe("checkHealth", () => {
  it("is ok with a catalogue and no database configured", async () => {
    expect(await checkHealth({ sql: null, catalogSize: 10 })).toEqual({ ok: true, catalog_products: 10, db: "off", commit: null });
  });
  it("is not ok with an empty catalogue", async () => {
    expect((await checkHealth({ sql: null, catalogSize: 0 })).ok).toBe(false);
  });
  it("reports a failing database without failing the check", async () => {
    const h = await checkHealth({ sql: fakeSql(() => Promise.reject(new Error("refused"))), catalogSize: 5 });
    expect(h).toMatchObject({ ok: true, db: "down" });
  });
  it("reports a hanging database as down after the timeout", async () => {
    const h = await checkHealth({ sql: fakeSql(() => new Promise(() => {})), catalogSize: 5, timeoutMs: 20 });
    expect(h.db).toBe("down");
  });
  it("reports a working database and the commit", async () => {
    const h = await checkHealth({ sql: fakeSql(() => Promise.resolve([{ "?column?": 1 }])), catalogSize: 5, commit: "abc" });
    expect(h).toMatchObject({ db: "ok", commit: "abc" });
  });
});
