/**
 * Grows data/grocery.csv from the CC0 BigBasket dataset in data/raw and the hand-curated data/catalog/curated.csv
 * (see scripts/catalog/bigbasket.ts for how),
 * then records what came from where:
 *   data/catalog/import-ledger.json   source row -> product ID, for every imported product
 *   data/catalog/import-report.json   what was refined, imported and left out, and why
 * Re-running it imports nothing twice. Then run npm run catalog:build (it checks every row).
 *
 * Run: npm run catalog:import
 */
import fs from "node:fs";
import path from "node:path";
import { importBigBasket, type CuratedRow, type Ledger, type RawRow } from "./catalog/bigbasket";
import { parseCsv, toCsv, type Row } from "./catalog/grocery";

const ROOT = path.resolve(__dirname, "..");
const file = (p: string) => path.join(ROOT, p);
const read = <T>(p: string, fallback: T): T => (fs.existsSync(file(p)) ? JSON.parse(fs.readFileSync(file(p), "utf8")) : fallback);

const raw = parseCsv(fs.readFileSync(file("data/raw/bigbasket-products.csv"), "utf8")) as unknown as RawRow[];
const rows = parseCsv(fs.readFileSync(file("data/grocery.csv"), "utf8")) as Row[];
const curated = fs.existsSync(file("data/catalog/curated.csv")) ? (parseCsv(fs.readFileSync(file("data/catalog/curated.csv"), "utf8")) as unknown as CuratedRow[]) : [];
const retired = read<string[]>("data/catalog/retired-ids.json", []);
const ledger = read<Ledger>("data/catalog/import-ledger.json", {});

const out = importBigBasket({ raw, curated, rows, retired, ledger });
fs.writeFileSync(file("data/grocery.csv"), toCsv(out.rows));
fs.writeFileSync(file("data/catalog/import-ledger.json"), JSON.stringify(out.ledger, null, 1) + "\n");
fs.writeFileSync(file("data/catalog/import-report.json"), JSON.stringify(out.report, null, 2) + "\n");

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const r = out.report;
console.log(`Products ${r.products_before} -> ${r.products_after}, kinds ${r.kinds_before} -> ${r.kinds_after}`);
console.log(`Refined ${sum(r.refined)} products into ${Object.keys(r.refined).length} precise kinds; imported ${sum(r.imported)} into ${Object.keys(r.imported).length} kinds; hand-curated ${sum(r.curated)} into ${Object.keys(r.curated).length} kinds`);
console.log("Left out:", Object.entries(r.dropped).map(([k, n]) => `${k} ${n}`).join(", "));
if (Object.keys(r.undone).length) console.log("Kinds undone as too thin:", Object.entries(r.undone).map(([k, v]) => `${k} (${v})`).join(", "));
