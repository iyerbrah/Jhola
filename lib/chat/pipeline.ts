/**
 * What every solved cart goes through before anyone sees it, in one place for the loop and the tools:
 * "you might have missed" add-ons, the delivery plan (which never changes lines or the total), the review
 * checks plus the occasion's essentials check, and, on a first build, the occasion's missing essentials
 * as needs so the cart gets ice, cups and a second drink without another model call.
 */
import type { CatalogIndex } from "../catalog";
import type { Product } from "../schema";
import { applyDelivery } from "../cart/delivery";
import { essentialsCheck, missingNeeds } from "../cart/essentials";
import { missedFor } from "../cart/missed";
import { review } from "../cart/review";
import { DEFAULT_PEOPLE } from "../cart/solve";
import type { Cart, Check, Need, Session } from "../cart/types";

/** The solver's cart with its add-on suggestions and delivery plan. */
export function finishCart(session: Session, solved: Cart, products: Product[]): Cart {
  const cart = { ...solved, missed: missedFor(session, solved, products) };
  return applyDelivery(cart, session.brief);
}

/** The review's checks, plus whether the occasion's essentials are in (a warning, never a failure). */
export function checksFor(session: Session, cart: Cart, index: CatalogIndex): Check[] {
  const checks = review(session, cart, index);
  const occasion = session.brief.occasion;
  if (!occasion) return checks;
  return [...checks, essentialsCheck(occasion, cart, session.needs).check];
}

/**
 * Needs the occasion can't do without that the plan left out (ice, cups, plates, tissues, a second drink),
 * ready to add, for kinds the store has. Empty without an occasion.
 */
export function occasionTopUp(session: Session, cart: Cart, kinds: Set<string>): Need[] {
  const b = session.brief;
  if (!b.occasion) return [];
  const people = b.people ?? DEFAULT_PEOPLE;
  const kids = Math.min(people, b.kids ?? 0);
  return missingNeeds(b.occasion, cart, session.needs, people - kids, kids, { diet: b.diet }).filter((n) => kinds.has(n.kind));
}
