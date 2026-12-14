/**
 * How a message becomes a cart, as one inline SVG: the shopper at the top, the cart and reply at the bottom,
 * and the one box that is a model call marked apart from the boxes that are plain code. Drawn on a 372-wide
 * grid so it reads at phone width without scaling the text down. Colours are theme tokens (fill-paper,
 * stroke-sign, …), so it follows light and dark mode. The side systems (evals, the run log, the group cart)
 * sit beside it as plain cards.
 */

type Node = { title: string; sub: string[]; kind: "you" | "code" | "model" };

const NODES: Node[] = [
  { title: "You", sub: ["Voice or text", "English, Hinglish or Hindi"], kind: "you" },
  { title: "Next.js API", sub: ["Rate limits, a daily spend cap", "Streams each step as it happens"], kind: "code" },
  { title: "Agent tool loop", sub: ["GPT-6 Luna via OpenRouter", "At most 6 model calls, 25 s"], kind: "model" },
  { title: "Tools", sub: ["update_cart, choose, what_if,", "search, pin, ask_shopper, finish"], kind: "code" },
  { title: "Deterministic solver", sub: ["Diet, allergies, rules: hard filters", "Budget: an exact knapsack"], kind: "code" },
  { title: "Checks", sub: ["An independent checklist", "finish is refused while one fails"], kind: "code" },
  { title: "Delivery planner", sub: ["3 fictional dark stores", "Time vs money, one recommendation"], kind: "code" },
  { title: "Cart + reply", sub: ["Every price and pack from code", "Clean turns: code writes the reply"], kind: "you" },
];

const W = 372;
const X = 38;
const BW = 282;
const BH = 66;
const GAP = 24;
const TOP = 44;
const y = (i: number) => TOP + i * (BH + GAP);
const H = y(NODES.length) + 8;

const BOX: Record<Node["kind"], { box: string; title: string; sub: string }> = {
  you: { box: "fill-sign stroke-sign-deep", title: "fill-on-sign", sub: "fill-on-sign-soft" },
  code: { box: "fill-paper stroke-sign", title: "fill-ink", sub: "fill-ink-soft" },
  model: { box: "fill-turmeric-soft stroke-turmeric-deep", title: "fill-ink", sub: "fill-turmeric-text" },
};

export function ArchitectureDiagram({ className = "" }: { className?: string }) {
  const agent = y(2) + BH / 2;
  const checks = y(5) + BH / 2;
  const solver = y(4) + BH / 2;
  const api = y(1) + BH / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="arch-title arch-desc" className={`h-auto w-full max-w-[440px] ${className}`}>
      <title id="arch-title">How Jhola turns a message into a cart</title>
      <desc id="arch-desc">
        You speak or type in English, Hinglish or Hindi. The Next.js API applies rate limits and a daily spend cap. The agent tool loop, the only part that calls a model (GPT-6 Luna via
        OpenRouter), calls tools. Every editing tool runs the deterministic solver, which applies diet, allergies and rules as hard filters and fits the budget with an exact knapsack. An
        independent checklist reviews the cart and sends the result back to the agent until every check passes. The delivery planner compares 3 fictional dark stores on time and money. Code
        returns the cart and, on clean turns, writes the reply. Taps on the cart skip the model and go straight to the solver.
      </desc>
      <defs>
        <marker id="arch-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="fill-sign" />
        </marker>
        <marker id="arch-arrow-rani" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="fill-rani" />
        </marker>
      </defs>

      {/* Legend */}
      <g aria-hidden>
        <rect x={X} y={8} width={14} height={14} rx={3} className="fill-turmeric-soft stroke-turmeric-deep" strokeWidth={2} />
        <text x={X + 20} y={20} className="fill-ink text-[12px]">
          model call
        </text>
        <rect x={X + 104} y={8} width={14} height={14} rx={3} className="fill-paper stroke-sign" strokeWidth={2} />
        <text x={X + 124} y={20} className="fill-ink text-[12px]">
          plain code, tested
        </text>
      </g>

      {/* The main path, top to bottom */}
      {NODES.slice(0, -1).map((_, i) => (
        <line key={`a${i}`} x1={X + BW / 2} y1={y(i) + BH} x2={X + BW / 2} y2={y(i + 1) - 3} className="stroke-sign" strokeWidth={2} markerEnd="url(#arch-arrow)" />
      ))}

      {/* Checks report back to the agent, which acts again until they pass */}
      <path d={`M ${X + BW} ${checks} H ${W - 14} V ${agent} H ${X + BW + 4}`} fill="none" className="stroke-rani" strokeWidth={2} strokeDasharray="5 4" markerEnd="url(#arch-arrow-rani)" />
      <text transform={`translate(${W - 6} ${(agent + checks) / 2}) rotate(90)`} textAnchor="middle" className="fill-rani text-[11px] font-semibold">
        cart + checks, until they pass
      </text>

      {/* Taps skip the model */}
      <path d={`M ${X} ${api} H 16 V ${solver} H ${X - 4}`} fill="none" className="stroke-sign" strokeWidth={2} strokeDasharray="2 4" markerEnd="url(#arch-arrow)" />
      <text transform={`translate(9 ${(api + solver) / 2}) rotate(-90)`} textAnchor="middle" className="fill-ink-soft text-[11px] font-semibold">
        taps: no model call
      </text>

      {NODES.map((n, i) => {
        const c = BOX[n.kind];
        return (
          <g key={n.title}>
            <rect x={X} y={y(i)} width={BW} height={BH} rx={10} className={c.box} strokeWidth={2} />
            <text x={X + 14} y={y(i) + 23} className={`${c.title} text-[15px] font-semibold`}>
              {n.title}
            </text>
            {n.sub.map((s, j) => (
              <text key={s} x={X + 14} y={y(i) + 41 + j * 15} className={`${c.sub} text-[12px]`}>
                {s}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

const SIDE = [
  {
    title: "Eval suite",
    body: "123 scripted chats played against the real model and scored by code, with no AI judge. Every prompt or model change is measured against it.",
  },
  {
    title: "Run log and History",
    body: "Every turn goes to Postgres with a trace of each model and tool call. Low-rated or failed runs become candidate eval cases, with phone numbers and emails masked.",
  },
  {
    title: "Group cart",
    body: "Friends open one link and add their wishes; the solver packs one jhola for everyone, each line tagged with who it's for.",
    isNew: true,
  },
];

/** The diagram with the side systems next to it. */
export function Architecture() {
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,440px)_1fr] lg:gap-12">
      <ArchitectureDiagram className="mx-auto lg:mx-0" />
      <ul className="grid gap-5">
        {SIDE.map((s) => (
          <li key={s.title} className="rounded-md border-2 border-dashed border-sign bg-paper p-4">
            <h3 className="wide flex items-center gap-2 font-semibold text-ink">
              {s.title}
              {s.isNew && <span className="rounded-full bg-rani-soft px-2 py-0.5 text-xs font-semibold text-rani">new</span>}
            </h3>
            <p className="mt-1 leading-relaxed text-ink-soft">{s.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
