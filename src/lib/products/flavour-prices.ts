import type { FlavourPrice, Product, ShopPrice } from "../catalogue/catalogue.ts";
import { byStockThenPrice } from "../catalogue/price-order.ts";
import { slugify } from "../slug.ts";

/** The flavours a shop sells at another price than the one it is shown at, buyable and cheapest first. */
export function otherFlavours({ flavours = [], priceCents }: ShopPrice): FlavourPrice[] {
  return flavours.filter((flavour) => flavour.priceCents !== priceCents);
}

/**
 * The product as someone after one of these flavours sees it: only the shops
 * that sell one, each at the price, stock and page of that flavour. A shop that
 * names no flavour is left out, see `unstatedShops`. The product itself when no
 * shop sells any of them.
 */
export function inFlavours(product: Product, names: string[]): Product {
  const sold = product.shops
    .flatMap((shop) => {
      const flavour = shop.flavours?.find(({ name }) => names.includes(name));
      if (!flavour) return [];
      const { name, priceCents, inStock, url } = flavour;
      const compareAtCents = priceCents === shop.priceCents ? shop.compareAtCents : null;
      return [
        { name, price: { ...shop, priceCents, inStock, url, compareAtCents, offerCount: 1 } },
      ];
    })
    .sort((a, b) => byStockThenPrice(a.price, b.price));
  if (sold.length === 0) return product;
  return {
    ...product,
    flavour: sold[0].name,
    shops: sold.map(({ price }) => price),
    offerCount: sold.length,
  };
}

/**
 * The shops that may sell a flavour but do not say so, at the price of their
 * listing that names none. Buyable and cheapest first.
 */
export function unstatedShops({ shops }: Product, flavour: string): ShopPrice[] {
  return shops
    .flatMap((shop) => {
      if (!shop.flavours) return [shop];
      if (!shop.unnamed || shop.flavours.some(({ name }) => name === flavour)) return [];
      return [{ ...shop, ...shop.unnamed, compareAtCents: null, offerCount: 1 }];
    })
    .sort(byStockThenPrice);
}

/** A flavour to pick on a product page, at the cheapest shop that sells it. */
export interface FlavourOption {
  name: string;
  priceCents: number;
  inStock: boolean;
}

/** Every flavour of a product, those that can be bought first, then by name. */
export function flavourOptions(product: Product): FlavourOption[] {
  return product.flavours
    .map((name) => {
      const { priceCents, inStock } = inFlavours(product, [name]).shops[0];
      return { name, priceCents, inStock };
    })
    .sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.name.localeCompare(b.name));
}

/** The product's flavour a URL names, or null. */
export function flavourBySlug({ flavours }: Product, slug: string | undefined): string | null {
  return flavours.find((name) => slugify(name) === slug) ?? null;
}
