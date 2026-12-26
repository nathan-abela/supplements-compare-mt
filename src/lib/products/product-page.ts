import { planFor, unitPriceCents } from "./amount.ts";
import type { Plan } from "./amount.ts";
import { inFlavours } from "./flavour-prices.ts";
import type { Product, ShopPrice } from "../catalogue/catalogue.ts";
import type { PricePoint } from "../model/offer-schema.ts";

/** What a product costs at one shop, as a target amount or, without a pack size, as one pack. */
export interface Quote {
  /** Null when the product has no pack size to plan with. */
  plan: Plan | null;
  /** The plan's cost, or the pack price when there is no plan. */
  costCents: number;
  /** Price for the family's unit basis, ex. per 100g. Null without a pack size. */
  unitCents: number | null;
}

/**
 * Prices one shop's listing of a product.
 *
 * @param amount The target in the pack size's base unit. Ignored without a pack size.
 */
export function quote({ packSize }: Product, { priceCents }: ShopPrice, amount: number): Quote {
  if (!packSize) return { plan: null, costCents: priceCents, unitCents: null };
  const plan = planFor(packSize.amount, priceCents, amount);
  return { plan, costCents: plan.costCents, unitCents: unitPriceCents(priceCents, packSize) };
}

/** One line of a product's shops table. */
export interface ShopRow extends Quote {
  price: ShopPrice;
  /**
   * How much more this shop costs than the first row. Null without stock,
   * since a price nobody can pay is not set against the cheapest.
   */
  extraCents: number | null;
  /** In stock at the lowest cost. Several shops share it when their costs tie. */
  isCheapest: boolean;
}

/** Every shop that lists the product, in the product's own order: cheapest with stock first. */
export function shopRows(product: Product, amount: number): ShopRow[] {
  const quotes = product.shops.map((price) => ({ price, ...quote(product, price, amount) }));
  return quotes.map((row) => {
    const extraCents = row.price.inStock ? row.costCents - quotes[0].costCents : null;
    return { ...row, extraCents, isCheapest: extraCents === 0 };
  });
}

/** One pack size of a product, priced at its cheapest shop. */
export interface SizeRow extends Quote {
  product: Product;
  price: ShopPrice;
}

/**
 * The product in every pack size the shops sell, smallest first, itself
 * included. Sizes are matched on brand, name and unit family. Empty when the
 * product has no brand or no pack size, since nothing can be matched then.
 */
export function sizesOf(products: Product[], product: Product): Product[] {
  const { brand, packSize } = product;
  if (!brand || !packSize) return [];
  const name = product.name.toLowerCase();
  return products
    .filter(
      (other) =>
        other.brand === brand &&
        other.packSize?.family === packSize.family &&
        other.name.toLowerCase() === name,
    )
    .sort((a, b) => (a.packSize?.amount ?? 0) - (b.packSize?.amount ?? 0));
}

/**
 * Every size of a product, as `sizesOf` finds them, priced for an amount.
 *
 * @param flavour Keeps the sizes a shop sells in this flavour, at its price. Null for any flavour.
 */
export function sizeRows(
  products: Product[],
  product: Product,
  amount: number,
  flavour: string | null = null,
): SizeRow[] {
  const sizes = sizesOf(products, product);
  const wanted =
    flavour === null
      ? sizes
      : sizes
          .filter((size) => size.flavours.includes(flavour))
          .map((size) => inFlavours(size, [flavour]));
  return wanted.map((other) => ({
    product: other,
    price: other.shops[0],
    ...quote(other, other.shops[0], amount),
  }));
}

/** The size that reaches the amount for the least money among those in stock, or null. */
export function cheapestSize(rows: SizeRow[]): SizeRow | null {
  const buyable = rows.filter((row) => row.price.inStock);
  if (buyable.length < 2) return null;
  return buyable.reduce((best, row) => (row.costCents < best.costCents ? row : best));
}

/** Another size that reaches the amount for less than `key`'s size does, or null. */
export function cheaperSize(rows: SizeRow[], key: string): SizeRow | null {
  const cheapest = cheapestSize(rows);
  const current = rows.find((row) => row.product.key === key);
  if (!cheapest || !current || cheapest.product.key === key) return null;
  return cheapest.costCents < current.costCents ? cheapest : null;
}

/**
 * The day a product was first seen at any of its shops, as an ISO date.
 *
 * @param histories Each shop's price points for its listing, oldest first.
 */
export function firstSeen(histories: PricePoint[][]): string | null {
  return (
    histories
      .flatMap((points) => points.slice(0, 1))
      .map((point) => point.date)
      .sort()[0] ?? null
  );
}
