/**
 * Pure helpers for a group cart: who asked for what, and each member's diet as a hard rule scoped to
 * their own items. No I/O, so the browser can use them too.
 */
import type { Diet } from "../requirements";
import type { Brief, Cart, Member, Need, Session } from "../cart/types";

export const MAX_MEMBERS = 12;
export const NAME_MAX = 30;
export const WISH_MAX = 300;

/** Letters (any script), marks, digits, spaces and . ' -: a name can't carry brackets or a new line into the prompt. */
const NAME = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .'-]*$/u;

/** "  priya  s " -> "priya s", or an error for the shopper. */
export function cleanName(raw: unknown): { ok: true; name: string } | { ok: false; error: string } {
  const name = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  if (!name) return { ok: false, error: "Tell me your name first." };
  if (name.length > NAME_MAX) return { ok: false, error: `Keep your name under ${NAME_MAX} letters.` };
  if (!NAME.test(name)) return { ok: false, error: "Just your name, please: letters and spaces." };
  return { ok: true, name };
}

export function cleanWish(raw: unknown): { ok: true; text: string } | { ok: false; error: string } {
  const text = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  if (!text) return { ok: false, error: "Tell me what to add for you." };
  if (text.length > WISH_MAX) return { ok: false, error: `That's too long (max ${WISH_MAX} characters).` };
  return { ok: true, text };
}

const same = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

/** The diet a member says they keep, from their own words ("I'm vegan", "mai jain hoon", "शाकाहारी"). */
export function dietIn(text: string): Diet | null {
  const t = text.toLowerCase();
  if (/\bvegan\b|वीगन/.test(t)) return "vegan";
  if (/\bjain\b|जैन/.test(t)) return "jain";
  if (/\bnon[- ]?veg/.test(t) || /नॉन[- ]?वेज|मांसाहारी/.test(t)) return null;
  if (/\b(veg|vegetarian|veggie|shakahari|pure veg)\b|शाकाहारी/.test(t)) return "veg";
  return null;
}

/** The members a session implies: the ones it lists, plus anyone a need is for, with the strictest diet seen. */
export function membersFrom(session: Session, extra: Member[] = []): Member[] {
  const out: Member[] = [];
  const add = (m: Member) => {
    const i = out.findIndex((x) => same(x.name, m.name));
    if (i < 0) out.push({ name: m.name, diet: m.diet, avoid: [...new Set(m.avoid)] });
    else out[i] = { name: out[i].name, diet: m.diet ?? out[i].diet, avoid: [...new Set([...out[i].avoid, ...m.avoid])] };
  };
  for (const m of session.members ?? []) add(m);
  for (const n of session.needs) if (n.for) add({ name: n.for, diet: n.diet ?? null, avoid: [] });
  for (const m of extra) add(m);
  return out.slice(0, MAX_MEMBERS);
}

export function hasMember(session: Session, name: string): boolean {
  return membersFrom(session).some((m) => same(m.name, name));
}

/**
 * After a member's wish, keeps the group's rules straight in code, whatever the model did:
 * - a diet or "avoid" the member stated is theirs, not the whole cart's: the brief keeps the host's, and
 *   the member's needs carry the diet instead;
 * - every need the wish added is labelled for that member (unless the model named someone else);
 * - the member is listed, with their diet.
 * `overridden` says the brief was put back, so a reply about changing the whole cart would be wrong.
 */
export function scopeWish(before: Session, after: Session, name: string, text: string): { session: Session; added: string[]; overridden: boolean } {
  const known = membersFrom(before).find((m) => same(m.name, name));
  let diet: Diet | null = dietIn(text) ?? known?.diet ?? null;
  let avoid = known?.avoid ?? [];
  let overridden = false;
  let brief: Brief = after.brief;
  if (after.brief.diet !== before.brief.diet) {
    diet = after.brief.diet ?? diet;
    brief = { ...brief, diet: before.brief.diet };
    overridden = true;
  }
  const wasAvoid = before.brief.avoid ?? [];
  const newAvoid = (after.brief.avoid ?? []).filter((c) => !wasAvoid.includes(c));
  if (newAvoid.length || (after.brief.avoid ?? []).length !== wasAvoid.length) {
    avoid = [...new Set([...avoid, ...newAvoid])];
    brief = { ...brief, avoid: before.brief.avoid };
    overridden = true;
  }
  const beforeIds = new Set(before.needs.map((n) => n.id));
  const added: string[] = [];
  const needs: Need[] = after.needs.map((n) => {
    const isNew = !beforeIds.has(n.id);
    if (isNew) added.push(n.id);
    const forName = n.for ?? (isNew ? name : null);
    if (!forName || !same(forName, name)) return n;
    return { ...n, for: known?.name ?? name, diet: n.diet ?? diet };
  });
  const me: Member = { name: known?.name ?? name, diet, avoid };
  const next: Session = { ...after, brief, needs };
  return { session: { ...next, members: membersFrom(next, [me]) }, added, overridden };
}

/**
 * Puts a wish's new needs onto a newer session (someone else wrote first): the latest session wins,
 * the wish's own needs and members are added on top. An id taken in the meantime gets a suffix.
 */
export function rebaseWish(latest: Session, wished: Session, added: string[]): Session {
  const ids = new Set(latest.needs.map((n) => n.id));
  const extra: Need[] = [];
  for (const id of added) {
    const n = wished.needs.find((x) => x.id === id);
    if (!n) continue;
    let nid = n.id;
    for (let i = 2; ids.has(nid); i++) nid = `${n.id.slice(0, 28)}-${i}`;
    ids.add(nid);
    extra.push({ ...n, id: nid });
  }
  const next: Session = { ...latest, needs: [...latest.needs, ...extra].slice(0, 40) };
  return { ...next, members: membersFrom(next, wished.members ?? []) };
}

/** Each line labelled with who asked for it: the solver's own label, else its need's. */
export function labelLines(session: Session, cart: Cart): Cart {
  const forOf = new Map(session.needs.map((n) => [n.id, n.for ?? null]));
  return { ...cart, lines: cart.lines.map((l) => ({ ...l, for: l.for ?? forOf.get(l.need_id) ?? null })) };
}
