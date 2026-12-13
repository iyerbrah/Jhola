import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { catalog, catalogIndex } from "@/lib/catalog";
import type { Brief, Need, Session } from "@/lib/cart/types";
import { solveSession } from "@/lib/chat/loop";
import { Layouts } from "./Layouts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cart layouts", robots: { index: false } };

const need = (id: string, group: string, label: string, kind: string, amount: number, unit: Need["unit"], o: Partial<Need> = {}): Need => ({
  id,
  group,
  label,
  kind,
  amount,
  unit,
  per_person: false,
  role: "core",
  ticked: true,
  count: null,
  prefer: null,
  why: "",
  confidence: "sure",
  ...o,
});

/**
 * Three ways to show the same cart, side by side, for choosing the cart's new look. A real cart from the
 * real solver over the real catalogue, with no model call. Development only.
 */
export default function CartLayouts() {
  if (process.env.NODE_ENV === "production") notFound();
  const brief: Brief = {
    summary: "Weekly groceries for 2, paneer butter masala on Sunday, and cleaning things, under ₹2500",
    people: 2,
    budget_inr: 2500,
    diet: "veg",
    quality: "balanced",
    rules: [],
    assumptions: [],
    plan: [],
  };
  const W = "weekly groceries";
  const P = "paneer butter masala";
  const H = "cleaning";
  const needs: Need[] = [
    need("atta", W, "Atta", "atta", 2000, "g", { why: "rotis for the week" }),
    need("rice", W, "Rice", "rice", 1000, "g", { why: "for the week" }),
    need("dal", W, "Toor dal", "toor_dal", 500, "g", { why: "dal for the week" }),
    need("milk", W, "Milk", "milk", 3500, "ml", { why: "half a litre a day" }),
    need("curd", W, "Curd", "curd", 400, "g", { why: "for meals" }),
    need("onion", W, "Onions", "onion", 1000, "g", { why: "everyday cooking" }),
    need("tomato", W, "Tomatoes", "tomato", 1000, "g", { why: "everyday cooking" }),
    need("banana", W, "Bananas", "banana", 6, "pcs", { why: "breakfast", role: "extra" }),
    need("paneer", P, "Paneer", "paneer", 400, "g", { role: "main", why: "the curry" }),
    need("butter", P, "Butter", "butter", 100, "g", { why: "for the gravy" }),
    need("cream", P, "Fresh cream", "cream", 200, "ml", { why: "for the gravy", prefer: "fresh cream", confidence: "guess" }),
    need("masala", P, "Paneer masala", "paneer_masala", 1, "pack", { why: "the spice mix" }),
    need("kasuri", P, "Kasuri methi", "kasuri_methi", 1, "pack", { why: "to finish", role: "extra" }),
    need("salt", P, "Salt", "salt", 1, "pack", { role: "pantry", ticked: false }),
    need("dish", H, "Dishwash", "dishwash", 1, "pack", { why: "for the sink" }),
    need("floor", H, "Floor cleaner", "floor_cleaner", 1, "pack", { why: "for the floors" }),
    need("bags", H, "Garbage bags", "garbage_bags", 1, "pack", { why: "for the bin" }),
  ];
  const session: Session = { brief, needs, pins: [], picks: {}, choices: {} };
  const { cart, checks } = solveSession(session, { products: catalog, index: catalogIndex });
  return <Layouts brief={brief} cart={cart} checks={checks} />;
}
