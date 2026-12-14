# data/raw/bigbasket-products.csv

- **Dataset:** "BigBasket Products" by Chinmay Shanbhag, on Kaggle: https://www.kaggle.com/datasets/chinmayshanbhag/big-basket-products
- **Licence:** CC0: Public Domain (checked through Kaggle's API, 13 Dec 2026).
- **Version:** 1, "Initial release", 21 Aug 2022. 8,208 product rows; 2,709,656 bytes.
- **SHA-256:** `8305d0d882200e4ed03c1464ad4610ef9f694901b678b49b90b5fdab390b761d`
- **Columns:** ProductName, Brand, Price (MRP), DiscountPrice, Image_Url, Quantity, Category, SubCategory, Absolute_Url.

Jhola's catalogue (`data/grocery.csv`) was first built from this file in Nov 2026. `npm run catalog:import`
(`scripts/import-bigbasket.ts`) adds more of its rows, and records each one in
`data/catalog/import-ledger.json` (source row → product ID), so every imported product can be traced back to its row.
The image links point at BigBasket's own photos; Jhola doesn't use them.

## Hand-curated rows

`data/catalog/curated.csv` adds products for kinds this dataset has too few of: single whole spices (cloves,
cinnamon, star anise…), Asian sauces, baking basics and some vegetables, fruits and household items. Brands and pack
sizes are real products sold in India; prices are illustrative (December 2026), not quotes from any store. Loose
fruit and vegetables use the generic brand "Local Farm". Each curated row is recorded in the ledger as `curated:…`.
