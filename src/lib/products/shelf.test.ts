import { describe, expect, it } from "vite-plus/test";

import type { Product } from "../catalogue/catalogue.ts";
import { shelfPicks, shopHomes } from "./shelf.ts";

const PICTURE = "https://cdn.shopify.com/s/files/1/0001/tub.jpg";

function product(key: string, priceCents: number, patch: Partial<Product> = {}): Product {
  return {
    key,
    brand: "Applied Nutrition",
    name: key,
    category: "creatine",
    form: "powder",
    packSize: { family: "weight", amount: 500 },
    flavours: [],
    imageUrl: PICTURE,
    shops: [
      {
        id: "protein-malta:listing",
        shop: "protein-malta",
        url: "https://example.com",
        priceCents,
        compareAtCents: null,
        inStock: true,
        offerCount: 1,
      },
    ],
    offerCount: 1,
    ...patch,
  };
}

function soldOut(key: string, priceCents: number): Product {
  const [shop] = product(key, priceCents).shops;
  return product(key, priceCents, { shops: [{ ...shop, inStock: false }] });
}

describe("shelfPicks", () => {
  it("picks the cheapest way to the default amount, not the cheapest pack", () => {
    const [pick] = shelfPicks([
      product("small", 1500, { packSize: { family: "weight", amount: 250 } }),
      product("big", 3600, { packSize: { family: "weight", amount: 1000 } }),
    ]);
    expect(pick).toMatchObject({
      category: { id: "creatine" },
      product: { key: "big" },
      family: "weight",
      amount: 1000,
      costCents: 3600,
    });
  });

  it("passes over a product that is sold out or has no picture to load", () => {
    const picks = shelfPicks([
      soldOut("sold-out", 1000),
      product("no-picture", 1200, { imageUrl: null }),
      product("shown", 2500),
    ]);
    expect(picks.map(({ product }) => product.key)).toEqual(["shown"]);
  });

  it("gives one pick per category in display order and leaves accessories out", () => {
    const picks = shelfPicks([
      product("shaker", 500, { category: "accessories" }),
      product("creatine", 2000),
      product("whey", 5000, { category: "protein" }),
    ]);
    expect(picks.map(({ category }) => category.id)).toEqual(["protein", "creatine"]);
  });
});

describe("shopHomes", () => {
  it("reads a shop's front page from one of its listings", () => {
    const [shop] = product("whey", 5000).shops;
    const listed = product("whey", 5000, {
      shops: [{ ...shop, shop: "j-supps", url: "https://www.jsuppsmalta.com/product-page/whey" }],
    });
    expect(shopHomes([listed])).toEqual({ "j-supps": "https://www.jsuppsmalta.com/" });
  });
});
