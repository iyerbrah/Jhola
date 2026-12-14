/**
 * Checks the WCAG AA contrast of every text/background pair the UI uses.
 * Normal text needs 4.5:1; large text (24px+, or 19px+ bold) needs 3:1.
 *
 * Run: npx tsx scripts/check-contrast.ts
 */
import fs from "node:fs";
import path from "node:path";

const css = fs.readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");
// Light tokens: the first definition (the @theme block). Dark tokens: the :root[data-theme="dark"] block.
const darkBlock = css.match(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/)?.[1];
if (!darkBlock) throw new Error('No :root[data-theme="dark"] block in globals.css');
const pick = (src: string, name: string, where: string): string => {
  const m = src.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i"));
  if (!m) throw new Error(`No --color-${name} in ${where}`);
  return m[1];
};
const color = (name: string): string => pick(css, name, "globals.css");
const dark = (name: string): string => pick(darkBlock, name, "the dark block of globals.css");

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
// [text, background, where it's used, large text?]
const PAIRS: [string, string, string, boolean?][] = [
  [color("ink"), color("wall"), "body text on the page"],
  [color("ink"), color("paper"), "text on the cart, sheets and tables"],
  [color("ink-soft"), color("wall"), "secondary text on the page"],
  [color("ink-soft"), color("paper"), "secondary text in the cart"],
  [color("on-sign"), color("sign"), "nav, sheet titles, green buttons, your messages"],
  [color("on-sign"), color("sign-deep"), "green buttons on hover"],
  [color("on-sign-soft"), color("sign"), "sign subcopy, nav links"],
  [color("turmeric"), color("sign"), "painted lettering on the sign", true],
  [color("on-turmeric"), color("turmeric"), "price tags, checkout button"],
  [color("on-turmeric"), color("turmeric-deep"), "checkout button on hover"],
  [color("sign-ink"), color("paper"), "green text (links, ticks)"],
  [color("sign-ink"), color("sign-soft"), "green text on soft green"],
  [color("ink"), color("sign-soft"), "agent bubbles, selected chips"],
  [color("sign"), color("paper"), "green text and secondary buttons"],
  [color("sign"), color("sign-soft"), "why tags, checks, diet chip"],
  [color("sign"), color("wall"), "suggestion ticks' notes"],
  [color("turmeric-text"), color("turmeric-soft"), "I understood, stand-ins, the list being written"],
  [color("turmeric-text"), color("paper"), "warnings on a line"],
  [color("rani"), color("paper"), "focus ring, model steps in the trace"],
  [color("rani"), color("rani-soft"), "Your pick tag"],
  [color("ink"), color("rani-soft"), "a just-changed cart line"],
  [color("ink-soft"), color("rani-soft"), "a just-changed cart line, second row"],
  [color("chilli"), color("paper"), "errors and removals"],
  [color("chilli"), color("chilli-soft"), "flagged listing, error box"],
  [color("ink"), color("chilli-soft"), "error box text"],
  // Graphics (3:1, WCAG 1.4.11): the star's ink outline against white and against its turmeric fill.
  [color("ink"), color("paper"), "star rating outline", true],
  [color("ink"), color("turmeric"), "star rating outline on a filled star", true],
  [color("turmeric-text"), color("wall"), "stars on History"],
  [color("turmeric-text"), color("paper"), "stars in a run's feedback"],
];

// The same pairs at night. Green text uses sign-ink there (globals.css maps text-sign to it).
const DARK: [string, string, string, boolean?][] = [
  [dark("ink"), dark("wall"), "dark: body text on the page"],
  [dark("ink"), dark("paper"), "dark: text on the cart, sheets and tables"],
  [dark("ink-soft"), dark("wall"), "dark: secondary text on the page"],
  [dark("ink-soft"), dark("paper"), "dark: secondary text in the cart"],
  [dark("on-sign"), dark("sign"), "dark: nav, sheet titles, green buttons, your messages"],
  [dark("on-sign"), dark("sign-deep"), "dark: green buttons on hover"],
  [dark("on-sign-soft"), dark("sign"), "dark: sign subcopy, nav links"],
  [dark("turmeric"), dark("sign"), "dark: painted lettering on the sign", true],
  [dark("on-turmeric"), dark("turmeric"), "dark: price tags, main CTA"],
  [dark("on-turmeric"), dark("turmeric-deep"), "dark: main CTA on hover"],
  [dark("sign-ink"), dark("paper"), "dark: green text and secondary buttons"],
  [dark("sign-ink"), dark("sign-soft"), "dark: why tags, checks, diet chip"],
  [dark("sign-ink"), dark("wall"), "dark: green text on the page"],
  [dark("ink"), dark("sign-soft"), "dark: agent bubbles, selected chips"],
  [dark("turmeric-text"), dark("turmeric-soft"), "dark: notes, the demo ribbon"],
  [dark("turmeric-text"), dark("paper"), "dark: warnings on a line"],
  [dark("turmeric-text"), dark("wall"), "dark: stars on History"],
  [dark("rani"), dark("paper"), "dark: focus ring, model steps"],
  [dark("rani"), dark("rani-soft"), "dark: Your pick tag"],
  [dark("ink"), dark("rani-soft"), "dark: group-member pill, a just-changed line"],
  [dark("ink-soft"), dark("rani-soft"), "dark: a just-changed cart line, second row"],
  [dark("chilli"), dark("paper"), "dark: errors and removals"],
  [dark("chilli"), dark("chilli-soft"), "dark: flagged listing, error box"],
  [dark("ink"), dark("chilli-soft"), "dark: error box text"],
  [dark("rani"), dark("wall"), "dark: focus ring on the page", true],
];
PAIRS.push(...DARK);

let failed = 0;
for (const [fg, bg, where, large] of PAIRS) {
  const r = ratio(fg, bg);
  const need = large ? 3 : 4.5;
  const ok = r >= need;
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${r.toFixed(2)}:1 (needs ${need}) ${fg} on ${bg}  ${where}`);
}
if (failed) {
  console.error(`${failed} pair(s) fail WCAG AA`);
  process.exit(1);
}
console.log("All pairs pass WCAG AA");
