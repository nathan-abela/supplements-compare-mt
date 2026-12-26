import { describe, expect, it } from "vite-plus/test";

import type { Product, ShopPrice } from "../catalogue/catalogue.ts";
import { cheaperSize, cheapestSize, firstSeen, quote, shopRows, sizeRows } from "./product-page.ts";
import type { ShopId } from "../model/shops.ts";

function price(shop: ShopId, priceCents: number, inStock = true): ShopPrice {
  return {
    id: `${shop}:listing`,
    shop,
    url: "https://example.com",
    priceCents,
    compareAtCents: null,
    inStock,
    offerCount: 1,
  };
}

function product(grams: number | null, shops: ShopPrice[], patch: Partial<Product> = {}): Product {
  return {
    key: `creatine-${grams}`,
    brand: "Applied Nutrition",
    name: "Creatine Monohydrate",
    category: "creatine",
    form: "powder",
    packSize: grams === null ? null : { family: "weight", amount: grams },
    flavours: [],
    imageUrl: null,
    shops,
    offerCount: shops.length,
    ...patch,
  };
}

const small = product(250, [price("j-supps", 1999)]);
const medium = product(500, [price("protein-malta", 1799), price("malta-elite-supps", 1995)]);
const large = product(1000, [price("prime-health", 3600, false)]);

describe("quote", () => {
  it("plans whole packs for the amount", () => {
    expect(quote(medium, medium.shops[0], 1000)).toEqual({
      plan: { packs: 2, got: 1000, over: 0, costCents: 3598 },
      costCents: 3598,
      unitCents: 359.8,
    });
  });

  it("falls back to the pack price without a pack size", () => {
    const unsized = product(null, [price("boost", 900)]);
    expect(quote(unsized, unsized.shops[0], 1000)).toEqual({
      plan: null,
      costCents: 900,
      unitCents: null,
    });
  });
});

describe("shopRows", () => {
  it("sets every shop against the first one", () => {
    expect(shopRows(medium, 1000).map(({ extraCents }) => extraCents)).toEqual([0, 392]);
  });

  it("marks every shop tied at the lowest cost, and none without stock", () => {
    const tied = product(500, [
      price("protein-malta", 1799),
      price("boost", 1799),
      price("j-supps", 1500, false),
    ]);
    expect(shopRows(tied, 1000).map(({ isCheapest }) => isCheapest)).toEqual([true, true, false]);
    expect(shopRows(tied, 1000)[2].extraCents).toBeNull();
  });
});

describe("sizeRows", () => {
  const other = product(500, [price("boost", 1500)], { key: "other", name: "Creatine Gummies" });
  const all = [large, other, medium, small];

  it("lists the same product in every size, smallest first", () => {
    const rows = sizeRows(all, medium, 1000);
    expect(rows.map((row) => row.product.key)).toEqual([
      "creatine-250",
      "creatine-500",
      "creatine-1000",
    ]);
    expect(rows.map((row) => row.costCents)).toEqual([7996, 3598, 3600]);
  });

  it("matches nothing without a brand or a pack size", () => {
    expect(sizeRows(all, product(null, [price("boost", 900)]), 1000)).toEqual([]);
    expect(sizeRows(all, { ...medium, brand: null }, 1000)).toEqual([]);
  });

  it("names the cheapest size that is in stock", () => {
    expect(cheapestSize(sizeRows(all, medium, 1000))?.product.key).toBe("creatine-500");
    expect(cheapestSize(sizeRows([medium], medium, 1000))).toBeNull();
  });

  it("points a dearer size at the cheaper one", () => {
    const rows = sizeRows(all, medium, 1000);
    expect(cheaperSize(rows, "creatine-250")?.product.key).toBe("creatine-500");
    expect(cheaperSize(rows, "creatine-500")).toBeNull();
  });
});

describe("firstSeen", () => {
  const point = (date: string) => ({ date, priceCents: 1799, compareAtCents: null, inStock: true });

  it("takes the earliest first point of any shop", () => {
    expect(firstSeen([[point("2026-12-23")], [point("2026-07-03"), point("2026-11-24")]])).toBe(
      "2026-07-03",
    );
    expect(firstSeen([[], []])).toBeNull();
  });
});
