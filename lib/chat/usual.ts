/**
 * "My usual": the last order, kept in this browser, to build again with one tap and no model call.
 * Every counted line keeps the product that was ordered, so the same cart comes back; the solver still
 * checks stock, diet and rules, and stands in a close match for anything sold out.
 */
import { SessionSchema, type Cart, type Session } from "../cart/types";

export const USUAL_KEY = "jhola:usual:v1";

export type Usual = { saved_at: string; items: number; total: number; session: Session };

/** What to keep from an order: only the needs that were in the cart, each pinned to what was bought. */
export function usualFrom(session: Session, cart: Cart, now = new Date()): Usual | null {
  const counted = cart.lines.filter((l) => l.counted);
  if (!counted.length) return null;
  const kept = new Set(counted.map((l) => l.need_id));
  // The shopper's own picks stay pins ("Your pick"); every other line comes back as a choice, which keeps
  // the same product but gives way if it breaks a rule or sells out.
  const pins = session.pins.filter((p) => kept.has(p.need_id));
  const pinned = new Set(pins.map((p) => p.need_id));
  const choices = Object.fromEntries(counted.filter((l) => !pinned.has(l.need_id)).map((l) => [l.need_id, l.product.id]));
  return {
    saved_at: now.toISOString(),
    items: counted.length,
    total: cart.total,
    session: {
      brief: { ...session.brief, plan: [], assumptions: [] },
      needs: session.needs.filter((n) => kept.has(n.id)).map((n) => ({ ...n, ticked: true })),
      pins,
      picks: { ...choices },
      choices,
    },
  };
}

/** Reads a saved usual back, or null if there is none or it no longer fits the session shape. */
export function parseUsual(raw: string | null): Usual | null {
  if (!raw) return null;
  try {
    const u = JSON.parse(raw) as Usual;
    const s = SessionSchema.safeParse(u.session);
    if (!s.success || typeof u.total !== "number" || typeof u.items !== "number" || typeof u.saved_at !== "string") return null;
    return { ...u, session: s.data };
  } catch {
    return null;
  }
}

/** The usual saved in this browser (browser only). */
export function loadUsual(): Usual | null {
  try {
    return parseUsual(localStorage.getItem(USUAL_KEY));
  } catch {
    return null;
  }
}
