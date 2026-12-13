import { mkdtempSync, readFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createOutbox } from "@/lib/log/outbox";
import { createMemoryRequestLog, errorRecord, flushLogs, logInBackground, type RequestLog, type RequestRecord } from "@/lib/log/requestLog";

const rec = (id: string): RequestRecord => errorRecord({ id, kind: "agent", visitor: "v", query: "pasta", error_kind: "unexpected", latency_ms: 5, parent_id: null });
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** A log whose database can be taken down, and that refuses an id twice like the primary key does. */
function flakyLog() {
  const saved = new Map<string, RequestRecord>();
  const state = { down: true };
  const log = {
    ...createMemoryRequestLog(),
    async record(r: RequestRecord) {
      if (state.down) throw new Error("connection refused");
      if (saved.has(r.id)) throw Object.assign(new Error("duplicate key"), { code: "23505" });
      saved.set(r.id, r);
    },
  } as RequestLog;
  return { log, saved, state };
}

const settle = () => new Promise((r) => setTimeout(r, 20));

describe("the log outbox", () => {
  it("keeps writes the database refused, and writes each exactly once when it's back", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "outbox-"));
    const outbox = createOutbox(dir);
    const { log, saved, state } = flakyLog();
    for (let i = 1; i <= 3; i++) logInBackground(log, rec(uuid(i)), outbox);
    await settle();
    expect(readFileSync(path.join(dir, "pending.jsonl"), "utf8").trim().split("\n")).toHaveLength(3);

    expect(await outbox.replay(log)).toEqual({ saved: 0, kept: 3, dropped: 0 }); // still down: kept
    state.down = false;
    expect(await outbox.replay(log)).toEqual({ saved: 3, kept: 0, dropped: 0 });
    expect([...saved.keys()].sort()).toEqual([uuid(1), uuid(2), uuid(3)]);
    expect(await outbox.replay(log)).toEqual({ saved: 0, kept: 0, dropped: 0 }); // nothing left to write
  });

  it("drops a record that already landed (the first write worked, its answer was lost)", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "outbox-"));
    const outbox = createOutbox(dir);
    const { log, saved, state } = flakyLog();
    state.down = false;
    await log.record(rec(uuid(7)));
    await outbox.add(rec(uuid(7)));
    expect(await outbox.replay(log)).toEqual({ saved: 1, kept: 0, dropped: 0 });
    expect(saved.size).toBe(1);
  });

  it("keeps the time the turn happened, and skips a line torn by a crash", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "outbox-"));
    const outbox = createOutbox(dir);
    const r = { ...rec(uuid(9)), created_at: new Date("2026-12-13T10:00:00Z") };
    await outbox.add(r);
    appendFileSync(path.join(dir, "pending.jsonl"), '{"id": "torn');
    const { log, saved, state } = flakyLog();
    state.down = false;
    expect(await outbox.replay(log)).toEqual({ saved: 1, kept: 0, dropped: 1 });
    expect(saved.get(uuid(9))!.created_at!.toISOString()).toBe("2026-12-13T10:00:00.000Z");
  });

  it("refuses to grow past its size cap", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "outbox-"));
    const outbox = createOutbox(dir, { maxBytes: 100 });
    await outbox.add(rec(uuid(1)));
    const { log, state } = flakyLog();
    state.down = false;
    expect((await outbox.replay(log)).saved).toBe(0);
  });

  it("on shutdown, puts writes still in flight in the outbox", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "outbox-"));
    const outbox = createOutbox(dir);
    const hanging = { ...createMemoryRequestLog(), record: () => new Promise<void>(() => {}) } as RequestLog;
    logInBackground(hanging, rec(uuid(5)), outbox);
    expect(await flushLogs(30, outbox)).toBe(1);
    expect(readFileSync(path.join(dir, "pending.jsonl"), "utf8")).toContain(uuid(5));
  });
});
