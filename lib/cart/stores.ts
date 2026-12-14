/**
 * Three fictional neighbourhood dark stores the cart can ship from. Neutral names, never real brands.
 *
 * Each store trades speed for price: the fast one is a little pricier and carries a little less; the slow
 * one is the cheapest and carries the most. Stock and price spread per product come from a stable hash of
 * (store id, product id), so the same cart always gets the same offers (tests and evals stay stable).
 * Pure: no I/O, no clock, no randomness.
 */
import type { Product } from "../schema";

export type Store = {
  id: string;
  name: string;
  /** The same name in Devanagari, for Hindi replies. */
  name_hi: string;
  /** Typical minutes to the door. */
  eta_min: number;
  /** Price level against the catalog price (1.06 = 6% dearer); each product then moves up to ±3% around it. */
  markup: number;
  /** Share of products it carries (0-1). */
  stock_rate: number;
  /** Small-cart fee: the first band whose `under` the items total is below applies; none = free delivery. */
  fees: { under: number; fee_inr: number }[];
};

export const STORES: readonly Store[] = [
  {
    id: "gali4",
    name: "Gali No. 4 Store",
    name_hi: "गली नं. 4 स्टोर",
    eta_min: 12,
    markup: 1.06,
    stock_rate: 0.94,
    fees: [
      { under: 199, fee_inr: 30 },
      { under: 499, fee_inr: 20 },
    ],
  },
  {
    id: "chowk",
    name: "Chowk Mart",
    name_hi: "चौक मार्ट",
    eta_min: 22,
    markup: 1.02,
    stock_rate: 0.96,
    fees: [
      { under: 199, fee_inr: 25 },
      { under: 499, fee_inr: 15 },
    ],
  },
  {
    id: "nukkad",
    name: "Nukkad Depot",
    name_hi: "नुक्कड़ डिपो",
    eta_min: 35,
    markup: 0.99,
    stock_rate: 0.98,
    fees: [{ under: 299, fee_inr: 20 }],
  },
];

export const STORE_BY_ID: ReadonlyMap<string, Store> = new Map(STORES.map((s) => [s.id, s]));

/** Per-product price spread around the store's markup. */
export const PRICE_JITTER = 0.03;

/** A stable number in [0, 1) for a string: FNV-1a, then a murmur3 finaliser so nearby ids spread out. */
export function unitHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 0x1_0000_0000;
}

function storeOf(storeId: string): Store {
  const s = STORE_BY_ID.get(storeId);
  if (!s) throw new Error(`unknown store ${storeId}`);
  return s;
}

/** Whether the store carries the product (deterministic). Unknown stores carry nothing. */
export function stocks(storeId: string, productId: string): boolean {
  const s = STORE_BY_ID.get(storeId);
  return !!s && unitHash(`stock|${s.id}|${productId}`) < s.stock_rate;
}

/** One pack's price at the store, in whole rupees (deterministic, at least ₹1). */
export function priceAt(storeId: string, product: Pick<Product, "id" | "price">): number {
  const s = storeOf(storeId);
  const jitter = (unitHash(`price|${s.id}|${product.id}`) * 2 - 1) * PRICE_JITTER;
  return Math.max(1, Math.round(product.price * s.markup * (1 + jitter)));
}

/** The store's small-cart fee for an order of this items total. Nothing ordered, nothing charged. */
export function feeAt(storeId: string, items_inr: number): number {
  if (items_inr <= 0) return 0;
  return storeOf(storeId).fees.find((b) => items_inr < b.under)?.fee_inr ?? 0;
}
