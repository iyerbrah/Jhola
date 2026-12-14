"use client";

import { useEffect, useReducer, useRef } from "react";
import { sendChat, sendSolve, shareLink } from "@/lib/chat/client";
import {
  canUndo as canUndoIn,
  chatHistory,
  conversationReducer,
  initialConversation,
  isBusy,
  nextTurnId,
  saved,
  type Snapshot,
  type TurnView,
} from "@/lib/chat/conversation";
import type { Action } from "@/lib/chat/session";
import type { Cart, Session } from "@/lib/cart/types";
import { COPY } from "@/lib/copy";
import { diffCarts, isEmptyDiff } from "@/lib/cart/diff";
import { loadUsual, USUAL_KEY, usualFrom } from "@/lib/chat/usual";

export type { ChatTurnView, Live, Snapshot, TapTurnView, TurnView } from "@/lib/chat/conversation";

const STORE = "jhola:chat:v1";
/** The run's id: every turn and the order carry it, so History can put them together. */
const RUN = "jhola:run:v1";

const newUuid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : undefined);

/** What finishing the order hands to the thank-you popup. */
export type Placed = { id: string; number: string; total: number; items: number };

/**
 * The whole chat for the page. The state and its rules live in lib/chat/conversation.ts (a pure reducer);
 * this calls the API and dispatches what comes back.
 */
export function useJhola() {
  const [state, dispatch] = useReducer(conversationReducer, undefined, initialConversation);
  // One id per run: kept through a reload (this tab only), and a new one for each new cart.
  const sessionId = useRef<string | undefined>(undefined);
  const runId = () => {
    if (!sessionId.current) {
      sessionId.current = newUuid();
      try {
        if (sessionId.current) sessionStorage.setItem(RUN, sessionId.current);
      } catch {}
    }
    return sessionId.current;
  };
  const lastRequest = useRef<string | undefined>(undefined);
  /** This cart came from "Order my usual": its order is logged as a reorder. */
  const reordering = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const restored = useRef(false);
  /** The latest state, for callbacks that run after an await. */
  const current = useRef(state);
  current.current = state;
  /** Turn ids are handed out here so two quick taps never share one. */
  const ids = useRef(1);
  const newId = () => {
    ids.current = Math.max(ids.current, nextTurnId(current.current));
    return ids.current++;
  };

  const { now, live, turns, flash } = state;
  const busy = isBusy(state);

  // Keep the chat through a page reload (this tab only), and open a shared cart if one was handed over.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const shared = sessionStorage.getItem("jhola:open");
      if (shared) {
        sessionStorage.removeItem("jhola:open");
        // A shared cart opened here starts a new run.
        sessionStorage.removeItem(RUN);
        const session = JSON.parse(shared) as Session;
        void sendSolve(session, { type: "solve" }).then((r) => r.ok && dispatch({ type: "open", now: snapshot(r.result) }));
        return;
      }
      sessionId.current = sessionStorage.getItem(RUN) ?? undefined;
      const raw = sessionStorage.getItem(STORE);
      if (raw) {
        const s = JSON.parse(raw) as { now: Snapshot; turns: TurnView[] };
        dispatch({ type: "restore", now: s.now, turns: s.turns });
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(saved(state)));
    } catch {}
  }, [state]);
  useEffect(() => () => abort.current?.abort(), []);
  // A changed line glows for a moment.
  useEffect(() => {
    if (!flash.length) return;
    const t = setTimeout(() => dispatch({ type: "clear_flash" }), 2600);
    return () => clearTimeout(t);
  }, [flash]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || isBusy(current.current)) return;
    const id = newId();
    const history = chatHistory(current.current);
    const session = current.current.now.session;
    dispatch({ type: "send", id, message });
    abort.current = new AbortController();
    const outcome = await sendChat(
      { session, message, history, session_id: runId(), parent_id: lastRequest.current },
      { signal: abort.current.signal, onEvent: (event) => dispatch({ type: "event", id, event }) },
    );
    if (outcome.kind === "error") return dispatch({ type: "chat_error", id, error: outcome.error });
    lastRequest.current = outcome.result.meta.request_id;
    dispatch({ type: "chat_done", id, result: outcome.result });
  }

  /** Applies a big change the shopper confirmed. */
  async function confirm(turnId: number) {
    const t = current.current.turns.find((x) => x.id === turnId);
    if (!t || t.kind !== "chat" || !t.pending) return;
    const diff = t.pending.diff;
    const r = await sendSolve(t.pending.session, { type: "solve" });
    if (!r.ok) return dispatch({ type: "confirm_failed", id: turnId, error: r.error });
    dispatch({ type: "confirmed", id: turnId, result: r.result, diff });
  }
  const decline = (turnId: number) => dispatch({ type: "declined", id: turnId });

  /** A tap (chip, tick, swap, quantity, remove): applied in code, no model call. */
  async function tap(action: Action, text: string) {
    if (isBusy(current.current)) return;
    const r = await sendSolve(current.current.now.session, action);
    const id = newId();
    if (!r.ok) return dispatch({ type: "tap_error", id, text, error: r.error });
    dispatch({ type: "tap", id, text, result: r.result });
  }

  const undo = (turnId: number) => dispatch({ type: "undo", id: turnId });
  const canUndo = (t: TurnView) => canUndoIn(state, t);

  function stop() {
    abort.current?.abort();
  }

  function reset() {
    abort.current?.abort();
    dispatch({ type: "reset" });
    lastRequest.current = undefined;
    sessionId.current = undefined;
    reordering.current = false;
    try {
      sessionStorage.removeItem(STORE);
      sessionStorage.removeItem(RUN);
    } catch {}
  }

  /**
   * Finishing the order: logs the order in the background (the server solves the cart again for its own
   * total) and returns what the thank-you popup shows. Saving never holds up the shopper.
   */
  function order(): Placed {
    const { session, cart } = current.current.now;
    const placed: Placed = {
      id: newUuid() ?? "",
      number: `JH-${Math.floor(100000 + Math.random() * 900000)}`,
      total: cart.total,
      items: cart.lines.filter((l) => l.counted).length,
    };
    const session_id = runId();
    const messages = current.current.turns.filter((t) => t.kind === "chat").length;
    if (placed.id && session_id) {
      void fetch("/api/order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ order_id: placed.id, number: placed.number, session_id, request_id: lastRequest.current, session, messages, reorder: reordering.current }),
      }).catch(() => {});
    }
    const usual = usualFrom(session, cart);
    try {
      if (usual) localStorage.setItem(USUAL_KEY, JSON.stringify(usual));
    } catch {}
    return placed;
  }

  /** "Order my usual": the saved order, solved again in code. No model call. */
  async function orderUsual(): Promise<string | null> {
    const u = loadUsual();
    if (!u || isBusy(current.current)) return "There's no saved order in this browser.";
    const r = await sendSolve(u.session, { type: "solve" });
    if (!r.ok) return r.error;
    sessionId.current = undefined;
    try {
      sessionStorage.removeItem(RUN);
    } catch {}
    reordering.current = true;
    dispatch({ type: "open", now: snapshot(r.result) });
    return null;
  }

  /** Group cart: friends' wishes arrived (GroupInvite polls for them). The cart takes the new session and lines. */
  /** A friend's wish changed the shared cart: it becomes the cart, with a line in the chat saying who and the new total. */
  function groupUpdate(session: Session, cart: Cart) {
    if (isBusy(current.current)) return;
    const before = current.current.now;
    const diff = diffCarts(before.cart, cart);
    if (isEmptyDiff(diff)) return dispatch({ type: "open", now: { ...before, session, cart } });
    const had = new Set(before.cart.lines.map((l) => `${l.product.id}:${l.for ?? ""}`));
    const who = [...new Set(cart.lines.filter((l) => l.for && !had.has(`${l.product.id}:${l.for}`)).flatMap((l) => l.for!.split(" & ")))].filter((n) => n !== "everyone");
    const text = who.length ? COPY.groupAdded(who.join(", ")) : COPY.groupChanged;
    dispatch({ type: "tap", id: newId(), text, result: { session, cart, checks: before.checks, note: [], diff, meta: { ms: 0 } } });
  }

  return {
    now,
    live,
    groupUpdate,
    turns,
    busy,
    flash,
    send,
    tap,
    confirm,
    decline,
    undo,
    canUndo,
    stop,
    reset,
    order,
    orderUsual,
    share: () => shareLink(now.session),
  };
}

function snapshot(r: { session: Session; cart: Snapshot["cart"]; checks: Snapshot["checks"]; note: string[] }): Snapshot {
  return { session: r.session, cart: r.cart, checks: r.checks, note: r.note };
}
