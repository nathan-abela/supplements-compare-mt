import { compareByCost, formatAmount, formatPackSize, planFor, unitPriceCents } from "./amount.ts";
import type { Plan } from "./amount.ts";
import type { Catalogue, Product, ShopPrice } from "../catalogue/catalogue.ts";
import { listingKey } from "../model/shops.ts";
import type { UnitFamily } from "../model/units.ts";

/**
 * How many rows a list has before the catalogue is in, as products or as grey
 * bars. Enough to fill most tall screens.
 */
export const FIRST_ROWS = 20;

export const SORT_KEYS = ["cost", "unit", "pack", "name"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface Sort {
  key: SortKey;
  descending: boolean;
}

/** A product as one line of a results list, priced for the chosen amount. */
export interface ListRow {
  product: Product;
  /** The shop the row shows: the cheapest with stock, or the cheapest of all. */
  best: ShopPrice;
  /** Null when the product is not sold in the ranked family, so it has no cost for the amount. */
  plan: Plan | null;
  /** For the family's unit basis, ex. per 100g. Null without a plan. */
  unitCents: number | null;
  /** How many more pack sizes of the same bar or drink the row stands for, see `foldSizes`. */
  otherSizes: number;
}

/**
 * The unit family a list is ranked in: the one most of its listings are sold
 * in. Families are never ranked against each other. Null when nothing has a size.
 */
export function rankedFamily(products: Product[]): UnitFamily | null {
  const listings = new Map<UnitFamily, number>();
  for (const { packSize, offerCount } of products) {
    if (packSize) listings.set(packSize.family, (listings.get(packSize.family) ?? 0) + offerCount);
  }
  return [...listings].sort(([, a], [, b]) => b - a)[0]?.[0] ?? null;
}

/**
 * Prices every product for a target amount of one family.
 *
 * @param amount In the family's base unit: grams for weight, items for the rest.
 */
export function toRows(products: Product[], family: UnitFamily | null, amount: number): ListRow[] {
  return products.map((product) => {
    const [best] = product.shops;
    const size = product.packSize?.family === family ? product.packSize : null;
    return {
      product,
      best,
      plan: size ? planFor(size.amount, best.priceCents, amount) : null,
      unitCents: size ? unitPriceCents(best.priceCents, size) : null,
      otherSizes: 0,
    };
  });
}

/**
 * What a list shows as one row. A bar or a drink sold singly and by the box is
 * the same item, so its row is keyed on the brand, the name and the size of
 * one item. Two sizes of one bar, ex. 40g and 85g, stay two rows. Any other
 * product is a row of its own.
 */
export function rowKey({ key, brand, name, packSize }: Product): string {
  if (!brand || !packSize) return key;
  if (packSize.family !== "bars" && packSize.family !== "drinks") return key;
  const item = packSize.each ? `${packSize.each.value}${packSize.each.unit}` : "";
  return `${packSize.family} ${brand} ${name.toLowerCase()} ${item}`;
}

/** The size to show first: one in stock, then the cheaper way to the amount, then the smaller pack. */
function bySizeToShow(a: ListRow, b: ListRow): number {
  return (
    Number(b.best.inStock) - Number(a.best.inStock) ||
    (a.plan && b.plan ? compareByCost(a.plan, b.plan) : 0) ||
    (a.product.packSize?.amount ?? 0) - (b.product.packSize?.amount ?? 0)
  );
}

/**
 * Folds the pack sizes of one bar or drink into a single row, ex. a bar and
 * its box of 12, so a list does not show the same item twice. The row is the
 * size in stock that reaches the amount for the least money. On equal cost it
 * is the smaller pack, which more shops tend to sell.
 */
export function foldSizes(rows: ListRow[]): ListRow[] {
  const sizes = new Map<string, ListRow[]>();
  for (const row of rows) {
    const key = rowKey(row.product);
    sizes.set(key, [...(sizes.get(key) ?? []), row]);
  }
  return [...sizes.values()].map((group) => ({
    ...group.toSorted(bySizeToShow)[0],
    otherSizes: group.length - 1,
  }));
}

function byName(a: ListRow, b: ListRow): number {
  return (
    a.product.name.localeCompare(b.product.name) ||
    (a.product.brand ?? "").localeCompare(b.product.brand ?? "")
  );
}

/** Rows without a figure go last in both directions. */
function byFigure(a: number | null, b: number | null, direction: number): number {
  if (a === null || b === null) return Number(a === null) - Number(b === null);
  return (a - b) * direction;
}

/** A sorted copy. Rows that cannot be ranked by the key go last, and ties fall back to the name. */
export function sortRows(rows: ListRow[], { key, descending }: Sort): ListRow[] {
  const direction = descending ? -1 : 1;
  const compare: Record<SortKey, (a: ListRow, b: ListRow) => number> = {
    cost: (a, b) =>
      a.plan && b.plan ? compareByCost(a.plan, b.plan) * direction : compareByCost(a.plan, b.plan),
    unit: (a, b) => byFigure(a.unitCents, b.unitCents, direction),
    pack: (a, b) => (a.best.priceCents - b.best.priceCents) * direction,
    name: (a, b) => byName(a, b) * direction,
  };
  return rows.toSorted((a, b) => compare[key](a, b) || byName(a, b));
}

/** The product that reaches the amount for the least money and can be bought, or null. */
export function lowestCostKey(rows: ListRow[]): string | null {
  const buyable = rows.filter((row) => row.plan && row.best.inStock);
  return buyable.toSorted((a, b) => compareByCost(a.plan, b.plan))[0]?.product.key ?? null;
}

/** The rows of a list, and what its heading and its "Lowest" mark say about all of them. */
export function listRows(
  products: Product[],
  family: UnitFamily | null,
  amount: number,
  sort: Sort,
): { rows: ListRow[]; lowestKey: string | null; offerCount: number } {
  const rows = foldSizes(toRows(products, family, amount));
  return {
    rows: sortRows(rows, sort),
    lowestKey: lowestCostKey(rows),
    offerCount: products
      .flatMap((product) => product.shops)
      .reduce((total, shop) => total + shop.offerCount, 0),
  };
}

/**
 * The products sold on the shop page a pasted link points to, whatever their
 * category. Empty when that page is not in the catalogue. Null when the text is
 * not a link to a known shop, so it is to be searched as words.
 */
export function productsByLink(
  { products, productKeysByListing }: Pick<Catalogue, "products" | "productKeysByListing">,
  text: string,
): Product[] | null {
  const listing = listingKey(text);
  if (!listing) return null;
  const keys = productKeysByListing[listing] ?? [];
  return products.filter((product) => keys.includes(product.key));
}

/**
 * The pack size as a shopper reads it, ex. "500g" or "90 tablets". A bar or drink
 * of a stated size names it, ex. "55g bar" or "12 × 330ml", since two sizes of
 * one bar are two products. Null without a size.
 */
export function sizeLabel({ packSize, form }: Product): string | null {
  if (!packSize) return null;
  const { family, amount, each } = packSize;
  if (!each || (family !== "bars" && family !== "drinks")) return formatPackSize(packSize, form);
  const one = formatAmount(each.value, each.unit === "g" ? "weight" : "volume");
  if (amount > 1) return `${amount} × ${one}`;
  return `${one} ${family === "bars" ? "bar" : "drink"}`;
}

/** The flavour the product is priced for or its only one by name, else how many there are. Null for an unflavoured product. */
export function flavourNote({ flavour, flavours }: Product): string | null {
  if (flavour) return flavour;
  if (flavours.length === 0) return null;
  return flavours.length === 1 ? flavours[0] : `${flavours.length} flavours`;
}

/** The pack sizes folded into the row, ex. "+1 size" for a bar that also comes by the box. Null without any. */
export function sizesNote({ otherSizes }: ListRow): string | null {
  if (otherSizes === 0) return null;
  return otherSizes === 1 ? "+1 size" : `+${otherSizes} sizes`;
}

/** What goes under the shop's name: "Out of stock", or how many other shops list the product. */
export function shopsNote({ product, best }: ListRow): string | null {
  if (!best.inStock) return "Out of stock";
  const others = product.shops.length - 1;
  if (others === 0) return null;
  return others === 1 ? "+1 shop" : `+${others} shops`;
}

/** How far a shop's price is under its own "was" price, as a whole percent. Null when not reduced by at least one. */
export function salePercent({ priceCents, compareAtCents }: ShopPrice): number | null {
  return (compareAtCents && Math.round((1 - priceCents / compareAtCents) * 100)) || null;
}
