/**
 * The kinds of product Jhola plans with, beyond the ones data/grocery.csv already had in Nov 2026.
 *
 * Three tables, used by scripts/catalog/bigbasket.ts (the importer):
 * - NEW_KINDS: each new kind's category, the words shoppers use for it, and for food the diet tags and
 *   allergens every product of the kind starts with. Allergen defaults err safe: a kind that often contains
 *   something is marked as containing it, so a "no dairy" or "nut allergy" cart never relies on a guess.
 * - REFINE: broad kinds split into precise ones. "whole_spices" held cardamom, bay leaves and tamarind, so
 *   a biryani's "bay leaf" need could be filled by tamarind; now each is its own kind. A product that matches
 *   no rule stays in the broad kind.
 * - BB_RULES: which BigBasket sub-categories are imported, and into which kind (first match wins; a row that
 *   matches no rule and has no fallback is skipped).
 */
import type { Category, Contains } from "../../lib/schema";

type Diet = "veg" | "vegan" | "jain";
export type KindInfo = { category: Category; terms: string[]; diet?: Diet[]; contains?: Contains[] };

const VVJ: Diet[] = ["veg", "vegan", "jain"];
const VV: Diet[] = ["veg", "vegan"];

export const NEW_KINDS: Record<string, KindInfo> = {
  // Single spices (split from whole_spices and spice_powder).
  cardamom: { category: "masalas_spices", terms: ["elaichi", "green cardamom", "ilaichi"], diet: VVJ },
  cloves: { category: "masalas_spices", terms: ["laung", "lavang", "clove"], diet: VVJ },
  cinnamon: { category: "masalas_spices", terms: ["dalchini", "cinnamon stick"], diet: VVJ },
  black_pepper: { category: "masalas_spices", terms: ["kali mirch", "pepper", "peppercorn"], diet: VVJ },
  bay_leaf: { category: "masalas_spices", terms: ["tej patta", "tejpatta", "bay leaves"], diet: VVJ },
  ajwain: { category: "masalas_spices", terms: ["carom seeds", "omam", "ajwain seeds"], diet: VVJ },
  fennel: { category: "masalas_spices", terms: ["saunf", "fennel seeds", "variyali"], diet: VVJ },
  fenugreek_seeds: { category: "masalas_spices", terms: ["methi dana", "methi seeds"], diet: VVJ },
  // Compounded hing is cut with wheat flour.
  hing: { category: "masalas_spices", terms: ["asafoetida", "heeng", "perungayam"], diet: VV, contains: ["gluten"] },
  star_anise: { category: "masalas_spices", terms: ["chakri phool", "badiyan"], diet: VVJ },
  dry_red_chilli: { category: "masalas_spices", terms: ["sukhi lal mirch", "whole red chilli", "byadgi", "kashmiri chilli"], diet: VVJ },
  kalonji: { category: "masalas_spices", terms: ["nigella seeds", "onion seeds", "kala jeera"], diet: VVJ },
  tamarind: { category: "masalas_spices", terms: ["imli", "puli"], diet: VVJ },
  amchur: { category: "masalas_spices", terms: ["dry mango powder", "amchoor"], diet: VVJ },
  coriander_seeds: { category: "masalas_spices", terms: ["sabut dhania", "whole coriander", "dhaniya seeds"], diet: VVJ },
  dry_ginger: { category: "masalas_spices", terms: ["saunth", "sonth", "sukku"], diet: VV },
  poppy_seeds: { category: "masalas_spices", terms: ["khus khus", "khas khas", "posto"], diet: VVJ },
  sesame_seeds: { category: "masalas_spices", terms: ["til", "white sesame", "ellu"], diet: VVJ },
  // Sauces (split from sauce and dips_dressings).
  pasta_sauce: { category: "sauces_spreads", terms: ["arrabbiata", "marinara", "alfredo sauce", "pizza pasta sauce"], diet: ["veg"] }, // cheese, cream, alfredo and pesto are caught by name
  chilli_sauce: { category: "sauces_spreads", terms: ["hot sauce", "red chilli sauce", "green chilli sauce", "sriracha"], diet: VV, contains: ["soy", "gluten"] },
  soy_sauce: { category: "sauces_spreads", terms: ["soya sauce", "dark soy sauce", "light soy sauce"], diet: VV, contains: ["soy", "gluten"] },
  schezwan_sauce: { category: "sauces_spreads", terms: ["schezwan chutney", "szechuan sauce"], diet: VV, contains: ["soy", "gluten"] },
  pizza_sauce: { category: "sauces_spreads", terms: ["pizza topping sauce"], diet: ["veg"], contains: ["dairy"] },
  olives_jalapenos: { category: "sauces_spreads", terms: ["olives", "black olives", "jalapenos", "gherkins", "pickled jalapeno"], diet: VV },
  tomato_puree: { category: "sauces_spreads", terms: ["tomato paste", "passata"], diet: VVJ },
  // Baking (split from baking_essentials).
  cake_mix: { category: "bakery", terms: ["cake premix", "brownie mix", "pancake mix"], diet: ["veg"], contains: ["gluten", "dairy"] },
  baking_essence: { category: "bakery", terms: ["vanilla essence", "food essence", "flavouring essence"], diet: VV },
  cocoa_powder: { category: "bakery", terms: ["cocoa", "drinking chocolate", "baking cocoa"], diet: VVJ }, // pure cocoa; "drinking chocolate" names get dairy by keyword
  // Vegetables and herbs (split from leafy_vegetables, root_vegetables and gourd).
  methi_leaves: { category: "fruits_vegetables", terms: ["methi", "fenugreek leaves", "fresh methi"], diet: VVJ },
  dill_leaves: { category: "fruits_vegetables", terms: ["suva", "shepu", "sabbasige"], diet: VVJ },
  amaranth_leaves: { category: "fruits_vegetables", terms: ["chaulai", "rajgira leaves", "dantu"], diet: VVJ },
  lettuce: { category: "fruits_vegetables", terms: ["iceberg", "salad leaves", "lettuce leaves"], diet: VVJ },
  radish: { category: "fruits_vegetables", terms: ["mooli", "mullangi"], diet: VV },
  colocasia: { category: "fruits_vegetables", terms: ["arbi", "taro", "arvi"], diet: VV },
  sweet_potato: { category: "fruits_vegetables", terms: ["shakarkandi", "genasu"], diet: VV },
  drumstick: { category: "fruits_vegetables", terms: ["sahjan", "moringa", "murungakkai"], diet: VVJ },
  pumpkin: { category: "fruits_vegetables", terms: ["kaddu", "kashiphal", "red pumpkin"], diet: VVJ },
  // Dry fruits (split from dry_fruits).
  figs: { category: "dry_fruits", terms: ["anjeer", "dried figs", "anjir"], diet: VVJ },
  dried_berries: { category: "dry_fruits", terms: ["cranberries", "blueberries", "dried cranberry", "black currant"], diet: VVJ },
  apricots: { category: "dry_fruits", terms: ["khubani", "dried apricot"], diet: VVJ },
  // Grains.
  quinoa: { category: "atta_rice_dal", terms: ["quinoa seeds", "white quinoa"], diet: VVJ },
  murmura: { category: "atta_rice_dal", terms: ["puffed rice", "kurmura", "mandakki", "pori"], diet: VVJ },
  lobia: { category: "atta_rice_dal", terms: ["black eyed peas", "cowpea", "chawli", "rongi"], diet: VVJ },
  // Drinks.
  herbal_tea: { category: "beverages", terms: ["chamomile", "tulsi tea", "hibiscus tea", "herbal infusion", "lemongrass tea"], diet: VV },

  // Personal care.
  sunscreen: { category: "personal_care", terms: ["sunblock", "spf", "sun cream"] },
  face_serum: { category: "personal_care", terms: ["serum", "vitamin c serum", "niacinamide"] },
  toner: { category: "personal_care", terms: ["rose water", "face toner", "gulab jal"] },
  face_pack: { category: "personal_care", terms: ["face mask", "sheet mask", "peel off", "multani mitti"] },
  face_scrub: { category: "personal_care", terms: ["scrub", "exfoliator"] },
  petroleum_jelly: { category: "personal_care", terms: ["vaseline", "jelly"] },
  hair_serum: { category: "personal_care", terms: ["serum for hair", "frizz serum"] },
  hair_styling: { category: "personal_care", terms: ["hair gel", "hair wax", "hair cream", "hair spray"] },
  hair_colour: { category: "personal_care", terms: ["hair dye", "henna", "mehendi", "hair color"] },
  hair_removal: { category: "personal_care", terms: ["wax strips", "hair removal cream", "veet"] },
  razor: { category: "personal_care", terms: ["razor blades", "shaving razor", "cartridge", "blade"] },
  beard_care: { category: "personal_care", terms: ["beard oil", "beard wash", "moustache wax"] },
  intimate_wash: { category: "personal_care", terms: ["intimate hygiene", "v wash"] },
  tampons: { category: "personal_care", terms: ["tampon"] },
  adult_diapers: { category: "personal_care", terms: ["adult diaper", "incontinence pads"] },
  first_aid: { category: "personal_care", terms: ["bandage", "band aid", "plaster", "crepe bandage", "cotton roll"] },
  protective_mask: { category: "personal_care", terms: ["face mask", "n95", "surgical mask", "gloves"] },
  bath_accessories: { category: "personal_care", terms: ["loofah", "bath sponge", "shower cap"] },
  // Baby.
  baby_powder: { category: "baby_care", terms: ["baby talc"] },
  baby_laundry: { category: "baby_care", terms: ["baby detergent", "baby fabric wash"] },
  // Household.
  dustbin: { category: "cleaning_household", terms: ["bin", "trash can", "kachra dabba", "waste bin"] },
  hangers_clips: { category: "cleaning_household", terms: ["cloth hangers", "cloth clips", "pegs", "clothes line", "rope"] },
  laundry_basket: { category: "cleaning_household", terms: ["storage basket", "laundry bag"] },
  party_supplies: { category: "cleaning_household", terms: ["balloons", "birthday candles", "party caps", "party decorations"] },
  pooja_items: { category: "cleaning_household", terms: ["camphor", "kapoor", "diya", "cotton wicks", "pooja oil", "kumkum"] },
  shoe_care: { category: "cleaning_household", terms: ["shoe polish", "shoe brush", "cherry blossom"] },
  // Home essentials (new category).
  batteries: { category: "home_essentials", terms: ["battery", "aa batteries", "aaa batteries", "cell"] },
  bulbs: { category: "home_essentials", terms: ["led bulb", "bulb", "tube light", "cfl"] },
  storage_containers: { category: "home_essentials", terms: ["containers", "dabba", "jar", "kitchen storage", "airtight container"] },
  lunch_box: { category: "home_essentials", terms: ["tiffin", "tiffin box", "lunch box"] },
  water_bottle: { category: "home_essentials", terms: ["bottle", "fridge bottle", "sipper"] },
  flask: { category: "home_essentials", terms: ["thermos", "vacuum flask", "hot flask"] },
  kitchen_tools: { category: "home_essentials", terms: ["ladle", "spatula", "peeler", "knife", "grater", "strainer", "chopper", "tongs"] },
  hooks_holders: { category: "home_essentials", terms: ["wall hooks", "racks", "holder", "stand"] },
  stationery: { category: "home_essentials", terms: ["pen", "pencil", "notebook", "eraser", "sharpener", "glue", "tape", "scissors", "crayons"] },
  // Pets.
  pet_treats: { category: "pet_care", terms: ["dog treats", "cat treats", "dog biscuits", "chew sticks"] },
  pet_grooming: { category: "pet_care", terms: ["pet shampoo", "dog shampoo", "tick and flea", "pet wipes"] },
  cat_litter: { category: "pet_care", terms: ["litter", "cat sand"] },
  // Added with the hand-curated rows (data/catalog/curated.csv).
  custard_powder: { category: "bakery", terms: ["custard", "custard mix"], diet: VV },
  dessert_mix: { category: "bakery", terms: ["gulab jamun mix", "rasmalai mix", "instant dessert mix"], diet: ["veg"], contains: ["dairy", "gluten"] },
  cornflour: { category: "bakery", terms: ["corn flour", "cornstarch", "corn starch"], diet: VVJ },
  sprouts: { category: "fruits_vegetables", terms: ["moong sprouts", "mixed sprouts", "ankurit"], diet: VV },
  baby_corn: { category: "fruits_vegetables", terms: ["babycorn", "young corn"], diet: VVJ },
  zucchini: { category: "fruits_vegetables", terms: ["courgette", "green zucchini"], diet: VVJ },
  raw_banana: { category: "fruits_vegetables", terms: ["kacha kela", "plantain", "vazhakkai", "green banana"], diet: VV },
  raw_mango: { category: "fruits_vegetables", terms: ["kairi", "kachi kairi", "green mango", "mangai"], diet: VVJ },
  strawberry: { category: "fruits_vegetables", terms: ["strawberries"], diet: VVJ },
  avocado: { category: "fruits_vegetables", terms: ["butter fruit", "avocados"], diet: VVJ },
  chikoo: { category: "fruits_vegetables", terms: ["sapota", "chiku", "sapodilla"], diet: VVJ },
  litchi: { category: "fruits_vegetables", terms: ["lychee", "lichi"], diet: VVJ },
  muskmelon: { category: "fruits_vegetables", terms: ["kharbuja", "cantaloupe", "melon"], diet: VVJ },
  soda_water: { category: "beverages", terms: ["soda", "club soda", "tonic water", "sparkling water"], diet: VVJ },
  cold_coffee: { category: "beverages", terms: ["iced coffee", "coffee drink", "ready to drink coffee"], diet: ["veg"], contains: ["dairy"] },
  instant_soup: { category: "snacks", terms: ["soup", "soup packet", "tomato soup", "sweet corn soup"], diet: ["veg"], contains: ["gluten", "dairy", "soy"] },
  momos: { category: "snacks", terms: ["frozen momos", "dumplings", "dimsum"], diet: ["veg"], contains: ["gluten", "soy"] },
  khakhra: { category: "snacks", terms: ["khakra", "methi khakhra"], diet: ["veg"], contains: ["gluten"] },
  chikki: { category: "snacks", terms: ["gajak", "peanut chikki", "til chikki"], diet: ["veg"], contains: ["peanut"] },
  pizza_base: { category: "bakery", terms: ["pizza bread", "pizza crust"], diet: ["veg"], contains: ["gluten", "dairy"] },
  cold_cuts: { category: "eggs_meat", terms: ["salami", "sausages", "chicken salami", "cold cut"] },
  insect_killer: { category: "cleaning_household", terms: ["cockroach spray", "hit", "insect spray", "lakshman rekha", "pest control"] },
  kitchen_towel: { category: "cleaning_household", terms: ["paper towel", "kitchen roll", "kitchen tissue"] },
  wet_wipes: { category: "personal_care", terms: ["wipes", "antiseptic wipes", "refreshing wipes"] },
  comb_brush: { category: "personal_care", terms: ["comb", "hair brush", "kanghi"] },
  nail_cutter: { category: "personal_care", terms: ["nail clipper", "nail trimmer"] },
  gas_lighter: { category: "home_essentials", terms: ["lighter", "kitchen lighter", "stove lighter"] },
  extension_board: { category: "home_essentials", terms: ["extension cord", "spike guard", "multi plug", "power strip"] },
};

/** Broad kinds split into precise ones, first match wins. Products that match nothing stay where they are. */
export const REFINE: Record<string, [RegExp, string][]> = {
  whole_spices: [
    [/cardamom|elaichi/i, "cardamom"],
    [/\bclove|laung/i, "cloves"],
    [/cinnamon|dalchini/i, "cinnamon"],
    [/pepper|kali mirch/i, "black_pepper"],
    [/bay lea|tej ?patta/i, "bay_leaf"],
    [/ajwain|carom/i, "ajwain"],
    [/fennel|saunf/i, "fennel"],
    [/fenugreek|methi/i, "fenugreek_seeds"],
    [/star anise/i, "star_anise"],
    [/red chill|byadgi|kashmiri|guntur/i, "dry_red_chilli"],
    [/kalonji|nigella/i, "kalonji"],
    [/tamarind|imli/i, "tamarind"],
    [/coriander|dhania/i, "coriander_seeds"],
    [/poppy|khus/i, "poppy_seeds"],
    [/sesame|\btil\b/i, "sesame_seeds"],
  ],
  spice_powder: [
    [/amchur|amchoor|mango powder/i, "amchur"],
    [/dry ginger|saunth|sonth/i, "dry_ginger"],
    [/pepper/i, "black_pepper"],
    [/hing|asafoetida/i, "hing"],
    [/cinnamon/i, "cinnamon"],
    [/cardamom/i, "cardamom"],
  ],
  sauce: [
    [/soy|soya/i, "soy_sauce"],
    [/schezwan|szechuan/i, "schezwan_sauce"],
    [/pizza/i, "pizza_sauce"],
    [/pasta|arrabbiata|marinara|alfredo|pesto|napoletana/i, "pasta_sauce"],
    [/chill?i|sriracha|hot sauce|peri peri|piri piri/i, "chilli_sauce"],
  ],
  dips_dressings: [[/olive|jalapeno|gherkin|caper|paprika/i, "olives_jalapenos"]],
  baking_essentials: [
    [/cake|brownie|pancake|muffin|cookie mix|dough mix/i, "cake_mix"],
    [/essence|extract|flavou?ring/i, "baking_essence"],
    [/cocoa/i, "cocoa_powder"],
    [/custard/i, "custard_powder"],
    [/gulab jamun|rasmalai|rasgulla mix|kheer mix|halwa mix/i, "dessert_mix"],
    [/corn ?flour|corn ?starch/i, "cornflour"],
  ],
  frozen_snacks: [[/momo|dim ?sum|dumpling/i, "momos"]],
  leafy_vegetables: [
    [/methi|fenugreek/i, "methi_leaves"],
    [/\bdill\b|suva|shepu/i, "dill_leaves"],
    [/amaranth|chaulai|dantu/i, "amaranth_leaves"],
    [/lettuce|iceberg|romaine/i, "lettuce"],
  ],
  root_vegetables: [
    [/radish|mooli/i, "radish"],
    [/colocasia|arbi|taro/i, "colocasia"],
    [/sweet potato|shakarkandi/i, "sweet_potato"],
  ],
  gourd: [
    [/drumstick|moringa/i, "drumstick"],
    [/pumpkin/i, "pumpkin"],
  ],
  dry_fruits: [
    [/anjeer|anjir|\bfigs?\b/i, "figs"],
    [/cranberr|blueberr|currant|berries/i, "dried_berries"],
    [/apricot/i, "apricots"],
  ],
  pulses: [[/cowpea|black eye|lobia|chawli/i, "lobia"]],
  millets: [[/quinoa/i, "quinoa"]],
  tea: [[/chamomile|hibiscus|herbal|tulsi|lemongrass|infusion|peppermint/i, "herbal_tea"]],
  face_cream: [
    [/sunscreen|sun ?screen|sunblock|\bspf\b/i, "sunscreen"],
    [/serum/i, "face_serum"],
  ],
};

/**
 * BigBasket sub-categories imported, and how their rows become kinds. `fallback` is the kind for a row no
 * rule matches (null: skip it). Existing kinds keep their own names. Food sub-categories not listed are
 * already in the catalogue or left out (perfume, medicine, supplements, makeup, cookware, gift sets).
 */
export const BB_RULES: { subs: string[]; rules: [RegExp, string][]; fallback: string | null }[] = [
  // ----- Personal care -----
  { subs: ["Bathing Bars & Soaps"], rules: [], fallback: "soap" },
  { subs: ["Shower Gel & Body Wash", "Bath & Shower"], rules: [[/soap|bar\b/i, "soap"], [/loofah|sponge/i, "bath_accessories"]], fallback: "body_wash" },
  { subs: ["Bathing Accessories"], rules: [[/loofah|sponge|scrubber|shower cap|bath brush/i, "bath_accessories"]], fallback: null },
  {
    subs: ["Face Care", "Face & Body"],
    rules: [
      [/face ?wash|cleanser|micellar|cleansing/i, "face_wash"],
      [/sunscreen|sun ?screen|sunblock|\bspf\b/i, "sunscreen"],
      [/toner|rose water|gulab jal/i, "toner"],
      [/serum/i, "face_serum"],
      [/scrub|exfoliat/i, "face_scrub"],
      [/mask|peel|face pack|multani/i, "face_pack"],
      [/petroleum jelly|vaseline/i, "petroleum_jelly"],
      [/body lotion|body milk|body butter/i, "body_lotion"],
      [/lip/i, "lip_care"],
      [/face cream|moisturi[sz]|day cream|night cream|cold cream|\bcream\b|lotion|\bgel\b/i, "face_cream"],
    ],
    fallback: null,
  },
  { subs: ["Body Care"], rules: [[/petroleum jelly|vaseline/i, "petroleum_jelly"], [/lotion|body milk|body butter|moistur|cream/i, "body_lotion"], [/talc|powder/i, "talc"]], fallback: null },
  { subs: ["Body Scrubs & Exfoliants"], rules: [], fallback: "face_scrub" },
  { subs: ["Cotton & Ear Buds"], rules: [], fallback: "cotton_ear_buds" },
  { subs: ["Shampoo & Conditioner"], rules: [[/^(?!.*shampoo).*conditioner/i, "conditioner"]], fallback: "shampoo" },
  { subs: ["Hair Oil & Serum"], rules: [[/serum/i, "hair_serum"]], fallback: "hair_oil" },
  { subs: ["Hair Care & Styling", "Hair Styling", "Hair & Scalp Treatment"], rules: [[/serum/i, "hair_serum"], [/gel|wax|spray|pomade|styling cream|hair cream/i, "hair_styling"], [/oil/i, "hair_oil"], [/shampoo/i, "shampoo"], [/conditioner/i, "conditioner"]], fallback: null },
  { subs: ["Hair Color"], rules: [], fallback: "hair_colour" },
  { subs: ["Hair Removal"], rules: [[/razor|blade/i, "razor"]], fallback: "hair_removal" },
  { subs: ["Shaving Care"], rules: [[/razor|blade|cartridge/i, "razor"], [/after ?shave|shaving|foam|gel|cream|brush/i, "shaving"]], fallback: null },
  { subs: ["Moustache & Beard Care"], rules: [], fallback: "beard_care" },
  { subs: ["Men's Deodorants", "Women's Deodorants", "Body Sprays & Mists"], rules: [], fallback: "deodorant" },
  { subs: ["Hand Wash & Sanitizers"], rules: [[/sanitiz/i, "sanitizer"]], fallback: "hand_wash" },
  { subs: ["Intimate Wash & Care"], rules: [], fallback: "intimate_wash" },
  { subs: ["Lip Care"], rules: [], fallback: "lip_care" },
  { subs: ["Mouthwash"], rules: [], fallback: "mouthwash" },
  { subs: ["Toothpaste"], rules: [], fallback: "toothpaste" },
  { subs: ["Toothbrush"], rules: [[/electric|sonic|rechargeable|battery/i, "__skip"]], fallback: "toothbrush" },
  { subs: ["Talc"], rules: [], fallback: "talc" },
  { subs: ["Sanitary Napkins"], rules: [], fallback: "sanitary_pads" },
  { subs: ["Tampons & Menstrual Cups"], rules: [[/cup/i, "menstrual_cups"]], fallback: "tampons" },
  { subs: ["Adult Diapers"], rules: [], fallback: "adult_diapers" },
  { subs: ["Antiseptics & Bandages"], rules: [[/dettol|savlon|antiseptic liquid/i, "antiseptic"]], fallback: "first_aid" },
  { subs: ["Face Masks & Safety Gears"], rules: [], fallback: "protective_mask" },
  // ----- Baby -----
  { subs: ["Diapers"], rules: [], fallback: "diapers" },
  { subs: ["Baby Wipes"], rules: [], fallback: "baby_wipes" },
  { subs: ["Baby Bath", "Baby Oil & Shampoo"], rules: [[/oil|lotion|cream/i, "baby_skin_care"]], fallback: "baby_bath" },
  { subs: ["Baby Creams & Lotions"], rules: [], fallback: "baby_skin_care" },
  { subs: ["Baby Powder"], rules: [], fallback: "baby_powder" },
  { subs: ["Baby Laundry"], rules: [], fallback: "baby_laundry" },
  // ----- Cleaning and household -----
  { subs: ["Detergent Powder, Liquid"], rules: [], fallback: "detergent" },
  { subs: ["Dishwash Liquids & Pastes", "Dishwash Bars & Powders"], rules: [], fallback: "dishwash" },
  { subs: ["Toilet Cleaners"], rules: [], fallback: "toilet_cleaner" },
  { subs: ["Floor & Other Cleaners", "Kitchen, Glass & Drain"], rules: [[/glass/i, "glass_cleaner"]], fallback: "floor_cleaner" },
  { subs: ["Disinfectant Spray & Cleaners"], rules: [], fallback: "disinfectant" },
  { subs: ["Fabric Pre, Post Wash"], rules: [], fallback: "fabric_care" },
  { subs: ["Utensil Scrub-Pad, Glove"], rules: [], fallback: "scrub_pad" },
  { subs: ["Aluminium Foil, Clingwrap"], rules: [], fallback: "foil_wrap" },
  { subs: ["Paper Napkin, Tissue Box"], rules: [[/kitchen towel|kitchen roll/i, "kitchen_towel"]], fallback: "tissues" },
  { subs: ["Toilet Paper"], rules: [], fallback: "toilet_paper" },
  { subs: ["Mosquito Repellent"], rules: [], fallback: "mosquito_repellent" },
  { subs: ["Agarbatti, Incense Sticks"], rules: [], fallback: "agarbatti" },
  { subs: ["Candles & Match Box"], rules: [], fallback: "candles_matches" },
  { subs: ["Air Freshener"], rules: [], fallback: "air_freshener" },
  { subs: ["Disposable Cups & Plates"], rules: [], fallback: "disposable_cups_plates" },
  { subs: ["Brooms & Dust Pans"], rules: [], fallback: "broom" },
  { subs: ["Buckets & Mugs"], rules: [], fallback: "bucket" },
  { subs: ["Dust Cloth & Wipes"], rules: [], fallback: "cleaning_cloth" },
  { subs: ["Mops, Wipers"], rules: [], fallback: "mop" },
  { subs: ["Toilet & Other Brushes"], rules: [], fallback: "toilet_other_brushes" },
  { subs: ["Dustbins"], rules: [], fallback: "dustbin" },
  { subs: ["Hangers, Clips & Rope"], rules: [], fallback: "hangers_clips" },
  { subs: ["Laundry, Storage Baskets"], rules: [], fallback: "laundry_basket" },
  { subs: ["Caps, Balloons & Candles"], rules: [], fallback: "party_supplies" },
  { subs: ["Other Pooja Needs", "Lamp & Lamp Oil"], rules: [], fallback: "pooja_items" },
  { subs: ["Shoe Polish", "Shoe Shiners & Brushes"], rules: [], fallback: "shoe_care" },
  { subs: ["Notebooks, Files, Folders", "Erasers & Sharpeners", "Exam Pads & Pencil Box", "Scissor, Glue & Tape", "Colours & Crayons"], rules: [], fallback: "stationery" },
  // ----- Home essentials -----
  { subs: ["Battery & Electrical"], rules: [[/batter|\bcell\b/i, "batteries"], [/bulb|led|lamp/i, "bulbs"]], fallback: null },
  { subs: ["CFL & Led Bulbs"], rules: [], fallback: "bulbs" },
  { subs: ["Containers Sets", "Steel Storage Containers"], rules: [], fallback: "storage_containers" },
  { subs: ["Lunch Boxes", "Steel Lunch Boxes"], rules: [], fallback: "lunch_box" },
  { subs: ["Water & Fridge Bottles"], rules: [], fallback: "water_bottle" },
  { subs: ["Vacuum Flask"], rules: [], fallback: "flask" },
  { subs: ["Kitchen Tools & Other Accessories", "Strainer, Ladle, Spatula", "Choppers & Graters", "Knives & Peelers"], rules: [], fallback: "kitchen_tools" },
  { subs: ["Racks & Holders", "Wall Hooks & Hangers"], rules: [], fallback: "hooks_holders" },
  // ----- Pets -----
  { subs: ["Pet Meals & Treats"], rules: [[/treat|biscuit|chew|stick|jerky|bone/i, "pet_treats"], [/\bcats?\b|kitten|feline/i, "cat_food"]], fallback: "dog_food" },
  { subs: ["Pet Cleaning & Grooming"], rules: [[/litter/i, "cat_litter"], [/shampoo|conditioner|wipes|spray|powder|comb|brush|tick|flea|soap/i, "pet_grooming"]], fallback: null },
  // ----- Food: only where it adds precise kinds or depth; tags come from the kind (see bigbasket.ts) -----
  {
    subs: ["Whole Spices", "Organic Masalas & Spices", "Powdered Spices"],
    rules: [
      ...REFINE.whole_spices,
      ...REFINE.spice_powder,
      [/turmeric|haldi/i, "turmeric"],
      [/chill?i powder|mirch powder|deggi/i, "chilli_powder"],
      [/coriander powder|dhania powder/i, "coriander_powder"],
      [/cumin|jeera/i, "cumin"],
      [/mustard|rai\b/i, "mustard"],
      [/garam masala/i, "garam_masala"],
    ],
    fallback: null,
  },
  { subs: ["Herbs & Seasoning", "Herbs, Seasonings & Rubs"], rules: [[/oregano|basil|thyme|rosemary|parsley|chilli flakes|seasoning|herbs/i, "herbs_seasoning"]], fallback: null },
  { subs: ["Thai & Asian Sauces", "Chilli & Soya Sauce", "Tomato Ketchup & Sauces"], rules: [[/fish|oyster|prawn|shrimp/i, "__skip"], [/ketchup/i, "ketchup"], ...REFINE.sauce], fallback: null },
  { subs: ["Olive, Jalapeno, Gherkin"], rules: [], fallback: "olives_jalapenos" },
  { subs: ["Quinoa & Grains"], rules: [[/quinoa/i, "quinoa"]], fallback: null },
  { subs: ["Poha, Sabudana & Murmura"], rules: [[/murmura|puffed rice|kurmura|mandakki|pori\b/i, "murmura"], [/sabudana|sago/i, "sabudana"], [/poha|avalakki|aval\b/i, "poha"]], fallback: null },
  { subs: ["Other Dry Fruits", "Dry Fruits & Berries", "Organic Dry Fruits"], rules: [...REFINE.dry_fruits, [/walnut|akhrot/i, "walnuts"], [/pista/i, "pistachios"], [/dates|khajur/i, "dates"]], fallback: null },
  { subs: ["Gourmet Tea & Tea Bags", "Exotic & Flavoured Tea", "Tea Bags"], rules: [[/green tea/i, "green_tea"], ...REFINE.tea], fallback: null },
  { subs: ["Flours & Pre-Mixes", "Home Baking", "Dessert Mixes", "Cooking Chocolate, Cocoa"], rules: [...REFINE.baking_essentials, [/yeast|baking (powder|soda)/i, "baking_essentials"]], fallback: null },
  { subs: ["Cooking Pastes"], rules: [[/ginger.*garlic|garlic.*ginger/i, "ginger_garlic_paste"], [/tamarind|imli/i, "tamarind"], [/tomato/i, "tomato_puree"]], fallback: null },
  { subs: ["Tomatoes & Vegetables"], rules: [[/tomato/i, "tomato_puree"]], fallback: null },
  { subs: ["Beans & Pulses", "Urad & Other Dals", "Organic Dals & Pulses"], rules: [[/cowpea|black eye|lobia|chawli/i, "lobia"]], fallback: null },
];
