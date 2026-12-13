import Link from "next/link";
import { pct, secs, usd } from "@/components/format";
import { H2, StatBoard } from "@/components/ui";
import type { Ops } from "@/lib/log/ops";

const inr = (n: number | null) => (n == null ? "–" : `₹${Math.round(n).toLocaleString("en-IN")}`);
const of = (a: number, b: number) => (b ? pct(a / b) : "–");

/** The /ops numbers, laid out. */
export function OpsBody({ ops }: { ops: Ops }) {
  const { funnel: f, orders: o, cost: c, latency: l, languages: lang } = ops;
  const langTotal = lang.en + lang.hinglish + lang.hi;
  return (
    <>
      <section aria-labelledby="funnel">
        <h2 id="funnel" className={H2}>
          From message to order
        </h2>
        <p className="mt-2 text-ink-soft">A run is one chat. It&apos;s ready when its last turn&apos;s cart passes every check; ordered when the shopper presses &ldquo;Looks good, I&apos;m done&rdquo;.</p>
        <div className="mt-5">
          <StatBoard
            cols={3}
            items={[
              ["Runs", String(f.runs), "with at least one message"],
              ["Ended with a ready cart", of(f.ready, f.runs), `${f.ready} of ${f.runs} runs`],
              ["Ordered", of(f.ordered, f.runs), `${f.ordered} of ${f.runs} runs`],
            ]}
          />
        </div>
      </section>

      <section aria-labelledby="orders" className="mt-14">
        <h2 id="orders" className={H2}>
          Orders
        </h2>
        <div className="mt-5">
          <StatBoard
            cols={4}
            items={[
              ["Average order", inr(o.avg_total), `median ${inr(o.median_total)}, over ${o.n} order${o.n === 1 ? "" : "s"}`],
              ["Basket vs budget", o.median_budget_use == null ? "–" : pct(o.median_budget_use), `median share of the budget used, over ${o.with_budget} order${o.with_budget === 1 ? "" : "s"} with one`],
              ["At or under budget", pct(o.within_budget), `of ${o.with_budget} with a budget`],
              ["From “my usual”", String(o.reorders), `of ${o.n} orders`],
            ]}
          />
        </div>
      </section>

      <section aria-labelledby="cost" className="mt-14">
        <h2 id="cost" className={H2}>
          Cost and speed
        </h2>
        <div className="mt-5">
          <StatBoard
            cols={4}
            items={[
              ["Model cost per order", usd(c.per_order_usd), `${usd(c.total_usd)} in all ÷ ${o.n} order${o.n === 1 ? "" : "s"}`],
              ["Cost per turn", usd(c.per_turn_usd), `over ${l.turns} turns`],
              ["Turn, median", secs(l.p50_ms), `over ${l.turns} turns`],
              ["Turn, p95", secs(l.p95_ms), "19 in 20 turns were faster"],
            ]}
          />
        </div>
        <p className="mt-6 text-ink-soft">
          First messages:{" "}
          {langTotal
            ? `${lang.en} English, ${lang.hinglish} Hinglish, ${lang.hi} Hindi (of ${langTotal} runs).`
            : "none yet."}
        </p>
      </section>

      <section aria-labelledby="failures" className="mt-14 mb-16">
        <h2 id="failures" className={H2}>
          Why runs fell short
        </h2>
        <p className="mt-2 max-w-2xl text-ink-soft">
          Runs whose last turn wasn&apos;t ready to order, by reason (a run can have more than one). Each links to its newest example; the shopper&apos;s words stay private there.
        </p>
        {ops.failures.length === 0 ? (
          <p className="mt-6 text-lg">Every run ended with a ready cart.</p>
        ) : (
          <table className="mt-6 w-full max-w-3xl text-left">
            <thead>
              <tr className="border-b-2 border-ink text-sm">
                <th className="py-2 pr-4 font-semibold">Reason</th>
                <th className="py-2 pr-4 text-right font-semibold">Runs</th>
                <th className="py-2 font-semibold">Example</th>
              </tr>
            </thead>
            <tbody>
              {ops.failures.map((r) => (
                <tr key={r.reason} className="border-b border-line">
                  <td className="py-2 pr-4">{r.reason}</td>
                  <td className="num py-2 pr-4 text-right">{r.runs}</td>
                  <td className="py-2">
                    <Link href={`/history/${r.example}`} className="whitespace-nowrap underline decoration-sign underline-offset-4 hover:text-sign">
                      Open the run
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
