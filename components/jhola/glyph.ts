import type { Category } from "@/lib/schema";

/**
 * Aisles: their names, and an emoji kept for plain-text places (the copied list). Product pictures are the
 * illustrated tiles in ./tiles.
 */
export const AISLE: Record<Category, { name: string; glyph: string }> = {
  fruits_vegetables: { name: "Fruit & vegetables", glyph: "🥬" },
  dairy: { name: "Dairy & eggs", glyph: "🥛" },
  eggs_meat: { name: "Eggs & meat", glyph: "🥚" },
  atta_rice_dal: { name: "Atta, rice & dal", glyph: "🌾" },
  masalas_spices: { name: "Masalas & spices", glyph: "🌶️" },
  oils_ghee: { name: "Oils & ghee", glyph: "🫒" },
  breakfast: { name: "Breakfast", glyph: "🥣" },
  bakery: { name: "Bakery", glyph: "🍞" },
  snacks: { name: "Snacks", glyph: "🍿" },
  chocolates: { name: "Chocolates", glyph: "🍫" },
  beverages: { name: "Drinks", glyph: "🧃" },
  dry_fruits: { name: "Dry fruits & nuts", glyph: "🥜" },
  sauces_spreads: { name: "Sauces & spreads", glyph: "🥫" },
  personal_care: { name: "Personal care", glyph: "🧴" },
  cleaning_household: { name: "Cleaning & household", glyph: "🧽" },
  baby_care: { name: "Baby care", glyph: "🍼" },
  pet_care: { name: "Pet care", glyph: "🐾" },
  home_essentials: { name: "Home essentials", glyph: "🔋" },
};
