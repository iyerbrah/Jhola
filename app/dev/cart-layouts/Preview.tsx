"use client";

import { useState } from "react";
import type { Action } from "@/lib/chat/session";
import type { Cart, Check, Session } from "@/lib/cart/types";
import { CartPanel } from "@/components/jhola/CartPanel";
import { Sheet } from "@/components/Sheet";

/**
 * The cart as the shopper sees it, over a real solver cart. Every tap goes through the real /api/solve
 * (code only, no model), so the stepper, removal and "You might have missed" can be tried here for free.
 */
export function Preview(start: { session: Session; cart: Cart; checks: Check[] }) {
  const [s, setS] = useState(start);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  async function tap(action: Action) {
    setBusy(true);
    const r = await fetch("/api/solve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ session: s.session, action }) });
    const body = await r.json();
    if (r.ok) setS({ session: body.session, cart: body.cart, checks: body.checks });
    setNote(r.ok ? null : body.error);
    setBusy(false);
  }
  const panel = (bare: boolean) => (
    <CartPanel
      bare={bare}
      brief={s.session.brief}
      needs={s.session.needs}
      plan={null}
      cart={s.cart}
      checks={s.checks}
      busy={busy}
      planning={false}
      changed={[]}
      onTap={(a) => void tap(a)}
      onSwap={() => setNote("Swap opens the picker in the app.")}
      onOrder={() => setNote("In the app this places the demo order.")}
      onCopy={() => setNote("List copied")}
      onWhatsApp={() => setNote("Opens WhatsApp in the app.")}
      onNewCart={() => setNote("Clears the cart in the app.")}
      shareNote={note}
    />
  );
  return (
    <main className="mx-auto max-w-[480px] px-4 py-6">
      <button type="button" onClick={() => setOpen(true)} className="mb-4 underline sm:hidden">
        Open as the phone sheet
      </button>
      <div className="max-h-[calc(100vh-3rem)] overflow-y-auto">{panel(false)}</div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Your cart" closeLabel="Back to chat">
        {panel(true)}
      </Sheet>
    </main>
  );
}
