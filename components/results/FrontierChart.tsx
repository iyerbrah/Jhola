/**
 * Pass rate against cost per turn, one dot per model: the cost / quality frontier. Plain SVG rendered on the
 * server, like TrendChart. Cost is on a log scale (the models differ by 10× and more). The chosen model is a
 * filled square, the others open circles, so the pick doesn't rely on colour; a table with the same numbers
 * and each model's verdict sits under the chart.
 */
import type { FrontierPoint, Verdict } from "@/evals/frontier";

const W = 720;
const H = 260;
const PAD = { top: 16, right: 24, bottom: 40, left: 44 };

const short = (model: string) => model.replace(/^[^/]+\//, "");
const money = (usd: number) => (usd < 0.001 ? `$${usd.toFixed(5)}` : `$${usd.toFixed(4)}`);
const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);

export function FrontierChart({ points, verdicts, chosen, caption }: { points: FrontierPoint[]; verdicts: Verdict[]; chosen: string | null; caption: string }) {
  const scored = points.filter((p) => !p.unusable && p.cost_per_turn_usd > 0);
  const costs = scored.map((p) => p.cost_per_turn_usd);
  const lo = Math.log10(Math.min(...costs, 0.001) / 1.5);
  const hi = Math.log10(Math.max(...costs, 0.01) * 1.5);
  const rates = scored.map((p) => p.pass_rate);
  const yLo = Math.max(0, Math.floor((Math.min(...rates, 1) - 0.05) * 10) / 10);
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (usd: number) => PAD.left + ((Math.log10(usd) - lo) / (hi - lo)) * plotW;
  const y = (r: number) => PAD.top + plotH - ((r - yLo) / (1 - yLo)) * plotH;
  const ticks = [0.0001, 0.0003, 0.001, 0.003, 0.01, 0.03, 0.1].filter((t) => Math.log10(t) >= lo && Math.log10(t) <= hi);
  const yTicks = [yLo, (yLo + 1) / 2, 1];
  const verdict = new Map(verdicts.map((v) => [v.model, v]));

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${caption} The table below has the same numbers.`}>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--color-ink-soft)">
              {Math.round(t * 100)}%
            </text>
          </g>
        ))}
        {ticks.map((t) => (
          <text key={t} x={x(t)} y={H - PAD.bottom + 16} textAnchor="middle" fontSize={11} fill="var(--color-ink-soft)">
            ${t}
          </text>
        ))}
        <text x={PAD.left + plotW / 2} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--color-ink-soft)">
          cost per turn (log scale) →
        </text>
        {scored.map((p) => {
          const cx = x(p.cost_per_turn_usd);
          const cy = y(p.pass_rate);
          const pick = p.model === chosen;
          return (
            <g key={p.model}>
              <title>{`${p.model}: ${pct(p.pass_rate)} passed, ${money(p.cost_per_turn_usd)} a turn, p95 ${(p.latency_p95_ms / 1000).toFixed(1)} s`}</title>
              {pick ? <rect x={cx - 6} y={cy - 6} width={12} height={12} fill="#0a5a32" /> : <circle cx={cx} cy={cy} r={6} fill="var(--color-paper)" stroke="#0a5a32" strokeWidth={2.5} />}
              <text x={cx + 10} y={cy} dy="0.32em" fontSize={12} fill="var(--color-ink)" fontWeight={pick ? 700 : 400}>
                {short(p.model)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-sm text-ink-soft">{caption}</figcaption>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b-2 border-ink">
              <th className="py-2 pr-4 font-semibold">Model</th>
              <th className="py-2 pr-4 text-right font-semibold">Passed</th>
              <th className="py-2 pr-4 text-right font-semibold">Cost a turn</th>
              <th className="py-2 pr-4 text-right font-semibold">p95</th>
              <th className="py-2 font-semibold">Meets the bar?</th>
            </tr>
          </thead>
          <tbody>
            {[...points]
              .sort((a, b) => a.cost_per_turn_usd - b.cost_per_turn_usd)
              .map((p) => {
                const v = verdict.get(p.model);
                return (
                  <tr key={p.model} className="border-b border-line align-top">
                    <td className="py-2 pr-4">
                      {p.model}
                      {p.model === chosen && <span className="ml-2 font-semibold text-sign">chosen</span>}
                    </td>
                    <td className="num py-2 pr-4 text-right">{p.unusable ? "–" : `${p.passed} of ${p.scenarios}`}</td>
                    <td className="num py-2 pr-4 text-right">{p.unusable ? "–" : money(p.cost_per_turn_usd)}</td>
                    <td className="num py-2 pr-4 text-right">{p.unusable ? "–" : `${(p.latency_p95_ms / 1000).toFixed(1)} s`}</td>
                    <td className="py-2">{v?.ok ? "Yes" : `No: ${v?.why.join("; ")}`}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
