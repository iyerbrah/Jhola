# Jhola design spec

**Identity: a mandi signboard on a phone. Warm, loud, quick.**
A hand-painted green sign with turmeric letters and a rani-pink shadow, over a limewashed wall. The sign shouts; the chat and the cart talk quietly. Everything is built for one thumb on a 375 px phone first, then widened.

## Colour tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `sign` | `#0a5a32` | `#0f6b3c` | The signboard, primary buttons, links |
| `sign-deep` | `#07432a` | `#0a4a2c` | Pressed sign, header band edge |
| `sign-soft` | `#ddefe2` | `#123a26` | Agent bubbles, selected chips |
| `on-sign` | `#ffffff` | `#ffffff` | Text on the sign |
| `turmeric` | `#f5b81c` | `#f5b81c` | Price tags, the one main CTA ("Pack my jhola") |
| `turmeric-soft` | `#fff1c9` | `#3a2e0c` | Notes, the demo ribbon |
| `turmeric-text` | `#7a5200` | `#f5cf6b` | Text on turmeric-soft |
| `rani` | `#c8195a` | `#ec4d86` | Drop shade, focus ring, savings, "new" |
| `rani-soft` | `#fce4ee` | `#3d1424` | Group-member labels |
| `wall` | `#eef2ea` | `#0f1712` | Page background |
| `paper` | `#ffffff` | `#18221b` | Cards, sheets, chat surface |
| `line` | `#d5dccf` | `#2c3a30` | Hairlines |
| `ink` | `#1e2a22` | `#e8eee8` | Body text |
| `ink-soft` | `#4f5c53` | `#a9b5ab` | Secondary text |
| `chilli` | `#b42318` | `#ff7a6b` | Errors, rule breaks |

Dark mode follows `prefers-color-scheme` and a `data-theme` override on `<html>`. Every text/background pair passes WCAG AA in both themes (`npm run check:contrast`). Colour never carries meaning alone: pair it with a word or an icon.

## Type

- **Bakbak One**: the wordmark and display only (hero line, section signs, the store decision headline). Never for body or numbers in a list.
- **Anek Latin**: all Latin text. Width axis: `wide` (118%) for small headings, `narrow` (86%) for dense meta.
- **Anek Devanagari**: all Hindi (Devanagari) text, set with `lang="hi"` so the browser picks it.

| Step | Size / line | Font | Use |
|---|---|---|---|
| display | 36/40 (phone 28/32) | Bakbak One | Hero |
| title | 22/28 | Bakbak One | Sheet titles, decision card |
| heading | 17/24 wide 600 | Anek | Group headings |
| body | 16/24 | Anek | Chat, line names (never below 16 px in inputs: iOS zooms) |
| meta | 13/18 narrow | Anek | Pack size, ETA, labels |
| price | 16/20 tabular 700 | Anek | Every rupee amount |

One rupee format everywhere: `₹1,542` (en-IN grouping, no decimals, no space), via `formatInr()` in `components/format.ts`.

## Space and shape

4 px base: 4, 8, 12, 16, 24, 32, 48. Phone gutters 16; desktop 24. Corner radius: 10 for cards and chips, 18 for sheets, 999 for pills. Tap targets at least 44×44. Thumb zone: the input, the mic and the main CTA sit in the bottom 30% of the phone screen; nothing interactive above the fold needs a stretch.

**Phone layout:** chat fills the screen; the input bar is pinned to the bottom with the mic; the cart is a bottom sheet (peek bar shows item count, total and ETA; drag or tap to open). Suggestion chips sit in a horizontal scroller above the input, never over messages.
**Desktop (≥1024):** chat left, cart right, both full height.

## Motion

- Quick and physical: 150 ms for taps, 220 ms for sheets, `cubic-bezier(.2,.8,.2,1)`.
- **The packing animation:** as lines arrive, each item's tile drops into the jhola (bag) with a small bounce (300 ms, 40 ms stagger, max 12 animated, the rest appear). The bag's count ticks up.
- Nothing loops forever except the "thinking" dots.
- `prefers-reduced-motion: reduce` → no drops, no bounces: items fade in (100 ms) or simply appear.

## Voice guide: the shopkeeper

Jhola talks like a good kirana uncle on a busy evening: warm, short, sure of himself, a little playful, never a robot and never a lab report.

1. **Short.** One line where one line will do. Numbers over adjectives.
2. **Mirror the shopper.** English in, English out; Hinglish in, Hinglish out; Hindi in, Hindi out.
3. **Say what changed, not what you did internally.** No "solver", "tool", "checks", "session" on shopper screens.
4. **Own the decision.** Recommend one thing; offer one alternative.
5. **No apologies for being a demo.** One slim ribbon says it: "Demo: nothing is bought or charged."
6. **Rupees the same way every time:** ₹1,940.

Sample strings:

1. Main CTA: **Pack my jhola**
2. Hero: "Movie night for 10, ₹2,000, jaldi" → a full cart in seconds.
3. First cart (en): "Packed! 18 things for ₹1,860. Coke, Thums Up, dips and ice are in."
4. First cart (hinglish): "Jhola ready hai! 18 cheezein, ₹1,860. Coke, Thums Up, dip aur barf sab hai."
5. Removal: "Mozzarella out. Now ₹263."
6. Budget kept (hinglish): "Ho gaya, ₹300 ke andar: ab ₹284."
7. Store decision: "Fastest: Gali No. 4 in 12 min for ₹1,940. Or save ₹160 with Chowk Mart in 35 min."
8. Over budget: "₹1,500 is tight for 10. The lowest that still feels like a party is ₹1,720. Want that?"
9. Empty state: "Bolo, kya laana hai?"
10. Group invite: "Send this to friends: they add their wishes, I pack one jhola."

Never: "Looks good, I'm done", "portfolio demo", "Each run is listed on the public History page", "Done: removed X. ₹A → ₹B."

## Under the hood

Steps, model, cost, timing and "checked by code" badges are hidden by default behind one **Under the hood** switch (remembered in localStorage). The shopper sees a shop; the engineer flips a switch and sees the engine.
