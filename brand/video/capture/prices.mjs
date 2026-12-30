/**
 * Picks the opening's prices from `data/snapshots`, worked out by the site's own code, and writes `src/data/pile.json`:
 * what a single 1kg tub of creatine costs in stock, each brand at its cheapest, then the cheapest way to 1kg.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { buildCatalogue } from "../../../src/lib/catalogue/catalogue.ts";
import { listRows, sizeLabel } from "../../../src/lib/products/product-list.ts";

const SNAPSHOTS = join(import.meta.dirname, "../../../data/snapshots");
const CARDS = 7;
const KILO = 1000;
/** Rows of the list that fit in the picture. */
const IN_VIEW = 5;

const snapshots = readdirSync(SNAPSHOTS).map((name) =>
  JSON.parse(readFileSync(join(SNAPSHOTS, name), "utf8")),
);
const creatine = buildCatalogue(snapshots).products.filter(
  ({ category, shops }) => category === "creatine" && shops.some(({ inStock }) => inStock),
);
const { rows, lowestKey } = listRows(creatine, "weight", KILO, { key: "cost", descending: false });
const euros = (cents) => (cents / 100).toFixed(2);

const [lowest] = rows;
if (lowest.product.key !== lowestKey) throw new Error("the first row is not the lowest in stock");
const inView = rows.slice(0, IN_VIEW).map(({ plan }) => euros(plan.costCents));

const singles = creatine
  .filter(({ packSize }) => packSize?.family === "weight" && packSize.amount === KILO)
  .flatMap(({ brand, shops }) =>
    shops
      .filter(({ inStock }) => inStock)
      .map(({ priceCents }) => ({ priceCents, price: euros(priceCents), brand, packs: "1kg" })),
  );
const isCheapest = (tub) =>
  !singles.some(({ brand, priceCents }) => brand === tub.brand && priceCents < tub.priceCents);
const once = (tubs) =>
  [...new Map(tubs.map((tub) => [tub.priceCents, tub])).values()].sort(
    (a, b) => b.priceCents - a.priceCents,
  );
/** Where the brands run out, the dearest of what is left, so a brand never shows two prices that are nearly the same. */
const brands = once(singles.filter(isCheapest)).slice(1 - CARDS);
const spare = once(singles.filter((tub) => !isCheapest(tub))).slice(0, CARDS - 1 - brands.length);
const tubs = once([...brands, ...spare]).map(({ priceCents: _, ...card }) => card);
if (tubs.length < CARDS - 1)
  throw new Error(`only ${tubs.length} prices for a single 1kg tub, ${CARDS - 1} wanted`);
if (tubs.at(-1).price <= euros(lowest.plan.costCents))
  console.warn("a single 1kg tub is the cheapest way to 1kg, so the green card repeats it");

const green = {
  price: euros(lowest.plan.costCents),
  brand: lowest.product.brand,
  packs: `${lowest.plan.packs} × ${sizeLabel(lowest.product)}`,
};
const pile = [...tubs, green].map((card) => ({ ...card, lands: inView.includes(card.price) }));
writeFileSync(join(import.meta.dirname, "../src/data/pile.json"), JSON.stringify(pile, null, 1));
console.table(pile);
