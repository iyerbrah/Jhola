/**
 * "You might have missed": things that usually go with what's in the cart, picked by code from a fixed
 * table, never by the model. A suggestion is a kind the cart doesn't have yet, filled with one in-stock
 * product that fits the shopper's diet, allergies and rules, at a modest price for its kind.
 *
 * Shown under the cart; one tap adds it (the "add_product" action), and the solver takes it from there.
 */
import { packLabel, type Product } from "../schema";
import { blockedBy } from "./solve";
import { toLineProduct, type Cart, type Missed, type Session } from "./types";

/** kind -> kinds that usually go with it, most likely first. Every name is a catalogue kind (tested). */
export const GOES_WITH: Record<string, string[]> = {
  bread: ["butter", "jam", "eggs", "cheese"],
  pav_buns: ["butter", "pav_bhaji_masala"],
  eggs: ["bread", "butter"],
  milk: ["tea", "coffee", "sugar", "cornflakes"],
  tea: ["milk", "sugar", "biscuits"],
  coffee: ["milk", "sugar"],
  cornflakes: ["milk", "honey"],
  oats: ["milk", "honey", "banana"],
  muesli: ["milk", "yogurt"],
  poha: ["peanuts", "curry_leaves", "lemon"],
  dosa_batter: ["chutney", "sambar_masala"],
  idli_rice: ["urad_dal", "chutney"],
  pasta: ["pasta_sauce", "cheese", "herbs_seasoning", "olive_oil"],
  noodles: ["soy_sauce", "chilli_sauce", "capsicum"],
  pizza_base: ["pizza_sauce", "cheese", "olives_jalapenos"],
  rice: ["toor_dal", "ghee"],
  basmati_rice: ["biryani_masala", "curd", "onion"],
  atta: ["ghee", "cooking_oil"],
  toor_dal: ["rice", "ghee", "turmeric"],
  moong_dal: ["rice", "ghee"],
  rajma: ["rice", "onion", "tomato"],
  kabuli_chana: ["chole_masala", "onion", "tomato"],
  paneer: ["paneer_masala", "capsicum", "onion", "cream"],
  chicken: ["chicken_masala", "ginger_garlic_paste", "onion", "curd"],
  mutton: ["meat_masala", "ginger_garlic_paste", "onion"],
  fish: ["lemon", "turmeric"],
  onion: ["tomato", "green_chilli"],
  tomato: ["onion", "coriander_leaves"],
  potato: ["onion"],
  chips: ["soft_drink", "dips_dressings"],
  namkeen: ["tea", "soft_drink"],
  popcorn: ["soft_drink"],
  soft_drink: ["chips"],
  ice_cream: ["chocolate"],
  cake_mix: ["butter", "eggs"],
  maida: ["baking_essentials", "sugar", "butter"],
  biscuits: ["tea", "milk"],
  detergent: ["fabric_care"],
  dishwash: ["scrub_pad"],
  floor_cleaner: ["mop"],
  toilet_cleaner: ["toilet_other_brushes"],
  garbage_bags: ["dustbin"],
  shampoo: ["conditioner"],
  toothpaste: ["toothbrush"],
  razor: ["shaving"],
  shaving: ["razor"],
  face_wash: ["face_cream", "sunscreen"],
  diapers: ["baby_wipes"],
  baby_food: ["baby_wipes"],
  dog_food: ["pet_treats"],
  cat_food: ["pet_treats"],
  disposable_cups_plates: ["tissues", "garbage_bags"],
  party_supplies: ["disposable_cups_plates", "soft_drink"],
};

const words = (kind: string) => kind.replace(/_/g, " ");

/**
 * A modest add-on: in stock, allowed by the brief, at the kind's lower-quartile price. Not the cheapest
 * (often an odd tiny pack) and not the median (a suggestion shouldn't be the priciest line in the cart).
 */
function typical(products: Product[], session: Session): Product | null {
  const ok = products.filter((p) => p.in_stock && !blockedBy(p, session.brief)).sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
  return ok.length ? ok[Math.floor((ok.length - 1) / 4)] : null;
}

const byKindCache = new WeakMap<Product[], Map<string, Product[]>>();
function byKind(products: Product[]): Map<string, Product[]> {
  let m = byKindCache.get(products);
  if (!m) {
    m = new Map();
    for (const p of products) {
      const list = m.get(p.sub_category);
      if (list) list.push(p);
      else m.set(p.sub_category, [p]);
    }
    byKindCache.set(products, m);
  }
  return m;
}

/** Up to `limit` code-picked suggestions for this cart, in the order of the lines they go with. */
export function missedFor(session: Session, cart: Cart, products: Product[], limit = 6): Missed[] {
  const kinds = byKind(products);
  // An add-on, not a second shop: at most ₹200 or a fifth of the cart, whichever is more.
  const cap = Math.max(200, cart.total / 5);
  const has = new Set([...session.needs.map((n) => n.kind), ...cart.lines.map((l) => l.product.sub_category)]);
  const out: Missed[] = [];
  for (const line of cart.lines.filter((l) => l.counted)) {
    for (const kind of GOES_WITH[line.product.sub_category] ?? []) {
      if (out.length >= limit) return out;
      if (has.has(kind)) continue;
      const p = typical(kinds.get(kind) ?? [], session);
      has.add(kind);
      if (p && p.price <= cap) out.push({ kind, for_kind: line.product.sub_category, why: `goes with ${words(line.product.sub_category)}`, product: toLineProduct(p, packLabel(p)) });
    }
  }
  return out;
}
