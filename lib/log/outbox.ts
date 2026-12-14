/**
 * Log writes that survive a database outage. A record Postgres couldn't take is appended to a local file
 * (fsync'd, one JSON record a line) and written again later: every 30 s, and when the server starts.
 * Replays can't count anything twice: a request's id is the table's primary key, so a record that did land
 * the first time fails its whole transaction on replay and is dropped from the outbox as already saved.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import type { RequestLog, RequestRecord } from "./requestLog";

export type Outbox = {
  /** Keeps a record to write later. Never throws: a full or unwritable outbox is reported and the record dropped. */
  add(r: RequestRecord): Promise<void>;
  /** Writes what's waiting; what still fails stays for next time. Returns how many were saved and kept. */
  replay(log: RequestLog): Promise<{ saved: number; kept: number; dropped: number }>;
  dir: string;
};

const PENDING = "pending.jsonl";
/** Postgres's "unique violation": the record is already in the database. */
const isDuplicate = (err: unknown) => (err as { code?: string })?.code === "23505";

export function createOutbox(dir: string, opts: { maxBytes?: number } = {}): Outbox {
  const maxBytes = opts.maxBytes ?? 50 * 1024 * 1024;
  const file = path.join(dir, PENDING);
  let replaying: Promise<{ saved: number; kept: number; dropped: number }> | null = null;

  const append = async (lines: string[]) => {
    if (!lines.length) return;
    await fs.mkdir(dir, { recursive: true });
    const size = await fs.stat(file).then((s) => s.size, () => 0);
    const data = lines.map((l) => `${l}\n`).join("");
    if (size + data.length > maxBytes) throw new Error(`outbox is full (${size} bytes): dropping ${lines.length} record(s)`);
    const h = await fs.open(file, "a");
    try {
      await h.write(data);
      await h.sync();
    } finally {
      await h.close();
    }
  };

  return {
    dir,
    async add(r) {
      try {
        // Keep when it happened: a replay hours later must not move the turn to the time of the replay.
        await append([JSON.stringify({ ...r, created_at: r.created_at ?? new Date() })]);
      } catch (err) {
        console.error("[outbox] couldn't keep a log record:", err instanceof Error ? err.message : err);
      }
    },
    replay(log) {
      // One replay at a time; a second call waits for the first.
      replaying ??= (async () => {
        const out = { saved: 0, kept: 0, dropped: 0 };
        await fs.mkdir(dir, { recursive: true });
        // Take the pending file (and any a crashed replay left) out of the way, so new failures append to a fresh one.
        const batch = path.join(dir, `replaying-${Date.now()}.jsonl`);
        await fs.rename(file, batch).catch(() => {});
        const batches = (await fs.readdir(dir)).filter((f) => f.startsWith("replaying-")).map((f) => path.join(dir, f));
        for (const b of batches) {
          const text = await fs.readFile(b, "utf8").catch(() => "");
          const keep: string[] = [];
          for (const line of text.split("\n")) {
            if (!line.trim()) continue;
            let r: RequestRecord;
            try {
              const parsed = JSON.parse(line) as RequestRecord & { created_at?: string | Date };
              r = { ...parsed, created_at: parsed.created_at ? new Date(parsed.created_at) : undefined };
            } catch {
              out.dropped++; // a torn line from a crash mid-write
              continue;
            }
            try {
              await log.record(r);
              out.saved++;
            } catch (err) {
              if (isDuplicate(err)) out.saved++;
              else keep.push(line);
            }
          }
          await append(keep).catch((err) => console.error("[outbox]", err instanceof Error ? err.message : err));
          out.kept += keep.length;
          await fs.rm(b, { force: true });
        }
        return out;
      })().finally(() => {
        replaying = null;
      });
      return replaying;
    },
  };
}

/** The outbox the server uses, from JHOLA_OUTBOX_DIR; none when it isn't set (development keeps failures in the error log). */
export function outboxFromEnv(): Outbox | null {
  const dir = process.env.JHOLA_OUTBOX_DIR;
  return dir ? createOutbox(dir) : null;
}
