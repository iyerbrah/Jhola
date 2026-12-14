import type { Category } from "@/lib/schema";
import { ART, type ArtName } from "./art";

export type { ArtName } from "./art";

/** Which drawing each catalog sub_category gets. Kinds not listed fall back to their aisle's drawing. */
const KINDS: Record<ArtName, string> = {
  bottle: "soft_drink soda_water energy_drink cold_coffee squash_syrup",
  water: "water water_bottle flask",
  chips: "chips namkeen papad khakhra bakery_snacks frozen_snacks healthy_snacks",
  popcorn: "popcorn makhana",
  ice: "ice ice_cubes",
  cups: "disposable_cups_plates",
  plates: "party_supplies",
  tissues: "tissues toilet_paper kitchen_towel wet_wipes foil_wrap",
  jar: "dips_dressings mayonnaise jam honey peanut_butter choco_spread spread pickle chutney health_drinks ghee milk_powder ginger_garlic_paste olives_jalapenos tomato_puree pasta_sauce pizza_sauce dosa_batter cocoa_powder",
  sauce: "ketchup chilli_sauce soy_sauce schezwan_sauce sauce vinegar baking_essence",
  chocolate: "chocolate dark_chocolate candy snack_bar",
  biscuits: "biscuits rusk",
  milk: "milk plant_milk flavoured_milk buttermilk_lassi cream condensed_milk coconut_milk curd yogurt",
  bread: "bread pav_buns frozen_bread pizza_base",
  eggs: "eggs",
  veg: "potato onion garlic ginger carrot corn baby_corn broccoli cucumber capsicum mushroom brinjal peas beans spinach lettuce cabbage leafy_vegetables amaranth_leaves coriander_leaves mint methi_leaves dill_leaves curry_leaves spring_onion okra radish pumpkin gourd bottle_gourd bitter_gourd beetroot cauliflower zucchini drumstick colocasia sweet_potato raw_banana frozen_vegetables sprouts",
  fruit: "apple banana grapes mango pineapple strawberry watermelon pear kiwi lemon citrus coconut avocado tomato pomegranate papaya litchi guava chikoo muskmelon raw_mango",
  rice: "rice basmati_rice idli_rice quinoa poha millets sabudana",
  atta: "atta maida millet_flour sooji besan rice_flour cornflour sugar salt jaggery sweetener",
  dal: "urad_dal moong_dal chana_dal toor_dal masoor_dal pulses rajma kala_chana kabuli_chana lobia soya_chunks",
  oil: "cooking_oil olive_oil mustard_oil coconut_oil",
  spice:
    "green_chilli dry_red_chilli chilli_powder masala_mix chicken_masala meat_masala garam_masala sambar_masala chole_masala chaat_masala pav_bhaji_masala biryani_masala paneer_masala cumin turmeric cardamom cloves cinnamon bay_leaf black_pepper hing kasuri_methi herbs_seasoning coriander_powder amchur kalonji fennel ajwain dry_ginger star_anise poppy_seeds fenugreek_seeds rare_spices mustard tamarind",
  paneer: "paneer tofu",
  cheese: "cheese butter",
  chicken: "chicken mutton ready_to_cook_meat offal_and_bones cold_cuts",
  fish: "fish prawns",
  noodles: "noodles instant_soup vermicelli momos ready_meal",
  pasta: "pasta",
  cake: "cake cake_mix dessert_mix baking_essentials custard_powder",
  diya: "agarbatti pooja_items candles_matches gas_lighter",
  sweets: "sweets chikki",
  juice: "juice coconut_water",
  spray:
    "detergent fabric_care dishwash floor_cleaner toilet_cleaner glass_cleaner disinfectant air_freshener insect_killer mosquito_repellent mop broom scrub_pad cleaning_cloth bucket toilet_other_brushes garbage_bags dustbin laundry_basket shoe_care",
  pump: "shampoo conditioner body_wash face_wash body_lotion hand_wash face_cream face_serum toner sunscreen hair_oil hair_serum hair_styling deodorant intimate_wash mouthwash antiseptic sanitizer talc toothpaste face_scrub face_pack lip_care beard_care hair_colour hair_removal shaving",
  soap: "soap bath_accessories",
  baby: "diapers baby_wipes baby_food baby_skin_care baby_bath baby_laundry",
  paw: "dog_food cat_food pet_treats pet_grooming",
  tea: "tea green_tea herbal_tea coffee",
  nuts: "almonds cashews walnuts peanuts pistachios raisins dates figs apricots dried_berries dry_fruits seeds sesame_seeds",
  breakfast: "cornflakes oats muesli breakfast_mix",
  battery: "batteries extension_board",
  bulb: "bulbs",
  icecream: "ice_cream",
};

export const TILE_FOR_KIND: Record<string, ArtName> = Object.fromEntries(
  (Object.entries(KINDS) as [ArtName, string][]).flatMap(([art, kinds]) => kinds.split(" ").map((k) => [k, art])),
);

export const TILE_FOR_CATEGORY: Record<Category, ArtName> = {
  fruits_vegetables: "veg",
  dairy: "milk",
  eggs_meat: "chicken",
  atta_rice_dal: "atta",
  masalas_spices: "spice",
  oils_ghee: "oil",
  breakfast: "breakfast",
  bakery: "bread",
  snacks: "chips",
  chocolates: "chocolate",
  beverages: "bottle",
  dry_fruits: "nuts",
  sauces_spreads: "jar",
  personal_care: "pump",
  cleaning_household: "spray",
  baby_care: "baby",
  pet_care: "paw",
  home_essentials: "battery",
};

export const tileName = (kind: string | undefined, category: Category): ArtName =>
  kind && Object.hasOwn(TILE_FOR_KIND, kind) ? TILE_FOR_KIND[kind] : TILE_FOR_CATEGORY[category];

/** A flat illustration standing in for a product photo. Decorative: the product name carries the meaning. */
export function Tile({ kind, category, size = 48, className }: { kind?: string; category: Category; size?: number; className?: string }) {
  const Art = ART[tileName(kind, category)];
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" focusable="false" className={className}>
      <Art />
    </svg>
  );
}
