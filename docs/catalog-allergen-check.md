# Allergen and diet spot-check of the new catalogue rows

**What:** a seeded random sample of 100 of the 171 food products added in the catalogue rebuild (BigBasket CC0 rows and hand-curated rows, ids p5023 and up), with the diet and `contains` tags the import gave them.
**Who checked:** Claude (the coding agent), against each product's name and what the product is, on 13 Dec 2026. Not a human label check; product labels weren't read.
**Rule being checked:** tags must err safe. An allergen may be over-marked (hiding a safe product from some carts), but a product must never miss one it can contain, and a diet tag (veg, vegan, Jain) must never be given to a product that breaks it.

## Result

| | Products |
|---|---|
| Sampled | 100 |
| Unsafe misses (an allergen it can contain left off, or a diet tag it breaks) | **2 possible, both fixed** (soy, below); 0 others |
| Over-marked allergens (safe direction) | 6 |
| Diet tags left off a product that qualifies (safe direction) | 3 |

**Fixed after the check:** a hot & sour soup mix and frozen chicken momos had no soy mark, though soy sauce is a usual ingredient of both. Their kinds (`instant_soup`, `momos`) now default to soy, which put the mark on all 8 products of those kinds. The Diet and Contains columns below are as sampled, before the fix.

**A limit this check found:** the catalogue tracks six allergens (`dairy, egg, gluten, nuts, peanut, soy`, in `lib/schema.ts`). Sesame isn't one of them, so sesame seeds and til chikki carry no sesame mark, and a sesame allergy can't be honoured. Adding it is a follow-up, not part of this rebuild.

## The sample

| Id | Brand | Name | Kind | Diet | Contains | Verdict |
|---|---|---|---|---|---|---|
| p5131 | Local Farm | Muskmelon | muskmelon | veg, vegan, jain | – | OK |
| p5305 | BB Royal | Dry Dates - Chuwara | dates | veg, jain | – | OK |
| p5143 | Bisleri | Club Soda | soda_water | veg, vegan, jain | – | OK |
| p5155 | Induben Khakhrawala | Methi Khakhra | khakhra | veg | gluten | OK |
| p5306 | BB Royal | Organic Red Chilli - Whole | dry_red_chilli | veg, vegan, jain, organic | – | OK |
| p5160 | Maganlal | Til Chikki | chikki | veg | peanut | Over-marked: til (sesame) chikki marked peanut. Safe direction. Sesame itself isn't a tracked allergen (see below). |
| p5107 | Local Farm | Baby Corn - Peeled | baby_corn | veg, vegan, jain | – | OK |
| p5255 | BB Popular | Black Pepper | black_pepper | veg, vegan, jain | – | OK |
| p5088 | Gits | Rasmalai Mix | dessert_mix | veg | dairy, gluten | OK |
| p5154 | Prasuma | Chicken Momos | momos | – | gluten | Possible miss: soy (soy sauce). Fixed. |
| p5110 | Local Farm | Zucchini - Green | zucchini | veg, vegan, jain | – | OK |
| p5037 | Catch | Cinnamon Sticks | cinnamon | veg, vegan, jain | – | OK |
| p5064 | 24 Mantra Organic | Poppy Seeds | poppy_seeds | veg, vegan, jain | – | OK |
| p5139 | Organic India | Tulsi Original Tea Bags | herbal_tea | veg, vegan | – | Under-tagged diet: not marked Jain though tulsi tea is Jain. Safe direction (hides it from a Jain cart). |
| p5719 | BB Royal | Organic - Turmeric Powder | turmeric | veg, vegan, jain, organic | – | OK |
| p5144 | Schweppes | Indian Tonic Water | soda_water | veg, vegan, jain | – | OK |
| p5564 | BB Popular | Mustard - Small | mustard | veg, vegan, jain | – | OK |
| p5142 | Schweppes | Soda Water | soda_water | veg, vegan, jain | – | OK |
| p5084 | Brown & Polson | Custard Powder - Vanilla | custard_powder | veg, vegan | – | OK |
| p5132 | Local Farm | Muskmelon - Cut | muskmelon | veg, vegan, jain | – | OK |
| p5023 | LG | Bandhani Hing | hing | veg, vegan | gluten | Correct: compounded hing is cut with wheat flour. |
| p5051 | Tata Sampann | Kalonji | kalonji | veg, vegan, jain | – | OK |
| p5044 | Organic Tattva | Ajwain Seeds | ajwain | veg, vegan, jain | – | OK |
| p5565 | BB Royal | Organic - Mustard | mustard | veg, vegan, jain, organic | – | OK |
| p5076 | Kissan | Tomato Puree | tomato_puree | veg, vegan, jain | – | OK |
| p5102 | Local Farm | Lettuce - Lollo Rosso | lettuce | veg, vegan, jain | – | OK |
| p5035 | 24 Mantra Organic | Cloves | cloves | veg, vegan, jain | – | OK |
| p5073 | Del Monte | Sliced Black Olives | olives_jalapenos | veg, vegan | – | OK |
| p5121 | Local Farm | Avocado - Imported | avocado | veg, vegan, jain | – | OK |
| p5123 | Local Farm | Avocado - Indian | avocado | veg, vegan, jain | – | OK |
| p5070 | Smith & Jones | Dark Soy Sauce | soy_sauce | veg, vegan | soy, gluten | OK |
| p5075 | Fragata | Pitted Green Olives | olives_jalapenos | veg, vegan | – | OK |
| p5385 | BB Royal | Fennel - Small | fennel | veg, vegan, jain | – | OK |
| p5046 | Tata Sampann | Star Anise | star_anise | veg, vegan, jain | – | OK |
| p5141 | Twinings | Pure Chamomile Tea Bags | herbal_tea | veg, vegan | – | Under-tagged diet: not marked Jain. Safe direction. |
| p5119 | Local Farm | Strawberry | strawberry | veg, vegan, jain | – | OK |
| p5689 | BB Royal | Tamarind - Deseeded | tamarind | veg, vegan, jain | – | OK |
| p5134 | Organic Tattva | Organic Quinoa | quinoa | veg, vegan, jain, organic | – | OK |
| p5066 | 24 Mantra Organic | Sesame Seeds | sesame_seeds | veg, vegan, jain | – | OK |
| p5147 | Amul | Kool Cafe - Strong | cold_coffee | veg | dairy | OK |
| p5081 | Bush | Rose Essence | baking_essence | veg, vegan | – | OK |
| p5099 | Local Farm | Red Pumpkin | pumpkin | veg, vegan, jain | – | OK |
| p5124 | Local Farm | Chikoo | chikoo | veg, vegan, jain | – | OK |
| p5053 | 24 Mantra Organic | Kalonji | kalonji | veg, vegan, jain | – | OK |
| p5074 | Del Monte | Jalapenos - Sliced | olives_jalapenos | veg, vegan | – | OK |
| p5056 | Catch | Amchur Powder | amchur | veg, vegan, jain | – | OK |
| p5077 | Dabur Hommade | Tomato Puree | tomato_puree | veg, vegan, jain | – | OK |
| p5052 | Organic Tattva | Kalonji Seeds | kalonji | veg, vegan, jain | – | OK |
| p5304 | BB Royal | Cumin - Whole | cumin | veg, vegan, jain | – | OK |
| p5118 | Local Farm | Strawberry | strawberry | veg, vegan, jain | – | OK |
| p5068 | Ching's Secret | Dark Soy Sauce | soy_sauce | veg, vegan | soy, gluten | OK |
| p5039 | 24 Mantra Organic | Cinnamon | cinnamon | veg, vegan, jain | – | OK |
| p5032 | Catch | Cloves - Whole | cloves | veg, vegan, jain | – | OK |
| p5028 | Catch | Bay Leaf - Whole | bay_leaf | veg, vegan, jain | – | OK |
| p5059 | Tata Sampann | Byadgi Red Chilli Whole | dry_red_chilli | veg, vegan, jain | – | OK |
| p5030 | 24 Mantra Organic | Bay Leaves | bay_leaf | veg, vegan, jain | – | OK |
| p5148 | Knorr | Classic Tomato Soup | instant_soup | veg | gluten, dairy | Over-marked: dairy marked on a soup mix without checking its label. Safe direction. |
| p5040 | Organic Tattva | Cinnamon Sticks | cinnamon | veg, vegan, jain | – | OK |
| p5138 | Tata Sampann | Lobia | lobia | veg, vegan, jain | – | OK |
| p5156 | Induben Khakhrawala | Jeera Khakhra | khakhra | veg | gluten | OK |
| p5054 | Everest | Amchur Powder | amchur | veg, vegan, jain | – | OK |
| p5091 | Local Farm | Radish - White | radish | veg, vegan | – | OK |
| p5162 | Modern | Pizza Base | pizza_base | veg | gluten, dairy | Over-marked: dairy on pizza bases (some contain milk solids, some don't). Safe direction. |
| p5095 | Local Farm | Sweet Potato | sweet_potato | veg, vegan | – | OK |
| p5137 | Organic Tattva | Black Eyed Beans | lobia | veg, vegan, jain | – | OK |
| p5045 | Catch | Star Anise | star_anise | veg, vegan, jain | – | OK |
| p5293 | BB Popular | Cardamom Green | cardamom | veg, vegan, jain | – | OK |
| p5101 | Local Farm | Lettuce - Romaine | lettuce | veg, vegan, jain | – | OK |
| p5092 | Local Farm | Radish - Red | radish | veg, vegan | – | OK |
| p5111 | Local Farm | Zucchini - Yellow | zucchini | veg, vegan, jain | – | OK |
| p5135 | 24 Mantra Organic | Quinoa | quinoa | veg, vegan, jain | – | OK |
| p5038 | Tata Sampann | Cinnamon | cinnamon | veg, vegan, jain | – | OK |
| p5062 | Pro Nature | Organic Poppy Seeds | poppy_seeds | veg, vegan, jain, organic | – | OK |
| p5026 | MDH | Compounded Hing | hing | veg, vegan | gluten | Correct: compounded hing is cut with wheat flour. |
| p5163 | Harvest Gold | Pizza Base | pizza_base | veg | gluten, dairy | Over-marked: dairy, as above. |
| p5563 | BB Royal | Mustard - Small | mustard | veg, vegan, jain | – | OK |
| p5128 | Local Farm | Litchi | litchi | veg, vegan, jain | – | OK |
| p5049 | 24 Mantra Organic | Methi Seeds | fenugreek_seeds | veg, vegan, jain | – | OK |
| p5103 | Local Farm | Moong Sprouts | sprouts | veg, vegan | – | OK |
| p5303 | BB Royal | Cumin - Whole | cumin | veg, vegan, jain | – | OK |
| p5151 | Ching's Secret | Hot & Sour Veg Soup | instant_soup | veg | gluten, dairy | Possible miss: soy (soy sauce). Fixed. Dairy over-marked. |
| p5120 | Local Farm | Strawberry - Mahabaleshwar | strawberry | veg, vegan, jain | – | OK |
| p5058 | Organic Tattva | Kashmiri Red Chilli Whole | dry_red_chilli | veg, vegan, jain | – | OK |
| p5047 | Organic Tattva | Star Anise | star_anise | veg, vegan, jain | – | OK |
| p5125 | Local Farm | Chikoo | chikoo | veg, vegan, jain | – | OK |
| p5089 | Weikfield | Corn Flour | cornflour | veg, vegan, jain | – | OK |
| p5605 | BB Royal | Aval - Flattened & Beaten Rice | poha | veg, vegan, jain | – | OK |
| p5467 | Teamonk | Ayurveda Mix Triphala Herbal Tea | herbal_tea | veg, vegan | – | Under-tagged diet: not marked Jain. Safe direction. |
| p5129 | Local Farm | Litchi - Shahi | litchi | veg, vegan, jain | – | OK |
| p5116 | Local Farm | Raw Mango | raw_mango | veg, vegan, jain | – | OK |
| p5133 | True Elements | White Quinoa | quinoa | veg, vegan, jain | – | OK |
| p5157 | Tasties | Whole Wheat Khakhra - Masala | khakhra | veg | gluten | OK |
| p5106 | Local Farm | Baby Corn - Peeled | baby_corn | veg, vegan, jain | – | OK |
| p5115 | Local Farm | Raw Mango | raw_mango | veg, vegan, jain | – | OK |
| p5098 | Local Farm | Yellow Pumpkin - Cut | pumpkin | veg, vegan, jain | – | OK |
| p5048 | Tata Sampann | Methi Seeds | fenugreek_seeds | veg, vegan, jain | – | OK |
| p5161 | English Oven | Pizza Base - 2 pcs | pizza_base | veg | gluten, dairy | Over-marked: dairy, as above. |
| p5569 | BB Royal | Mustard - Big | mustard | veg, vegan, jain | – | OK |
| p5097 | Local Farm | Drumstick | drumstick | veg, vegan, jain | – | OK |
| p5027 | Catch | Hing Powder | hing | veg, vegan | gluten | Correct: compounded hing is cut with wheat flour. |
