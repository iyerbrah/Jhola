/**
 * GET /api/health: is this server ready to take shoppers? Used by the deploy script before it keeps a
 * new release (and rolls back if not), and by anyone checking the live site.
 *
 * "ok" means the app runs and its catalogue loaded. The database is reported but doesn't decide "ok":
 * without it the app still serves shoppers (logs fall back), and a deploy shouldn't roll back for it.
 */
import type { Sql } from "./log/db";

export type Health = {
  ok: boolean;
  catalog_products: number;
  db: "ok" | "down" | "off";
  commit: string | null;
};

export async function checkHealth(deps: { sql: Sql | null; catalogSize: number; commit?: string | null; timeoutMs?: number }): Promise<Health> {
  let db: Health["db"] = "off";
  if (deps.sql) {
    const sql = deps.sql;
    const timeout = new Promise<"down">((res) => setTimeout(() => res("down"), deps.timeoutMs ?? 1500).unref?.());
    db = await Promise.race([sql`select 1`.then(() => "ok" as const, () => "down" as const), timeout]);
  }
  return { ok: deps.catalogSize > 0, catalog_products: deps.catalogSize, db, commit: deps.commit ?? null };
}
