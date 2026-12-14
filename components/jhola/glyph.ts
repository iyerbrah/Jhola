import type { Category } from "@/lib/schema";

/**
 * Aisles, each with a glyph that stands in for product photos: Jhola shows no retailer images.
 * A kind with a glyph of its own (bread, eggs) uses that instead.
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

const KIND: Record<string, string> = {
  apple: "🍎", banana: "🍌", grapes: "🍇", mango: "🥭", pineapple: "🍍", strawberry: "🍓", watermelon: "🍉", pear: "🍐",
  kiwi: "🥝", lemon: "🍋", citrus: "🍊", coconut: "🥥", avocado: "🥑", tomato: "🍅", potato: "🥔", sweet_potato: "🍠",
  onion: "🧅", garlic: "🧄", ginger: "🫚", carrot: "🥕", corn: "🌽", baby_corn: "🌽", broccoli: "🥦", cucumber: "🥒",
  capsicum: "🫑", green_chilli: "🌶️", dry_red_chilli: "🌶️", mushroom: "🍄", brinjal: "🍆", peas: "🫛", beans: "🫛",
  spinach: "🥬", lettuce: "🥬", cabbage: "🥬",
  milk: "🥛", plant_milk: "🥛", butter: "🧈", cheese: "🧀", paneer: "🧀", curd: "🥣", yogurt: "🥣", ice_cream: "🍨", cream: "🥛",
  eggs: "🥚", chicken: "🍗", mutton: "🥩", fish: "🐟", prawns: "🦐", cold_cuts: "🥓",
  rice: "🍚", basmati_rice: "🍚", idli_rice: "🍚", atta: "🌾", maida: "🌾", sugar: "🧂", salt: "🧂", jaggery: "🟫",
  bread: "🍞", pav_buns: "🍞", cake: "🍰", cake_mix: "🎂", pizza_base: "🍕", pizza_sauce: "🍕", rusk: "🍞",
  pasta: "🍝", noodles: "🍜", instant_soup: "🍲", ready_meal: "🍱", momos: "🥟", popcorn: "🍿", chips: "🥔",
  biscuits: "🍪", candy: "🍬", chocolate: "🍫", dark_chocolate: "🍫", sweets: "🍮",
  tea: "🍵", green_tea: "🍵", herbal_tea: "🍵", coffee: "☕", cold_coffee: "🧋", juice: "🧃", soft_drink: "🥤",
  soda_water: "🥤", energy_drink: "🥤", water: "💧", coconut_water: "🥥",
  honey: "🍯", jam: "🍓", peanut_butter: "🥜", ketchup: "🍅", pasta_sauce: "🍅", tomato_puree: "🍅",
  almonds: "🌰", cashews: "🌰", walnuts: "🌰", peanuts: "🥜", dates: "🌴",
  cooking_oil: "🫗", olive_oil: "🫒", mustard_oil: "🫗", coconut_oil: "🥥", ghee: "🧈",
  cornflakes: "🥣", oats: "🥣", muesli: "🥣",
  detergent: "🧺", fabric_care: "🧺", dishwash: "🍽️", scrub_pad: "🧽", floor_cleaner: "🪣", mop: "🧹", broom: "🧹",
  toilet_cleaner: "🚽", toilet_paper: "🧻", tissues: "🧻", kitchen_towel: "🧻", garbage_bags: "🗑️", dustbin: "🗑️",
  candles_matches: "🕯️", agarbatti: "🪔", pooja_items: "🪔", disposable_cups_plates: "🥤", party_supplies: "🎉",
  batteries: "🔋", bulbs: "💡", stationery: "✏️", water_bottle: "🍶",
  toothpaste: "🪥", toothbrush: "🪥", soap: "🧼", hand_wash: "🧼", shampoo: "🧴", conditioner: "🧴", razor: "🪒",
  sanitary_pads: "🩹", first_aid: "🩹", diapers: "🧷", baby_wipes: "🧻", dog_food: "🐕", cat_food: "🐈", pet_treats: "🦴",
};

export const glyphFor = (p: { category: Category; sub_category: string }) => KIND[p.sub_category] ?? AISLE[p.category].glyph;
