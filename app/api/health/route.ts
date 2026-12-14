import { catalog } from "@/lib/catalog";
import { checkHealth } from "@/lib/health";
import { json } from "@/lib/http";
import { getSql } from "@/lib/log/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const h = await checkHealth({ sql: getSql(), catalogSize: catalog.length, commit: process.env.JHOLA_COMMIT || null });
  return json(h, h.ok ? 200 : 503);
}
