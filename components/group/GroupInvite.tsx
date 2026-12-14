"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { button } from "@/components/ui";
import { COPY } from "@/lib/copy";
import type { Cart, Member, Session } from "@/lib/cart/types";

type Group = { id: string; url: string; key: string; version: number };
type Remote = { session: Session; cart: Cart; members: Member[]; version: number };

const STORE_KEY = "jhola.group.host";
const POLL_MS = 5000;
const PUSH_DELAY_MS = 800;

/** What makes two sessions the same cart for syncing: intent and choices, not the solver's hints. */
const syncKey = (s: Session) => JSON.stringify([s.brief, s.needs, s.pins, s.choices]);

function loadGroup(): Group | null {
  try {
    const g = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "null");
    return g && typeof g.id === "string" && typeof g.key === "string" ? g : null;
  } catch {
    return null;
  }
}
function saveGroup(g: Group | null) {
  try {
    if (g) sessionStorage.setItem(STORE_KEY, JSON.stringify(g));
    else sessionStorage.removeItem(STORE_KEY);
  } catch {}
}

/**
 * The host's "Invite friends": makes a group link for this cart, lets the host copy or share it, then
 * keeps the two in step. Friends' wishes arrive by polling (every 5 s) and are handed to `onUpdate`; the
 * host's own edits are sent up, so friends always wish on the latest jhola.
 */
// The server solves the session itself, so the link is made from the session alone: a cart with its
// product records runs past the request cap (a movie night for 10 was over 96 KB).
export function GroupInvite({ session, onUpdate }: { session: Session; cart?: Cart; onUpdate: (session: Session, cart: Cart) => void }) {
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /** The session as the server last had it: a prop that differs is a host edit to send. */
  const synced = useRef<string | null>(null);
  const groupRef = useRef<Group | null>(null);
  groupRef.current = group;
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => {
    const g = loadGroup();
    if (g) {
      setGroup(g);
      // Unknown until the first poll: treat the cart on screen as the server's, so nothing is pushed blind.
      synced.current = syncKey(sessionRef.current);
    }
  }, []);

  const setVersion = (version: number) => {
    const g = groupRef.current;
    if (!g) return;
    const next = { ...g, version };
    groupRef.current = next;
    setGroup(next);
    saveGroup(next);
  };

  const apply = useCallback((r: Remote) => {
    synced.current = syncKey(r.session);
    setMembers(r.members);
    setVersion(r.version);
    onUpdateRef.current(r.session, r.cart);
  }, []);

  async function invite() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/group", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return setNote(body.error ?? "Couldn't make a link right now. Please try again.");
      const g: Group = { id: body.id, url: body.url, key: body.key, version: body.version };
      synced.current = syncKey(session);
      groupRef.current = g;
      setGroup(g);
      saveGroup(g);
    } catch {
      setNote("Couldn't reach Jhola. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  // Friends' wishes: poll while the page is in front. A host edit not yet sent wins; its send sorts it out.
  useEffect(() => {
    if (!group?.id) return;
    const id = group.id;
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      if (synced.current !== syncKey(sessionRef.current)) return;
      try {
        const res = await fetch(`/api/group/${id}`, { cache: "no-store" });
        if (res.status === 404) {
          saveGroup(null);
          setGroup(null);
          return;
        }
        if (!res.ok) return;
        const r = (await res.json()) as Remote;
        setMembers(r.members);
        if (groupRef.current && r.version !== groupRef.current.version) apply(r);
      } catch {}
    }, POLL_MS);
    return () => clearInterval(t);
  }, [group?.id, apply]);

  // The host's own edits go up, a moment after they settle.
  useEffect(() => {
    const g = groupRef.current;
    if (!g || synced.current === null || synced.current === syncKey(session)) return;
    const t = setTimeout(async () => {
      const cur = groupRef.current;
      if (!cur) return;
      try {
        const res = await fetch(`/api/group/${cur.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: cur.key, version: cur.version, session: sessionRef.current }),
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok) {
          synced.current = syncKey(sessionRef.current);
          setMembers(body.members ?? []);
          setVersion(body.version);
        } else if (res.status === 409 && body.latest) {
          apply(body.latest as Remote);
          setNote("A friend added something just now, so your last change didn't go through. Make it again.");
        }
      } catch {}
    }, PUSH_DELAY_MS);
    return () => clearTimeout(t);
  }, [session, apply]);

  const link = group ? (typeof window !== "undefined" ? `${window.location.origin}${group.url}` : group.url) : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNote("Couldn't copy. Press and hold the link to copy it.");
    }
  }
  async function share() {
    try {
      await navigator.share({ title: "Add to our jhola", text: "Add what you'd like. I'm packing one jhola for all of us.", url: link });
    } catch {}
  }
  function stop() {
    saveGroup(null);
    setGroup(null);
    setMembers([]);
    synced.current = null;
  }

  if (!group) {
    return (
      <div className="rounded-md border-2 border-dashed border-line bg-paper p-3">
        <button type="button" onClick={invite} disabled={busy || !session.needs.length} className={button("secondary", "min-h-11 w-full")}>
          {busy ? "Making the link…" : "Invite friends"}
        </button>
        <p className="mt-2 text-sm text-ink-soft">{COPY.groupInvite}</p>
        {note && (
          <p role="status" className="mt-1 text-sm font-semibold text-chilli">
            {note}
          </p>
        )}
      </div>
    );
  }

  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <section aria-label="Group link" className="rounded-md border-2 border-rani bg-paper p-3">
      <p className="font-semibold text-ink">{COPY.groupInvite}</p>
      <div className="mt-2 flex items-center gap-2">
        <input readOnly value={link} aria-label="Group link" onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-md border-2 border-line bg-wall px-2 py-2 text-base text-ink" />
        <button type="button" onClick={copy} className={button("secondary", "min-h-11 shrink-0")}>
          {copied ? "Copied" : "Copy"}
        </button>
        {canShare && (
          <button type="button" onClick={share} className={button("primary", "min-h-11 shrink-0")}>
            Share
          </button>
        )}
      </div>
      <p role="status" aria-live="polite" className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-ink-soft">
        {members.length ? (
          <>
            <span>Wishes from:</span>
            {members.map((m) => (
              <span key={m.name} className="rounded-full bg-rani-soft px-2 py-0.5 font-semibold text-ink">
                {m.name}
              </span>
            ))}
          </>
        ) : (
          <span>No wishes yet. I&apos;ll add them here as they come.</span>
        )}
      </p>
      {note && <p className="mt-1 text-sm font-semibold text-chilli">{note}</p>}
      <button type="button" onClick={stop} className={button("quiet-soft", "mt-2 text-sm")}>
        Stop syncing this link
      </button>
    </section>
  );
}
