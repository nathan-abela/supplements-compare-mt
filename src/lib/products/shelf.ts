import { AMOUNT_PRESETS, compareByCost } from "./amount.ts";
import type { Product } from "../catalogue/catalogue.ts";
import { CATEGORIES } from "../model/categories.ts";
import type { Category } from "../model/categories.ts";
import { thumbnailUrl } from "../catalogue/images.ts";
import { rankedFamily, toRows } from "./product-list.ts";
import type { ShopId } from "../model/shops.ts";
import type { UnitFamily } from "../model/units.ts";

/** One pack on the footer's shelf: the cheapest way to a category's default amount. */
export interface ShelfPick {
  category: Category;
  product: Product;
  family: UnitFamily;
  /** The family's default target, in its base unit. */
  amount: number;
  /** What that amount costs in whole packs at the product's best shop. */
  costCents: number;
}

/**
 * The product that reaches the default amount for the least money, for each
 * category in display order. Only products in stock with a picture that may be
 * loaded are picked, since the shelf shows nothing else. Accessories and
 * categories where nothing qualifies are left out.
 */
export function shelfPicks(products: Product[]): ShelfPick[] {
  return CATEGORIES.flatMap((category) => {
    if (category.id === "accessories") return [];
    const listed = products.filter((product) => product.category === category.id);
    const family = rankedFamily(listed);
    if (!family) return [];
    const amount = AMOUNT_PRESETS[family].default;
    const [lowest] = toRows(listed, family, amount)
      .filter(({ product, best }) => best.inStock && thumbnailUrl(product.imageUrl, 1))
      .toSorted((a, b) => compareByCost(a.plan, b.plan));
    if (!lowest?.plan) return [];
    return [
      { category, product: lowest.product, family, amount, costCents: lowest.plan.costCents },
    ];
  });
}

/**
 * Each shop's front page, read from one of its listings, since a shop's
 * domain alone does not say whether it answers with or without "www".
 */
export function shopHomes(products: Product[]): Partial<Record<ShopId, string>> {
  const homes: Partial<Record<ShopId, string>> = {};
  for (const { shops } of products) {
    for (const { shop, url } of shops) homes[shop] ??= `${new URL(url).origin}/`;
  }
  return homes;
}
