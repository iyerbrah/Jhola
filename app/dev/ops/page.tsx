import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Ops } from "@/lib/log/ops";
import { OpsBody } from "@/components/ops/OpsBody";

export const metadata: Metadata = { title: "Ops preview", robots: { index: false } };

/** Made-up numbers, only to see the /ops layout filled in without a database. Development only. */
const SAMPLE: Ops = {
  days: 30,
  funnel: { runs: 42, ready: 31, ordered: 18 },
  orders: { n: 18, avg_total: 1184, median_total: 1020, with_budget: 11, median_budget_use: 0.91, within_budget: 0.82, reorders: 3 },
  cost: { total_usd: 0.61, per_order_usd: 0.034, per_turn_usd: 0.0089 },
  latency: { turns: 69, p50_ms: 5200, p95_ms: 10400 },
  languages: { en: 30, hinglish: 9, hi: 3 },
  failures: [
    { reason: "a need with no product", runs: 5, example: "00000000-0000-4000-8000-000000000001" },
    { reason: "waiting for the shopper's yes", runs: 4, example: "00000000-0000-4000-8000-000000000002" },
    { reason: "failed check: budget", runs: 2, example: "00000000-0000-4000-8000-000000000003" },
  ],
};

export default function OpsPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-10 sm:px-6">
      <p className="mb-8 rounded bg-turmeric/30 px-3 py-2 text-sm">Preview with made-up numbers: the real page is /ops.</p>
      <OpsBody ops={SAMPLE} />
    </main>
  );
}
