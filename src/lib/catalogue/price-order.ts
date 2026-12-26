import { SHOP_IDS } from "../model/shops.ts";
import type { ShopPrice } from "./catalogue.ts";

type Ranked = Pick<ShopPrice, "shop" | "priceCents" | "inStock">;

/** Orders prices: what can be bought first, then the cheapest. */
export function buyableThenCheapest(a: Omit<Ranked, "shop">, b: Omit<Ranked, "shop">): number {
  return Number(b.inStock) - Number(a.inStock) || a.priceCents - b.priceCents;
}

/** Orders shops: with stock first, then the cheapest, then in the order of `SHOPS`. */
export function byStockThenPrice(a: Ranked, b: Ranked): number {
  return buyableThenCheapest(a, b) || SHOP_IDS.indexOf(a.shop) - SHOP_IDS.indexOf(b.shop);
}
