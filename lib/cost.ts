/**
 * USD prices per 1M tokens. OpenAI direct from developers.openai.com/api/docs/pricing (checked Oct 25, 2026);
 * OpenRouter from openrouter.ai/api/v1/models (gpt-5.4-mini checked Nov 12, 2026; the rest Dec 13, 2026).
 * Update this table if you change OPENAI_MODEL / OPENROUTER_MODEL or prices change.
 */
const PRICES: Record<string, { input: number; cached: number; output: number }> = {
  "gpt-5.4-mini": { input: 0.75, cached: 0.075, output: 4.5 },
  "openai/gpt-5.4-mini": { input: 0.75, cached: 0.075, output: 4.5 },
  // Candidates in the cost / quality frontier (evals/frontier).
  "openai/gpt-5-nano": { input: 0.05, cached: 0.01, output: 0.4 },
  "deepseek/deepseek-v4-flash": { input: 0.09, cached: 0.018, output: 0.18 },
  "anthropic/claude-haiku-5.5": { input: 0.1, cached: 0.01, output: 0.5 },
  "openai/gpt-6-luna": { input: 0.1, cached: 0.01, output: 0.5 },
  // The default's name on OpenAI direct (LLM_PROVIDER=openai): OpenRouter's price, not checked on OpenAI's page.
  "gpt-6-luna": { input: 0.1, cached: 0.01, output: 0.5 },
  "openai/gpt-5.4-nano": { input: 0.2, cached: 0.02, output: 1.25 },
  "openai/gpt-5.6-terra": { input: 2, cached: 0.2, output: 12 },
};

type Usage = { input_tokens: number; cached_tokens: number; output_tokens: number };

/** Price row for a model name, including dated names like "gpt-5.4-mini-2026-03-17". */
export function pricesFor(model: string) {
  const key = Object.keys(PRICES)
    .sort((a, b) => b.length - a.length)
    .find((k) => model === k || model.startsWith(`${k}-`));
  return key ? PRICES[key] : null;
}

/** Cost in USD, or null if the model's price isn't in the table. Cached input is billed at its own rate. */
export function costUsd(model: string, u: Usage): number | null {
  const p = pricesFor(model);
  if (!p) return null;
  const uncached = Math.max(0, u.input_tokens - u.cached_tokens);
  return (uncached * p.input + u.cached_tokens * p.cached + u.output_tokens * p.output) / 1_000_000;
}

/** For showing what a turn cost in rupees. A fixed rate, not a live one: good enough for "₹0.40 to run". */
export const USD_TO_INR = 88;
