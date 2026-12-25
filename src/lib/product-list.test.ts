import { describe, expect, it } from "vite-plus/test";

import type { Product } from "./catalogue.ts";
import {
  flavourNote,
  foldSizes,
  lowestCostKey,
  matchesSearch,
  productsByLink,
  rankedFamily,
  salePercent,
  shopsNote,
  sizeLabel,
  sizesNote,
  sortRows,
  toRows,
} from "./product-list.ts";

function product(key: string, priceCents: number, patch: Partial<Product> = {}): Product {
  return {
    key,
    brand: "Applied Nutrition",
    name: key,
    category: "creatine",
    form: "powder",
    packSize: { family: "weight", amount: 500 },
    flavours: [],
    imageUrl: null,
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

const TUB_500 = product("tub-500", 1799);
const TUB_300 = product("tub-300", 1399, { packSize: { family: "weight", amount: 300 } });
const CAPSULES = product("capsules", 999, {
  packSize: { family: "count", amount: 120 },
  offerCount: 3,
});
const UNSIZED = product("unsized", 500, { packSize: null });

describe("rankedFamily", () => {
  it("is the family with the most listings, not the most products", () => {
    expect(rankedFamily([TUB_500, TUB_300, CAPSULES])).toBe("count");
    expect(rankedFamily([TUB_500, TUB_300, UNSIZED])).toBe("weight");
    expect(rankedFamily([UNSIZED])).toBeNull();
  });
});

describe("toRows", () => {
  const rows = toRows([TUB_500, CAPSULES, UNSIZED], "weight", 1000);

  it("prices a product of the ranked family for the amount", () => {
    expect(rows[0].plan).toEqual({ packs: 2, got: 1000, over: 0, costCents: 3598 });
    expect(rows[0].unitCents).toBeCloseTo(359.8);
  });

  it("gives no cost to another family or to a product without a size", () => {
    expect(rows[1]).toMatchObject({ plan: null, unitCents: null });
    expect(rows[2]).toMatchObject({ plan: null, unitCents: null });
  });
});

describe("sortRows", () => {
  const rows = toRows([UNSIZED, TUB_300, CAPSULES, TUB_500], "weight", 1000);
  const keys = (key: "cost" | "unit" | "pack" | "name", descending = false): string[] =>
    sortRows(rows, { key, descending }).map((row) => row.product.key);

  it("puts the cheapest way to the amount first and unranked rows last", () => {
    expect(keys("cost")).toEqual(["tub-500", "tub-300", "capsules", "unsized"]);
  });

  it("keeps unranked rows last when the order is turned round", () => {
    expect(keys("cost", true)).toEqual(["tub-300", "tub-500", "capsules", "unsized"]);
    expect(keys("unit", true)).toEqual(["tub-300", "tub-500", "capsules", "unsized"]);
  });

  it("sorts every row by pack price or name", () => {
    expect(keys("pack")).toEqual(["unsized", "capsules", "tub-300", "tub-500"]);
    expect(keys("name", true)).toEqual(["unsized", "tub-500", "tub-300", "capsules"]);
  });
});

describe("lowestCostKey", () => {
  it("skips a product that is out of stock", () => {
    const soldOut = product("sold-out", 999, {
      shops: [{ ...TUB_500.shops[0], priceCents: 999, inStock: false }],
    });
    expect(lowestCostKey(toRows([soldOut, TUB_500, TUB_300], "weight", 1000))).toBe("tub-500");
    expect(lowestCostKey(toRows([UNSIZED], "weight", 1000))).toBeNull();
  });
});

describe("matchesSearch", () => {
  it("wants every word, in the brand or the name, in any case", () => {
    const whey = product("whey", 6325, { name: "Critical Whey" });
    expect(matchesSearch(whey, "applied whey")).toBe(true);
    expect(matchesSearch(whey, "CRIT")).toBe(true);
    expect(matchesSearch(whey, "whey isolate")).toBe(false);
  });

  it("finds a product by its size and by one of its flavours", () => {
    const whey = product("whey", 6325, {
      name: "Critical Whey",
      flavours: ["Vanilla Ice Cream", "Chocolate"],
    });
    expect(matchesSearch(whey, "critical whey vanilla 500g")).toBe(true);
    expect(matchesSearch(whey, "whey 50g")).toBe(false);
    expect(matchesSearch(whey, "whey vanilla chocolate")).toBe(false);
  });
});

describe("productsByLink", () => {
  const catalogue = {
    products: [TUB_500, TUB_300, CAPSULES],
    productKeysByListing: { "boost.com.mt/products/tub": ["tub-500", "tub-300"] },
  };

  it("finds every pack size the linked page sells", () => {
    expect(productsByLink(catalogue, "https://www.boost.com.mt/products/tub?variant=1")).toEqual([
      TUB_500,
      TUB_300,
    ]);
  });

  it("finds nothing for a page that is not in the catalogue", () => {
    expect(productsByLink(catalogue, "https://boost.com.mt/products/gone")).toEqual([]);
    expect(productsByLink(catalogue, "https://boost.com.mt")).toEqual([]);
  });

  it("is null for words and for other sites", () => {
    expect(productsByLink(catalogue, "applied whey")).toBeNull();
    expect(productsByLink(catalogue, "boost")).toBeNull();
    expect(productsByLink(catalogue, "https://example.com/products/tub")).toBeNull();
  });
});

describe("foldSizes", () => {
  const bar = (key: string, priceCents: number, amount: number, patch: Partial<Product> = {}) =>
    product(key, priceCents, {
      brand: "QNT",
      name: "Protein Wafer",
      form: "bar",
      packSize: { family: "bars", amount, each: { value: 35, unit: "g" } },
      ...patch,
    });
  const single = bar("wafer-1", 175, 1);
  const box = bar("wafer-12", 1900, 12);
  const fold = (products: Product[], amount: number): string[] =>
    foldSizes(toRows(products, "bars", amount)).map((row) => row.product.key);

  it("shows a bar and its box as one row, in the size that costs less for the amount", () => {
    expect(fold([single, box], 12)).toEqual(["wafer-12"]);
    expect(fold([single, box], 1)).toEqual(["wafer-1"]);
  });

  it("shows the smaller pack when both cost the same", () => {
    expect(fold([bar("wafer-12", 2100, 12), single], 12)).toEqual(["wafer-1"]);
  });

  it("shows a size in stock over a cheaper one that is sold out", () => {
    const soldOut = bar("wafer-12", 1900, 12, {
      shops: [{ ...box.shops[0], inStock: false }],
    });
    expect(fold([single, soldOut], 12)).toEqual(["wafer-1"]);
  });

  it("keeps another size of the bar, another bar and other products in rows of their own", () => {
    const bigger = bar("wafer-1-60g", 250, 1, {
      packSize: { family: "bars", amount: 1, each: { value: 60, unit: "g" } },
    });
    const other = bar("cookie-1", 265, 1, { name: "Protein Cookie" });
    expect(fold([single, box, bigger, other, TUB_500, TUB_300], 12)).toEqual([
      "wafer-12",
      "wafer-1-60g",
      "cookie-1",
      "tub-500",
      "tub-300",
    ]);
  });

  it("says how many sizes a row stands for", () => {
    const [folded] = foldSizes(toRows([single, box, bar("wafer-24", 3800, 24)], "bars", 12));
    const [alone] = foldSizes(toRows([single], "bars", 12));
    expect(sizesNote(folded)).toBe("+2 sizes");
    expect(sizesNote(alone)).toBeNull();
  });
});

describe("row text", () => {
  const second = { ...TUB_500.shops[0], shop: "boost" as const, priceCents: 1999 };

  it("writes the size and the flavours", () => {
    expect(sizeLabel(TUB_500)).toBe("500g");
    expect(sizeLabel(UNSIZED)).toBeNull();
    expect(flavourNote(TUB_500)).toBeNull();
    expect(flavourNote(product("one", 1, { flavours: ["Cola"] }))).toBe("Cola");
    expect(flavourNote(product("two", 1, { flavours: ["Cola", "Lime"] }))).toBe("2 flavours");
  });

  it("names the size of one bar or drink when the shop states it", () => {
    const sized = (packSize: Product["packSize"]): Product => product("sized", 1, { packSize });

    expect(sizeLabel(sized({ family: "bars", amount: 1, each: { value: 55, unit: "g" } }))).toBe(
      "55g bar",
    );
    expect(
      sizeLabel(sized({ family: "drinks", amount: 12, each: { value: 330, unit: "ml" } })),
    ).toBe("12 × 330ml");
    expect(sizeLabel(sized({ family: "bars", amount: 12 }))).toBe("12 bars");
    expect(
      sizeLabel(sized({ family: "weight", amount: 720, each: { value: 60, unit: "g" } })),
    ).toBe("720g");
  });

  it("counts the other shops, unless the product is out of stock", () => {
    const [alone] = toRows([TUB_500], "weight", 1000);
    const [shared] = toRows(
      [product("shared", 1799, { shops: [TUB_500.shops[0], second] })],
      "weight",
      1000,
    );
    const [soldOut] = toRows(
      [product("out", 1799, { shops: [{ ...TUB_500.shops[0], inStock: false }, second] })],
      "weight",
      1000,
    );
    expect(shopsNote(alone)).toBeNull();
    expect(shopsNote(shared)).toBe("+1 shop");
    expect(shopsNote(soldOut)).toBe("Out of stock");
  });

  it("works out a sale as a whole percent", () => {
    expect(salePercent({ ...second, priceCents: 2650, compareAtCents: 2990 })).toBe(11);
    expect(salePercent(second)).toBeNull();
    expect(salePercent({ ...second, priceCents: 598, compareAtCents: 599 })).toBeNull();
  });
});
