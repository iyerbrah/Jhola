const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** The one rupee format: ₹1,542 (en-IN grouping, no decimals, no space). Negative amounts read −₹40. */
export function formatInr(n: number): string {
  const r = Math.round(n);
  return `${r < 0 ? "−" : ""}₹${inr.format(Math.abs(r))}`;
}

/** ₹1,234: the same as formatInr, kept for the pages that already call it. */
export function rupees(n: number): string {
  return formatInr(n);
}

// ---------- Product names ----------

type Named = { name: string; brand: string; pack_label?: string };

const PREPOSITION = /^(with|for|in|and|&|of|from|by|no|without)\b/i;
const PACK_IN_NAME = /[\s,-]*\(?\d+(\.\d+)?\s?(g|gm|kg|ml|l|ltr|pcs|pc|n)\)?$/i;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const lower1 = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/** Sentence case that keeps acronyms (BBQ) and numbers: "Whole Wheat atta" -> "Whole wheat atta". */
function sentence(s: string): string {
  const words = s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (/^[A-Z0-9&%.'-]{2,}$/.test(w) && /[A-Z]/.test(w) ? w : w.toLowerCase()));
  const out = words.join(" ");
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/**
 * The product's own name, cleaned for a shopper: catalogue suffixes turned round ("Chips - Pita" -> "Pita
 * chips", "Onion - Organically Grown" -> "Organic onion"), the brand taken out when the name repeats it, and
 * a pack size typed into the name dropped (the pack is shown on its own).
 */
export function cleanName(p: Named): string {
  let name = p.name.trim().replace(PACK_IN_NAME, "").trim();
  const brand = p.brand.trim();
  // The brand repeated in the name: "Figaro Extra Virgin Olive Oil" by Figaro.
  if (brand && name.toLowerCase() !== brand.toLowerCase()) {
    const re = new RegExp(`(^|\\s)${escape(brand)}(\\s|$)`, "i");
    const without = name.replace(re, " ").replace(/\s+/g, " ").replace(/^[\s-]+|[\s-]+$/g, "").trim();
    if (without.length >= 3) name = without;
  }
  const dash = name.indexOf(" - ");
  if (dash < 0) return (name.match(/-/g) ?? []).length >= 2 && !name.includes(" ") ? sentence(name.replace(/-/g, " ")) : name;
  let head = name.slice(0, dash).trim();
  let tail = name.slice(dash + 3).trim();
  if (!head.includes(" ")) head = head.replace(/-/g, " ");
  if (/^organically grown$/i.test(tail)) return sentence(`Organic ${head}`);
  if (/^organic$/i.test(head)) return sentence(`Organic ${tail}`);
  tail = tail.replace(/\s*-\s*/g, ", ");
  const words = tail.split(/\s+/).length;
  // A short qualifier reads first ("Pita chips"); a longer one, a preposition or a number goes after a comma.
  if (words <= 2 && !PREPOSITION.test(tail) && !/\d/.test(tail)) return sentence(`${tail} ${head}`);
  return PREPOSITION.test(tail) ? `${sentence(head)} ${tail.toLowerCase()}` : `${sentence(head)}, ${lower1(sentence(tail))}`;
}

/** How a product reads on a cart line: "Pita chips, Appitas 60 g". */
export function displayName(p: Named): string {
  const name = cleanName(p);
  const brand = p.brand.trim();
  const sameAsBrand = name.toLowerCase() === brand.toLowerCase();
  const rest = [sameAsBrand ? "" : brand, p.pack_label ?? ""].filter(Boolean).join(" ");
  return rest ? `${name}${sameAsBrand ? " " : ", "}${rest}` : name;
}

/** Dollars at a precision that suits the size: $0, $0.0042, $0.021, $1.25. "–" when unknown. */
export function usd(n: number | null | undefined): string {
  if (n == null) return "–";
  if (n === 0) return "$0";
  if (n < 0.01) return `$${n.toFixed(4)}`;
  if (n < 1) return `$${n.toFixed(3)}`;
  return `$${n.toFixed(2)}`;
}

/** 42% ("–" when unknown). */
export function pct(x: number | null | undefined): string {
  return x == null ? "–" : `${Math.round(x * 100)}%`;
}

/** 1.4 s ("–" when unknown). */
export function secs(ms: number | null | undefined): string {
  return ms == null ? "–" : `${(ms / 1000).toFixed(1)} s`;
}

/** ★★★★☆ for 4 of 5. */
export function starText(n: number): string {
  return "★".repeat(n) + "☆".repeat(Math.max(0, 5 - n));
}

/** ₹0.82: a small cost in rupees, to the paisa. */
export function rupeesExact(n: number | null | undefined): string {
  return n == null ? "–" : `₹${n.toFixed(2)}`;
}

/** 12,400 tokens ("–" when unknown). */
export function count(n: number | null | undefined): string {
  return n == null ? "–" : inr.format(n);
}

// Dates and times are shown in India time, everywhere.
const IST = "Asia/Kolkata";
const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: IST });
const dayTimeFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: IST });
const clockFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: IST });

/** 13 Nov. Takes an ISO time, or a "YYYY-MM-DD" day (read as that day in India). */
export function day(at: string): string {
  return dayFmt.format(new Date(/^\d{4}-\d{2}-\d{2}$/.test(at) ? `${at}T12:00:00+05:30` : at));
}

/** 13 Nov, 6:42 pm */
export function dayTime(at: string): string {
  return dayTimeFmt.format(new Date(at));
}

/** 6:42:10 pm */
export function clock(at: string): string {
  return clockFmt.format(new Date(at));
}

/** A line's reason as a phrase: "drinks" reads "for drinks"; "for the chips" and "keeps it cold" stay as they are. */
export function reasonPhrase(why: string): string {
  const w = why.trim();
  return /^(for|to|with|keeps?|goes|in|on|so|because)\b/i.test(w) ? w : `for ${w}`;
}
