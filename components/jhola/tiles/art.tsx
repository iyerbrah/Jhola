import type { ReactNode } from "react";

/**
 * Flat product illustrations, drawn in a 40x40 box. Each returns SVG children (no <svg>):
 * Tile in ./index.tsx wraps them. Colours are theme tokens so they follow light and dark mode.
 */
const S = "var(--color-sign)";
const SS = "var(--color-sign-soft)";
const T = "var(--color-turmeric)";
const TS = "var(--color-turmeric-soft)";
const R = "var(--color-rani)";
const RS = "var(--color-rani-soft)";
const C = "var(--color-chilli)";
const K = "var(--color-ink-soft)";
const P = "var(--color-paper)";
const L = "var(--color-line)";

/** Round-capped stroke props, for lines drawn as strokes. */
const line = (stroke: string, strokeWidth = 2) =>
  ({ stroke, strokeWidth, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" }) as const;

/** A bowl seen from the side, rim at y=20. */
const Bowl = ({ fill }: { fill: string }) => <path d="M5 21h30a15 13 0 0 1-30 0z" fill={fill} />;

export const ART = {
  bottle: () => (
    <>
      <rect x="17" y="3" width="6" height="5" rx="1" fill={K} />
      <path d="M16 8h8l3 7v18a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V15z" fill={C} />
      <rect x="13" y="19" width="14" height="7" fill={TS} />
      <path d="M16 22.5h8" {...line(C)} />
    </>
  ),
  water: () => (
    <>
      <rect x="16" y="3" width="8" height="4" rx="1" fill={S} />
      <path d="M16 7h8l3 5v21a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V12z" fill={SS} stroke={S} strokeWidth="1.5" />
      <path d="M14 18h12M14 26h12" {...line(S, 1.5)} />
      <path d="M20 20.5c1.5 2 2 3 2 3.6a2 2 0 0 1-4 0c0-.6.5-1.6 2-3.6z" fill={S} />
    </>
  ),
  chips: () => (
    <>
      <path d="M9 5h22l-2 5 2 20-2 5H11l-2-5 2-20z" fill={T} />
      <path d="M9 5h22l-1.2 3H10.2zM9 35h22l-1.2-3H10.2z" fill={R} />
      <ellipse cx="20" cy="20" rx="7" ry="6" fill={TS} />
      <path d="M15 21c2-4 7-5 10-2-1 3-6 5-10 2z" fill={T} />
    </>
  ),
  popcorn: () => (
    <>
      <circle cx="14" cy="13" r="4" fill={TS} stroke={T} strokeWidth="1.5" />
      <circle cx="26" cy="13" r="4" fill={TS} stroke={T} strokeWidth="1.5" />
      <circle cx="20" cy="9" r="4.5" fill={TS} stroke={T} strokeWidth="1.5" />
      <path d="M9 16h22l-3 20H12z" fill={RS} />
      <path d="M13.5 16h4l-1 20h-3.5zM22.5 16h4l-1.5 20h-3.5z" fill={R} />
    </>
  ),
  ice: () => (
    <>
      <rect x="6" y="15" width="16" height="16" rx="3" transform="rotate(-12 14 23)" fill={SS} stroke={S} strokeWidth="2" />
      <rect x="19" y="9" width="15" height="15" rx="3" transform="rotate(10 26.5 16.5)" fill={SS} stroke={S} strokeWidth="2" />
      <path d="M10 21l2-3M23 13l3-2" {...line(P, 2)} />
    </>
  ),
  cups: () => (
    <>
      <path d="M19 12h14l-2.5 22h-9z" fill={T} />
      <rect x="18" y="10" width="16" height="3" rx="1.5" fill={K} />
      <path d="M6 14h14l-2.5 22h-9z" fill={RS} />
      <rect x="5" y="12" width="16" height="3" rx="1.5" fill={R} />
      <path d="M8.5 22h9" {...line(R)} />
    </>
  ),
  plates: () => (
    <>
      <ellipse cx="20" cy="27" rx="16" ry="7" fill={K} />
      <ellipse cx="20" cy="23" rx="16" ry="7" fill={T} />
      <ellipse cx="20" cy="23" rx="10" ry="4" fill={TS} />
      <path d="M9 9l2 4M20 5v5M31 9l-2 4" {...line(R, 2.5)} />
    </>
  ),
  tissues: () => (
    <>
      <path d="M14 18c-1-6 2-10 6-12 1 4 6 5 6 12z" fill={P} stroke={K} strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="6" y="17" width="28" height="18" rx="3" fill={S} />
      <rect x="12" y="17" width="16" height="4" rx="2" fill={SS} />
      <path d="M11 29h18" {...line(SS)} />
    </>
  ),
  jar: () => (
    <>
      <rect x="11" y="5" width="18" height="6" rx="1.5" fill={K} />
      <path d="M12 11h16a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3z" fill={C} />
      <rect x="9" y="18" width="22" height="10" fill={TS} />
      <circle cx="20" cy="23" r="3" fill={C} />
    </>
  ),
  sauce: () => (
    <>
      <path d="M19 2h2v4h-2z" fill={K} />
      <path d="M16 6h8v5h-8z" fill={K} />
      <path d="M15 11h10l3 5v17a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V16z" fill={C} />
      <rect x="12" y="20" width="16" height="9" fill={TS} />
      <path d="M17 26c1-3 5-3 6 0" {...line(S)} />
    </>
  ),
  chocolate: () => (
    <>
      <rect x="9" y="4" width="22" height="32" rx="2" fill={K} />
      <path d="M9 13h22M9 21h22M20 4v17" {...line(P, 1.5)} />
      <path d="M9 22l4-2 4 3 4-3 5 3 5-2v13a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2z" fill={R} />
      <rect x="13" y="28" width="14" height="4" rx="1" fill={RS} />
    </>
  ),
  biscuits: () => (
    <>
      <circle cx="25" cy="15" r="11" fill={TS} stroke={T} strokeWidth="2" />
      <circle cx="16" cy="24" r="12" fill={T} />
      <circle cx="12" cy="20" r="1.6" fill={K} />
      <circle cx="19" cy="18" r="1.6" fill={K} />
      <circle cx="21" cy="27" r="1.6" fill={K} />
      <circle cx="13" cy="29" r="1.6" fill={K} />
    </>
  ),
  milk: () => (
    <>
      <path d="M11 15l4-8h10l4 8v19a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2z" fill={SS} stroke={S} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M11 15l4-8h10l4 8z" fill={S} />
      <rect x="17" y="3" width="6" height="4" rx="1" fill={T} />
      <path d="M15 24c3-3 7 3 10 0" {...line(S)} />
    </>
  ),
  bread: () => (
    <>
      <path d="M9 19a7 7 0 0 1 3-13h16a7 7 0 0 1 3 13v13a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3z" fill={T} />
      <path d="M12.5 18a4.5 4.5 0 0 1 1-9h13a4.5 4.5 0 0 1 1 9v13.5h-15z" fill={TS} />
    </>
  ),
  eggs: () => (
    <>
      <ellipse cx="25" cy="18" rx="8" ry="11" fill={TS} stroke={T} strokeWidth="2" />
      <ellipse cx="15" cy="24" rx="9" ry="11.5" fill={P} stroke={K} strokeWidth="2" />
      <ellipse cx="12" cy="20" rx="2" ry="3" fill={L} />
    </>
  ),
  veg: () => (
    <>
      <path d="M20 36C9 30 6 17 11 6c7 5 10 17 9 30z" fill={SS} stroke={S} strokeWidth="1.5" />
      <path d="M20 36c11-6 14-19 9-30-7 5-10 17-9 30z" fill={SS} stroke={S} strokeWidth="1.5" />
      <path d="M20 36c-6-9-6-21 0-32 6 11 6 23 0 32z" fill={S} />
      <path d="M20 34V12" {...line(SS, 1.5)} />
    </>
  ),
  fruit: () => (
    <>
      <path d="M20 13c-5-4-14-2-14 8 0 9 7 16 14 13 7 3 14-4 14-13 0-10-9-12-14-8z" fill={C} />
      <path d="M20 13c0-3 1-6 3-8" {...line(K, 2.5)} />
      <path d="M23 10c2-4 6-5 9-4-2 4-6 5-9 4z" fill={S} />
      <ellipse cx="13" cy="20" rx="2" ry="3.5" fill={RS} />
    </>
  ),
  rice: () => (
    <>
      <path d="M8 21a12 10 0 0 1 24 0z" fill={P} stroke={L} strokeWidth="1.5" />
      <path d="M14 15l1.5-1M20 12v1.8M25 15l-1.5-1M17 18.5l1.5-.5M23 18.5l-1.5-.5" {...line(K, 1.5)} />
      <Bowl fill={R} />
      <path d="M10 26h20" {...line(RS)} />
    </>
  ),
  atta: () => (
    <>
      <path d="M12 11h16l3 22a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3z" fill={TS} stroke={T} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M13 11l1-6h12l1 6z" fill={T} />
      <rect x="11" y="10" width="18" height="2.5" rx="1" fill={S} />
      <path d="M20 32V18" {...line(S)} />
      <path d="M20 20c-3-1-4-3-4-5 3 0 4 2 4 5zm0 0c3-1 4-3 4-5-3 0-4 2-4 5zm0 6c-3-1-4-3-4-5 3 0 4 2 4 5zm0 0c3-1 4-3 4-5-3 0-4 2-4 5z" fill={T} />
    </>
  ),
  dal: () => (
    <>
      <ellipse cx="20" cy="21" rx="14" ry="4" fill={T} />
      <circle cx="14" cy="20.5" r="1.4" fill={TS} />
      <circle cx="20" cy="19.5" r="1.4" fill={TS} />
      <circle cx="26" cy="21" r="1.4" fill={TS} />
      <circle cx="18" cy="22.5" r="1.4" fill={TS} />
      <Bowl fill={K} />
      <path d="M17 9c-2-2 2-3 0-5M23 9c-2-2 2-3 0-5" {...line(K, 1.5)} />
    </>
  ),
  oil: () => (
    <>
      <rect x="16" y="3" width="8" height="5" rx="1" fill={S} />
      <path d="M16 8h8v4l4 4v17a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V16l4-4z" fill={T} />
      <rect x="12" y="20" width="16" height="10" fill={SS} />
      <path d="M20 21.5c2 2.5 3 4 3 5a3 3 0 0 1-6 0c0-1 1-2.5 3-5z" fill={S} />
    </>
  ),
  spice: () => (
    <>
      <path d="M8 14c4-3 9-2 10 3 1 6 4 12 16 17-11 3-21-2-25-10-2-4-2-8-1-10z" fill={C} />
      <path d="M11 18c1 4 4 8 9 11" {...line(RS, 1.5)} />
      <path d="M6 13c2-3 7-3 9 0l-2 3H8z" fill={S} />
      <path d="M10.5 12c-1-3 0-6 3-8" {...line(S, 2.5)} />
    </>
  ),
  paneer: () => (
    <>
      <path d="M20 7l13 6.5-13 6.5-13-6.5z" fill={P} />
      <path d="M7 13.5l13 6.5v14L7 27.5z" fill={TS} />
      <path d="M33 13.5L20 20v14l13-6.5z" fill={L} />
      <path d="M20 7l13 6.5v14L20 34 7 27.5v-14zM7 13.5L20 20l13-6.5M20 20v14" {...line(K, 1.5)} />
    </>
  ),
  cheese: () => (
    <>
      <path d="M4 20L30 8l6 12z" fill={TS} />
      <path d="M4 20h32v12H4z" fill={T} />
      <circle cx="12" cy="26" r="2.5" fill={TS} />
      <circle cx="24" cy="27" r="3" fill={TS} />
      <circle cx="30" cy="23" r="1.5" fill={TS} />
      <circle cx="22" cy="15" r="1.8" fill={T} />
    </>
  ),
  chicken: () => (
    <>
      <path d="M23 23l8 8" {...line(K, 6)} />
      <path d="M23 23l8 8" {...line(P, 3.5)} />
      <circle cx="33.5" cy="30" r="3" fill={P} stroke={K} strokeWidth="1.5" />
      <circle cx="30" cy="33.5" r="3" fill={P} stroke={K} strokeWidth="1.5" />
      <ellipse cx="16" cy="16" rx="12" ry="9.5" transform="rotate(45 16 16)" fill={T} />
      <ellipse cx="12" cy="13" rx="3" ry="2" transform="rotate(45 12 13)" fill={TS} />
    </>
  ),
  fish: () => (
    <>
      <path d="M4 20C10 11 22 10 28 16l7-5v18l-7-5c-6 6-18 5-24-4z" fill={K} />
      <path d="M14 13l4-5 4 6z" fill={T} />
      <path d="M17 15c2 3 2 7 0 10" {...line(P, 1.5)} />
      <circle cx="10" cy="18.5" r="2" fill={P} />
      <path d="M8 24c2 1 4 1 6 0" {...line(P, 1.5)} />
    </>
  ),
  noodles: () => (
    <>
      <path d="M22 20l11-16M26 20l10-13" {...line(K, 2)} />
      <path d="M12 21c0-3 3-3 3-6s-3-3-3-6M18 21c0-3 3-3 3-6s-3-3-3-6M24 21c0-3 3-3 3-6" {...line(T, 2.5)} />
      <Bowl fill={C} />
      <path d="M9 26h22" {...line(RS, 2)} />
    </>
  ),
  pasta: () => (
    <>
      <path d="M5 9c5 2 10 6 15 11-5 5-10 9-15 11-1-7-1-15 0-22zM35 9c-5 2-10 6-15 11 5 5 10 9 15 11 1-7 1-15 0-22z" fill={T} />
      <path d="M8 15l4 2M8 25l4-2M32 15l-4 2M32 25l-4-2" {...line(TS, 1.5)} />
      <ellipse cx="20" cy="20" rx="3.5" ry="5" fill={TS} stroke={T} strokeWidth="1.5" />
    </>
  ),
  cake: () => (
    <>
      <rect x="18.5" y="9" width="3" height="10" rx="1" fill={T} />
      <path d="M20 2c2.5 2.5 2.5 5 0 6-2.5-1-2.5-3.5 0-6z" fill={C} />
      <rect x="6" y="20" width="28" height="14" rx="2" fill={RS} />
      <path d="M6 22a3 3 0 0 1 3-3h22a3 3 0 0 1 3 3v3a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0z" fill={R} />
      <path d="M4 35h32" {...line(K, 2)} />
    </>
  ),
  diya: () => (
    <>
      <path d="M20 5c4 5 5 9 5 11a5 5 0 0 1-10 0c0-2 1-6 5-11z" fill={C} />
      <path d="M20 11c2 2 2.5 4 2.5 5a2.5 2.5 0 0 1-5 0c0-1 .5-3 2.5-5z" fill={T} />
      <path d="M4 23h32c-2 7-9 11-16 11S6 30 4 23z" fill={T} />
      <path d="M4 23h32" {...line(R, 2.5)} />
      <circle cx="14" cy="28" r="1.4" fill={R} />
      <circle cx="20" cy="29" r="1.4" fill={R} />
      <circle cx="26" cy="28" r="1.4" fill={R} />
    </>
  ),
  sweets: () => (
    <>
      <ellipse cx="20" cy="34" rx="16" ry="3" fill={S} />
      <circle cx="13" cy="26" r="7" fill={T} stroke={P} strokeWidth="1.5" />
      <circle cx="27" cy="26" r="7" fill={T} stroke={P} strokeWidth="1.5" />
      <circle cx="20" cy="14" r="7" fill={T} stroke={P} strokeWidth="1.5" />
      <path d="M18 12h.1M22 15h.1M11 25h.1M15 28h.1M26 24h.1M29 28h.1" {...line(TS, 2)} />
    </>
  ),
  juice: () => (
    <>
      <path d="M26 8l3-6" {...line(K, 2)} />
      <path d="M11 10l5-4h16l-5 4z" fill={TS} />
      <path d="M27 10l5-4v26l-5 4z" fill={T} fillOpacity="0.6" />
      <rect x="11" y="10" width="16" height="26" fill={T} />
      <circle cx="19" cy="24" r="5" fill={C} />
      <path d="M19 19c1-2 3-3 5-2-1 2-3 2-5 2z" fill={S} />
    </>
  ),
  spray: () => (
    <>
      <path d="M6 7h.1M4 11h.1M7 14h.1" {...line(K, 2.5)} />
      <path d="M11 6h13l3 4h-3v3H14V9h-3z" fill={K} />
      <path d="M16 13l-3 5" {...line(K, 2.5)} />
      <path d="M15 13h8l3 5v15a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3V18z" fill={S} />
      <rect x="14" y="22" width="10" height="9" rx="1.5" fill={SS} />
    </>
  ),
  pump: () => (
    <>
      <path d="M11 7h12v4H11z" fill={K} />
      <path d="M8 7h4v2.5H8z" fill={K} />
      <rect x="17" y="11" width="6" height="5" fill={K} />
      <rect x="11" y="16" width="18" height="20" rx="4" fill={R} />
      <rect x="14" y="22" width="12" height="9" rx="1.5" fill={RS} />
    </>
  ),
  soap: () => (
    <>
      <circle cx="28" cy="9" r="4" fill={P} stroke={K} strokeWidth="1.5" />
      <circle cx="21" cy="6" r="2.5" fill={P} stroke={K} strokeWidth="1.5" />
      <rect x="5" y="15" width="30" height="18" rx="7" fill={RS} stroke={R} strokeWidth="2" />
      <rect x="11" y="20" width="18" height="8" rx="4" fill={R} />
    </>
  ),
  baby: () => (
    <>
      <path d="M16 11c0-4 2-8 4-8s4 4 4 8z" fill={T} />
      <rect x="12" y="10" width="16" height="5" rx="1.5" fill={R} />
      <rect x="13" y="15" width="14" height="21" rx="4" fill={RS} stroke={R} strokeWidth="1.5" />
      <path d="M13 21h4M13 26h4M13 31h4" {...line(R, 1.5)} />
    </>
  ),
  paw: () => (
    <>
      <path d="M20 19c6 0 11 6 11 11 0 4-3 5-6 4-2-.7-3-1-5-1s-3 .3-5 1c-3 1-6 0-6-4 0-5 5-11 11-11z" fill={S} />
      <ellipse cx="8" cy="17" rx="3.5" ry="4.5" transform="rotate(-20 8 17)" fill={S} />
      <ellipse cx="15" cy="9" rx="3.5" ry="4.5" fill={S} />
      <ellipse cx="25" cy="9" rx="3.5" ry="4.5" fill={S} />
      <ellipse cx="32" cy="17" rx="3.5" ry="4.5" transform="rotate(20 32 17)" fill={S} />
    </>
  ),
  tea: () => (
    <>
      <path d="M14 9c-2-2 2-3 0-5M20 9c-2-2 2-3 0-5" {...line(K, 1.5)} />
      <ellipse cx="19" cy="35" rx="15" ry="2.5" fill={K} />
      <path d="M27 17a4.5 4.5 0 0 1 0 9" {...line(S, 3)} />
      <path d="M7 13h22v8a11 11 0 0 1-22 0z" fill={S} />
      <ellipse cx="18" cy="13" rx="11" ry="2" fill={T} />
    </>
  ),
  nuts: () => (
    <>
      {[["14", "5", "-20 14 18"], ["26", "12", "20 26 24"]].map(([x, y, r]) => (
        <g key={x} transform={`rotate(${r})`}>
          <path d={`M${x} ${y}c6 6 8 14 4 21-2 3-6 3-8 0-4-7-2-15 4-21z`} fill={T} />
          <path d={`M${x} ${+y + 6}c-1 4-1 9 0 13`} {...line(TS, 1.5)} />
        </g>
      ))}
    </>
  ),
  breakfast: () => (
    <>
      <path d="M25 21L34 5" {...line(K, 2.5)} />
      <ellipse cx="34.5" cy="4.5" rx="2.5" ry="3.5" transform="rotate(30 34.5 4.5)" fill={K} />
      <circle cx="12" cy="18" r="3" {...line(T, 2.5)} />
      <circle cx="19" cy="16" r="3" {...line(T, 2.5)} />
      <circle cx="27" cy="18" r="3" {...line(T, 2.5)} />
      <Bowl fill={S} />
      <path d="M10 26h20" {...line(SS)} />
    </>
  ),
  battery: () => (
    <>
      <rect x="16" y="3" width="8" height="4" rx="1" fill={K} />
      <rect x="11" y="7" width="18" height="30" rx="3" fill={S} />
      <path d="M11 10a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v6H11z" fill={T} />
      <path d="M22 19l-6 8h5l-2 7 6-9h-5z" fill={T} />
    </>
  ),
  bulb: () => (
    <>
      <path d="M20 3a11 11 0 0 0-6 20v4h12v-4a11 11 0 0 0-6-20z" fill={T} />
      <path d="M17 22v-5l3 2 3-2v5" {...line(TS, 1.5)} />
      <rect x="14" y="27" width="12" height="7" rx="1.5" fill={K} />
      <path d="M14 30.5h12" {...line(L, 1.5)} />
      <path d="M17 36h6" {...line(K, 2.5)} />
    </>
  ),
  icecream: () => (
    <>
      <path d="M11 19h18l-9 18z" fill={T} />
      <path d="M14 22l8 8M19 21l6 6M26 22l-8 8M21 21l-6 6" {...line(TS, 1.2)} />
      <circle cx="20" cy="12" r="8" fill={RS} stroke={R} strokeWidth="1.5" />
      <path d="M12 17h16v2c-1 2-3 2-4 0-1 2-3 2-4 0-1 2-3 2-4 0-1 2-3 2-4 0z" fill={R} />
      <circle cx="17" cy="9" r="1.5" fill={R} />
    </>
  ),
} satisfies Record<string, () => ReactNode>;

export type ArtName = keyof typeof ART;
