/**
 * Grows data/grocery.csv from the CC0 BigBasket dataset (data/raw/bigbasket-products.csv), in two steps:
 *
 *  1. Refine: products in broad kinds move to precise ones (kinds.ts REFINE). Their IDs never change.
 *  2. Import: rows of the sub-categories in kinds.ts BB_RULES become new products, with a varied set per kind
 *     (cheap to premium, many brands), up to a cap per kind.
 *
 * Food tags err safe. A product's allergens are the union of its kind's defaults, what most of its kind
 * already contains, and words in its name; a diet tag is given only when the kind is reliably that diet and the
 * name doesn't contradict it. A wrong "contains" only removes a choice; a wrong "free from" could hurt someone.
 *
 * A kind that ends up too thin for a real choice (fewer than 3 in stock, or one brand of a packaged good) is
 * undone: refined products go back to their broad kind, imported ones are left out.
 *
 * Pure: scripts/import-bigbasket.ts does the file IO. Every imported product is recorded in the ledger
 * (source row -> ID), so re-running imports nothing twice and every product traces back to its row.
 */
import { CONTAINS, isFood, type Category, type Contains, type Unit } from "../../lib/schema";
import type { Row } from "./grocery";
import { BB_RULES, NEW_KINDS, REFINE } from "./kinds";

/** A hand-curated product (data/catalog/curated.csv): real brands and pack sizes, illustrative prices. Tags come from its kind and name. */
export type CuratedRow = { kind: string; brand: string; name: string; pack_size: string; unit: string; price: string };
export const curatedKey = (c: CuratedRow) => `curated:${c.brand}|${c.name}|${c.pack_size}${c.unit}`;

export type RawRow = { ProductName: string; Brand: string; Price: string; DiscountPrice: string; Quantity: string; Category: string; SubCategory: string };
export type Ledger = Record<string, string>;

/** Most products a kind may have after an import. Existing products always stay, even above it. */
export const CAP = { food: 30, nonFood: 20 };
const MAX_PRICE = 3000;
// Non-food sizes can be a capacity (a 10 L dustbin, a 1 L bottle), so they may be bigger.
const MAX_PACK = { food: { g: 5000, ml: 5000, pcs: 30 }, nonFood: { g: 5000, ml: 25000, pcs: 200 } };
/**
 * 2022 BigBasket prices to Nov 2026 ones: the median ratio of today's catalogue price to the dataset's sale
 * price, over the products in both (1,156 matched rows, worked out on 13 Dec 2026).
 */
export const PRICE_FACTOR: Partial<Record<Category, number>> & { default: number } = { default: 1.172, fruits_vegetables: 1.41, personal_care: 1.25 };
/** One product in 20 is out of stock, as in the rest of the catalogue, so stand-ins show up. */
const OUT_OF_STOCK_ONE_IN = 20;
const MIN_IN_STOCK = 3;
/** Fresh food comes from one shop brand, so brand variety isn't asked of these. */
const SINGLE_BRAND_OK = new Set<string>(["fruits_vegetables", "eggs_meat"]);

// ---------- Rows ----------

/** "500 g" -> {500, g}; "1 kg" -> {1000, g}; "12 pcs" -> {12, pcs}. Multipacks ("2x200 g") and combos return null. */
export function parseSize(q: string): { pack_size: number; unit: Unit } | null {
  const m = q.trim().match(/^(\d+(?:\.\d+)?)\s*(g|gm|gms|kg|ml|l|ltr|pcs?|pieces?)$/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  const u = m[2].toLowerCase();
  if (!(n > 0)) return null;
  if (u === "kg") return { pack_size: Math.round(n * 1000), unit: "g" };
  if (u === "l" || u === "ltr") return { pack_size: Math.round(n * 1000), unit: "ml" };
  if (u.startsWith("g")) return { pack_size: n, unit: "g" };
  if (u === "ml") return { pack_size: n, unit: "ml" };
  return { pack_size: n, unit: "pcs" };
}

// Marketing phrases that aren't part of a product's name ("Rich In Dietary Fibre", "Helps To Detox").
const MARKETING =
  /\b(rich in|high in|helps?|boosts?|perfect for|made with|enhances|adds? flavou?r|no added|source of|stays? softer|good for|ideal for|used (o|f)r|for longer|great for|with goodness|nutritious|healthy cooking|trans fat free|provides)\b.*$/i;

/** Shorten long marketing names: "Poha /Avalakki/Aval - Thick, Makers..." -> "Poha - Thick" (the Nov 2026 build's rule). */
export function cleanName(raw: string): string {
  let s = raw.replace(/�/g, "e").replace(/Â/g, "").replace(/\s+/g, " ").trim();
  s = s.replace(/\s*\/\s*[A-Za-z][A-Za-z ]*?(?=\s*[-/,(]|$)/g, "");
  s = s.replace(/\s*\(loose\)/i, "");
  const [head, ...rest] = s.split(/\s*\|\s*|\s+[-–—]\s*|(?<=\w)-\s+/);
  let name = head.split(",")[0].replace(MARKETING, "").trim();
  const tail = rest.join(" - ").split(",")[0].replace(MARKETING, "").trim();
  if (!name) name = tail;
  else if (tail && tail.length <= 24 && name.length + tail.length <= 44) name += ` - ${tail}`;
  if (name.length > 44) name = name.slice(0, 44).replace(/\s+\S*$/, "");
  return name.replace(/[\s,&-]+$/, "").trim();
}

const GIFT_OR_KIT = /\b(gift (set|box|pack|kit)|try me|combo|trial kit|essentials? kit|period kit|value pack of)\b|\bkit\b/i;
export const isGiftOrKit = (name: string) => GIFT_OR_KIT.test(name.replace(/\bkit ?kat\b/gi, ""));

export const rawKey = (r: RawRow) => `bb:${r.ProductName}|${r.Brand}|${r.Quantity}`;
const productKey = (brand: string, name: string, size: number, unit: string) => `${brand}|${name}|${size}${unit}`.toLowerCase();
const list = (cell: string) => cell.split("|").map((s) => s.trim()).filter(Boolean);
const join = (xs: Iterable<string>) => [...new Set(xs)].join("|");

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------- Food tags ----------

const NON_VEG = /chicken|mutton|\bfish|prawn|shrimp|\beggs?\b|\bmeat\b|\blamb\b|sausage|salami|anchov|oyster|gelatin|tuna|bacon|pork|ham\b/i;
const CONTAINS_WORDS: [RegExp, Contains][] = [
  [/milk|cream|butter(?!milk)|ghee|cheese|paneer|curd|dahi|yogh?urt|whey|khoa|malai|\blassi|chocolate|choco|alfredo|pesto/i, "dairy"],
  [/\beggs?\b|mayo|egg ?noodles/i, "egg"],
  // Word edges matter: "Tej Patta" has no atta, "Pasta Sauce" no pasta.
  [/wheat|\batta\b|maida|semolina|sooji|\brava\b|\boats?\b|barley|\brye\b|biscuit|cookie|bread|pasta(?! ?sauce)|noodle|cake|wafer|soya sauce|soy sauce|\bhing\b|asafoetida/i, "gluten"],
  [/almond|badam|cashew|kaju|walnut|akhrot|pista|hazelnut|macadamia|pecan|brazil nut|pine nut|pesto|\bnuts?\b/i, "nuts"],
  [/peanut|groundnut|moongphali/i, "peanut"],
  [/\bsoy|soya|tofu|edamame/i, "soy"],
];
const NOT_JAIN = /onion|garlic|potato|ginger|carrot|beetroot|radish|aloo|mushroom|honey/i;
const ANIMAL = /milk|cream|butter(?!milk)|ghee|curd|dahi|cheese|paneer|yogh?urt|whey|honey|egg|mayo|chocolate|khoa/i;

type KindProfile = { category: Category; diet: Set<string>; contains: Set<Contains>; terms: string[] };

/** What a kind reliably is, from its products: a diet tag held by 90% of them, an allergen held by 30%. */
function profileOf(rows: Row[]): KindProfile {
  const n = rows.length;
  const share = (pred: (r: Row) => boolean) => rows.filter(pred).length / n;
  const diet = new Set(["veg", "vegan", "jain"].filter((d) => share((r) => list(r.diet).includes(d)) >= 0.9));
  const contains = new Set(CONTAINS.filter((c) => share((r) => list(r.contains).includes(c)) >= 0.3));
  const counts = new Map<string, number>();
  for (const r of rows) for (const t of list(r.search_terms)) counts.set(t, (counts.get(t) ?? 0) + 1);
  const terms = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => t);
  return { category: rows[0].category as Category, diet, contains, terms };
}

/** Diet, allergens and labels for a food product, erring safe (see the file comment). */
export function foodTags(name: string, kind: { diet: Iterable<string>; contains: Iterable<Contains> }): { diet: string[]; contains: Contains[]; labels: string[] } {
  const contains = new Set<Contains>(kind.contains);
  for (const [re, c] of CONTAINS_WORDS) if (re.test(name)) contains.add(c);
  let diet = new Set(kind.diet);
  if (NON_VEG.test(name) || contains.has("egg")) diet = new Set();
  if (ANIMAL.test(name) || contains.has("dairy")) diet.delete("vegan");
  if (NOT_JAIN.test(name)) diet.delete("jain");
  if (!diet.has("veg")) diet.clear();
  const labels: string[] = [];
  if (/organic/i.test(name)) labels.push("organic");
  if (/sugar ?free|no added sugar|unsweetened/i.test(name)) labels.push("sugar_free");
  return { diet: [...diet], contains: [...contains], labels };
}

// ---------- Import ----------

export type ImportReport = {
  refined: Record<string, number>;
  imported: Record<string, number>;
  /** Hand-curated products added, per kind. */
  curated: Record<string, number>;
  dropped: Record<string, number>;
  /** Kinds undone because they'd be too thin, and why. */
  undone: Record<string, string>;
  products_before: number;
  products_after: number;
  kinds_before: number;
  kinds_after: number;
};

export function importBigBasket(input: { raw: RawRow[]; curated?: CuratedRow[]; rows: Row[]; retired: string[]; ledger: Ledger }): { rows: Row[]; ledger: Ledger; report: ImportReport } {
  const rows = input.rows.map((r) => ({ ...r }));
  const ledger: Ledger = { ...input.ledger };
  const report: ImportReport = {
    refined: {},
    imported: {},
    curated: {},
    dropped: {},
    undone: {},
    products_before: rows.length,
    products_after: 0,
    kinds_before: new Set(rows.map((r) => r.kind)).size,
    kinds_after: 0,
  };
  const drop = (why: string) => (report.dropped[why] = (report.dropped[why] ?? 0) + 1);
  const inc = (o: Record<string, number>, k: string) => (o[k] = (o[k] ?? 0) + 1);

  // Kinds as they were, for the profile of each existing kind.
  const byKind = new Map<string, Row[]>();
  for (const r of rows) byKind.set(r.kind, [...(byKind.get(r.kind) ?? []), r]);
  const profiles = new Map<string, KindProfile>([...byKind].map(([k, rs]) => [k, profileOf(rs)]));
  const kindInfo = (kind: string): KindProfile | null => {
    const nk = NEW_KINDS[kind];
    if (nk) return { category: nk.category, diet: new Set(nk.diet ?? []), contains: new Set(nk.contains ?? []), terms: nk.terms };
    return profiles.get(kind) ?? null;
  };

  // 1. Refine broad kinds. A refined product keeps its own tags, plus its new kind's allergens and words.
  const original = new Map<string, Row>(); // id -> the row before it was refined, to undo a thin kind
  for (const r of rows) {
    const rules = REFINE[r.kind];
    const to = rules?.find(([re]) => re.test(r.name))?.[1];
    if (!to || to === r.kind) continue;
    const info = NEW_KINDS[to];
    if (!info) throw new Error(`REFINE moves ${r.kind} into ${to}, which isn't in NEW_KINDS`);
    if (info.category !== r.category) continue;
    original.set(r.id, { ...r });
    r.kind = to;
    if (isFood({ category: r.category })) {
      const contains = new Set([...list(r.contains), ...(info.contains ?? [])]);
      const diet = new Set(list(r.diet));
      if (contains.has("dairy") || contains.has("egg")) diet.delete("vegan");
      if (contains.has("egg")) diet.clear();
      if (!diet.has("veg")) diet.clear();
      r.contains = join(contains);
      r.diet = join(diet);
    }
    r.search_terms = join([...list(r.search_terms), ...info.terms]);
    inc(report.refined, to);
  }

  // 2. Import candidates.
  const seen = new Set(rows.map((r) => productKey(r.brand, r.name, Number(r.pack_size), r.unit)));
  const ruleFor = new Map<string, (typeof BB_RULES)[number]>();
  for (const g of BB_RULES) for (const s of g.subs) ruleFor.set(s, g);
  const imported = new Set(Object.keys(ledger));
  const candidates = new Map<string, { row: Row; key: string }[]>();
  for (const r of input.raw) {
    const g = ruleFor.get(r.SubCategory);
    if (!g) continue;
    const key = rawKey(r);
    if (imported.has(key)) {
      drop("already imported");
      continue;
    }
    const kind = g.rules.find(([re]) => re.test(r.ProductName))?.[1] ?? g.fallback;
    if (!kind || kind === "__skip") {
      drop("no kind for it");
      continue;
    }
    const info = kindInfo(kind);
    if (!info) {
      drop("unknown kind");
      continue;
    }
    const food = isFood({ category: info.category });
    const size = parseSize(r.Quantity);
    if (!size) {
      drop("multipack or combo");
      continue;
    }
    if (size.pack_size > MAX_PACK[food ? "food" : "nonFood"][size.unit]) {
      drop("bulk pack");
      continue;
    }
    // Jhola doesn't sell alcohol, and the eval checks it says so; a "Wine Face Mask" would make search say otherwise.
    if (/\b(wine|beer|whisky|vodka|rum)\b/i.test(r.ProductName)) {
      drop("names a drink Jhola doesn't sell");
      continue;
    }
    if (isGiftOrKit(r.ProductName)) {
      drop("gift set or kit");
      continue;
    }
    const sale = parseFloat(r.DiscountPrice || r.Price);
    const price = Math.round(sale * (PRICE_FACTOR[info.category] ?? PRICE_FACTOR.default));
    if (!(price > 0) || price > MAX_PRICE) {
      drop(price > 0 ? "price over ₹3000" : "no price");
      continue;
    }
    const name = cleanName(r.ProductName);
    const brand = r.Brand.trim() || "Unbranded";
    if (name.split(/\s+/).length < 2) {
      drop("name too bare");
      continue;
    }
    const pk = productKey(brand, name, size.pack_size, size.unit);
    if (seen.has(pk)) {
      drop("already in the catalogue");
      continue;
    }
    seen.add(pk);
    const tags = food ? foodTags(r.ProductName, info) : { diet: [], contains: [], labels: [] };
    if (food && NON_VEG.test(r.ProductName) && info.category !== "eggs_meat") {
      drop("non-veg outside meat");
      continue;
    }
    const row: Row = {
      id: "",
      name,
      brand,
      category: info.category,
      kind,
      pack_size: String(size.pack_size),
      unit: size.unit,
      price: String(price),
      in_stock: hash(key) % OUT_OF_STOCK_ONE_IN === 0 ? "false" : "true",
      diet: tags.diet.join("|"),
      contains: tags.contains.join("|"),
      labels: tags.labels.join("|"),
      search_terms: info.terms.join("|"),
      description: "",
    };
    candidates.set(kind, [...(candidates.get(kind) ?? []), { row, key }]);
  }

  const kindCount = new Map<string, number>();
  const kindCountAdd = (k: string) => kindCount.set(k, (kindCount.get(k) ?? 0) + 1);
  for (const r of rows) kindCountAdd(r.kind);

  // Hand-curated products are always added (no cap): they exist to fill kinds the dataset lacks.
  const curatedAdded: { row: Row; key: string }[] = [];
  for (const c of input.curated ?? []) {
    const key = curatedKey(c);
    if (imported.has(key)) continue;
    const info = kindInfo(c.kind);
    if (!info) throw new Error(`curated.csv: unknown kind "${c.kind}" (${c.brand} ${c.name}); add it to NEW_KINDS`);
    const pk = productKey(c.brand, c.name, Number(c.pack_size), c.unit);
    if (seen.has(pk)) {
      drop("curated, already in the catalogue");
      continue;
    }
    seen.add(pk);
    const tags = isFood({ category: info.category }) ? foodTags(c.name, info) : { diet: [], contains: [], labels: [] };
    curatedAdded.push({
      key,
      row: {
        id: "",
        name: c.name,
        brand: c.brand,
        category: info.category,
        kind: c.kind,
        pack_size: c.pack_size,
        unit: c.unit,
        price: c.price,
        in_stock: hash(key) % OUT_OF_STOCK_ONE_IN === 0 ? "false" : "true",
        diet: tags.diet.join("|"),
        contains: tags.contains.join("|"),
        labels: tags.labels.join("|"),
        search_terms: info.terms.join("|"),
        description: "",
      },
    });
  }
  for (const c of curatedAdded) kindCountAdd(c.row.kind);

  // A varied set per kind: round-robin across brands, each brand's products from cheapest up.
  const added: { row: Row; key: string }[] = [...curatedAdded];
  for (const [kind, cs] of [...candidates].sort(([a], [b]) => a.localeCompare(b))) {
    const cap = isFood({ category: cs[0].row.category }) ? CAP.food : CAP.nonFood;
    let room = cap - (kindCount.get(kind) ?? 0);
    const brands = new Map<string, { row: Row; key: string }[]>();
    for (const c of cs) brands.set(c.row.brand.toLowerCase(), [...(brands.get(c.row.brand.toLowerCase()) ?? []), c]);
    const queues = [...brands.values()].map((q) => q.sort((a, b) => Number(a.row.price) - Number(b.row.price) || a.key.localeCompare(b.key)));
    queues.sort((a, b) => b.length - a.length || a[0].key.localeCompare(b[0].key));
    while (room > 0 && queues.some((q) => q.length)) {
      for (const q of queues) {
        const c = q.shift();
        if (!c || room <= 0) continue;
        added.push(c);
        room--;
      }
    }
    const left = queues.reduce((n, q) => n + q.length, 0);
    for (let i = 0; i < left; i++) drop("over the kind's cap");
  }

  // 3. Undo kinds too thin for a real choice. Imported rows count here before they have IDs.
  const all = [...rows, ...added.map((a) => a.row)];
  const finalKinds = new Map<string, Row[]>();
  for (const r of all) finalKinds.set(r.kind, [...(finalKinds.get(r.kind) ?? []), r]);
  const thin = new Set<string>();
  for (const [kind, rs] of finalKinds) {
    if (!NEW_KINDS[kind]) continue;
    // Thin kinds may still get there with stock: mark enough in stock first.
    const inStock = rs.filter((r) => r.in_stock === "true").length;
    const brands = new Set(rs.map((r) => r.brand.toLowerCase())).size;
    const singleBrandOk = SINGLE_BRAND_OK.has(rs[0].category);
    if (rs.length < MIN_IN_STOCK) {
      thin.add(kind);
      report.undone[kind] = `${rs.length} product${rs.length === 1 ? "" : "s"}`;
    } else if (!singleBrandOk && brands < 2) {
      thin.add(kind);
      report.undone[kind] = "one brand";
    } else if (inStock < MIN_IN_STOCK) {
      for (const r of rs) if (r.in_stock === "false" && rs.filter((x) => x.in_stock === "true").length < MIN_IN_STOCK) r.in_stock = "true";
    }
  }
  for (const r of rows) {
    if (!thin.has(r.kind)) continue;
    const back = original.get(r.id);
    if (back) {
      report.refined[r.kind]--;
      Object.assign(r, back);
    }
  }
  for (const k of Object.keys(report.refined)) if (!report.refined[k]) delete report.refined[k];
  const kept = added.filter((a) => !thin.has(a.row.kind));

  // A broad kind that refining left small keeps a real choice in stock; one left with too few products is an error
  // in the REFINE rules (fix the rules rather than lose the kind).
  const left = new Map<string, Row[]>();
  for (const r of [...rows, ...kept.map((a) => a.row)]) left.set(r.kind, [...(left.get(r.kind) ?? []), r]);
  for (const [kind, rs] of left) {
    if (rs.length < MIN_IN_STOCK) throw new Error(`kind ${kind} would be left with ${rs.length} product(s) after refining; adjust REFINE in kinds.ts`);
    for (const r of rs) if (r.in_stock === "false" && rs.filter((x) => x.in_stock === "true").length < MIN_IN_STOCK) r.in_stock = "true";
  }
  for (let i = 0; i < added.length - kept.length; i++) drop("its kind would be too thin");

  // 4. IDs, after every ID in use and every retired one; the ledger records where each came from.
  const idNumber = (id: string) => Number(id.slice(1));
  let next = Math.max(0, ...rows.map((r) => idNumber(r.id)).filter(Number.isFinite), ...input.retired.map(idNumber).filter(Number.isFinite)) + 1;
  for (const a of kept) {
    a.row.id = `p${next++}`;
    ledger[a.key] = a.row.id;
    inc(a.key.startsWith("curated:") ? report.curated : report.imported, a.row.kind);
  }

  const out = [...rows, ...kept.map((a) => a.row)];
  report.products_after = out.length;
  report.kinds_after = new Set(out.map((r) => r.kind)).size;
  return { rows: out, ledger, report };
}
