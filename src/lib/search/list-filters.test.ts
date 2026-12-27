import { describe, expect, it } from "vite-plus/test";

import type { Product, ShopPrice } from "../catalogue/catalogue.ts";
import {
  activeFilters,
  edgesToRange,
  familyFor,
  filterFacets,
  filterProducts,
  NO_FILTERS,
  priceHistogram,
  rangeToEdges,
} from "./list-filters.ts";
import type { ShopId } from "../model/shops.ts";

function price(shop: ShopId, priceCents: number, patch: Partial<ShopPrice> = {}): ShopPrice {
  return {
    id: `${shop}:listing`,
    shop,
    url: "https://example.com",
    priceCents,
    compareAtCents: null,
    inStock: true,
    offerCount: 1,
    ...patch,
  };
}

function product(key: string, shops: ShopPrice[], patch: Partial<Product> = {}): Product {
  return {
    key,
    brand: "Applied Nutrition",
    name: key,
    category: "creatine",
    form: "powder",
    packSize: { family: "weight", amount: 500 },
    flavours: [],
    imageUrl: null,
    shops,
    offerCount: shops.length,
    ...patch,
  };
}

const tub = product("tub", [price("prime-health", 2000), price("protein-malta", 2500)]);
const smallTub = product("small-tub", [price("protein-malta", 1500, { compareAtCents: 1800 })], {
  brand: "Leap Nutrition",
  packSize: { family: "weight", amount: 250 },
});
const capsules = product("capsules", [price("boost", 1200, { inStock: false })], {
  brand: "Now Foods",
  form: "capsules",
  packSize: { family: "count", amount: 120 },
});
const unsized = product("unsized", [price("boost", 900)], { brand: null, packSize: null });
const all = [tub, smallTub, capsules, unsized];

const keys = (products: Product[]): string[] => products.map(({ key }) => key);

describe("familyFor", () => {
  it("follows the Form filter and nothing else", () => {
    expect(familyFor(all, [])).toBe("weight");
    expect(familyFor(all, ["capsules"])).toBe("count");
  });
});

describe("filterProducts", () => {
  it("keeps everything without filters", () => {
    expect(filterProducts(all, NO_FILTERS, "weight", 1000)).toEqual(all);
  });

  it("shows a ticked shop's own price, not a cheaper one elsewhere", () => {
    const [found] = filterProducts(
      all,
      { ...NO_FILTERS, shops: ["protein-malta"] },
      "weight",
      1000,
    );
    expect(found.key).toBe("tub");
    expect(found.shops).toEqual([price("protein-malta", 2500)]);
  });

  it("filters by form, brand, stock and sale", () => {
    expect(keys(filterProducts(all, { ...NO_FILTERS, forms: ["capsules"] }, "count", 120))).toEqual(
      ["capsules"],
    );
    expect(
      keys(filterProducts(all, { ...NO_FILTERS, brands: ["leap-nutrition"] }, "weight", 1000)),
    ).toEqual(["small-tub"]);
    expect(keys(filterProducts(all, { ...NO_FILTERS, inStock: true }, "weight", 1000))).toEqual([
      "tub",
      "small-tub",
      "unsized",
    ]);
    expect(keys(filterProducts(all, { ...NO_FILTERS, onSale: true }, "weight", 1000))).toEqual([
      "small-tub",
    ]);
    const soldOut = product("sold-out", [
      price("boost", 900, { compareAtCents: 1200, inStock: false }),
    ]);
    expect(filterProducts([soldOut], { ...NO_FILTERS, onSale: true }, "weight", 1000)).toEqual([]);
  });

  it("reads pack sizes in the ranked family only", () => {
    expect(
      keys(filterProducts(all, { ...NO_FILTERS, sizes: ["under-300"] }, "weight", 1000)),
    ).toEqual(["small-tub"]);
    expect(
      keys(filterProducts(all, { ...NO_FILTERS, sizes: ["300-600"] }, "weight", 1000)),
    ).toEqual(["tub"]);
    expect(filterProducts(all, { ...NO_FILTERS, sizes: ["300-600"] }, "count", 120)).toEqual(all);
  });

  it("drops what has no cost for the amount when a price range is set", () => {
    const range = { minCents: 4000, maxCents: 6000 };
    expect(keys(filterProducts(all, { ...NO_FILTERS, price: range }, "weight", 1000))).toEqual([
      "tub",
    ]);
    const open = { minCents: 6000, maxCents: null };
    expect(keys(filterProducts(all, { ...NO_FILTERS, price: open }, "weight", 1000))).toEqual([
      "small-tub",
    ]);
  });

  it("holds the price range against whole packs of the amount", () => {
    const budget = { ...NO_FILTERS, price: { minCents: null, maxCents: 2500 } };
    expect(keys(filterProducts(all, budget, "weight", 250))).toEqual(["tub", "small-tub"]);
    expect(keys(filterProducts(all, budget, "weight", 500))).toEqual(["tub"]);
    expect(keys(filterProducts(all, budget, "weight", 1000))).toEqual([]);
  });
});

describe("priceHistogram", () => {
  it("spreads prices over round steps", () => {
    expect(priceHistogram([360, 400, 480, 560, 600])).toEqual({
      startCents: 350,
      stepCents: 50,
      bars: [1, 1, 1, 0, 1, 1],
      maxCents: 600,
    });
  });

  it("uses fewer, wider bars for fewer prices over the same spread", () => {
    const spread = (count: number): number[] =>
      Array.from({ length: count }, (_, index) => 300 + Math.round((index * 400) / (count - 1)));
    const few = priceHistogram(spread(12));
    const many = priceHistogram(spread(200));
    expect([few.stepCents, few.bars.length]).toEqual([100, 5]);
    expect([many.stepCents, many.bars.length]).toEqual([20, 20]);
  });

  it("keeps two different prices in separate bars", () => {
    expect(priceHistogram([300, 301]).bars).toEqual([1, 1]);
    expect(priceHistogram([300, 900]).bars).toEqual([1, 0, 0, 1]);
  });

  it("puts equal prices in one bar", () => {
    expect(priceHistogram([450, 450, 450]).bars).toEqual([3]);
  });

  it("puts dear outliers in the last bar", () => {
    const prices = [...Array.from({ length: 100 }, (_, index) => 300 + index * 4), 9000];
    const { bars, stepCents } = priceHistogram(prices);
    expect(stepCents).toBe(20);
    expect(bars).toHaveLength(20);
    expect(bars.at(-1)).toBe(6);
  });

  it("is empty without prices", () => {
    expect(priceHistogram([]).bars).toEqual([]);
  });
});

describe("price range and bar edges", () => {
  const histogram = {
    startCents: 300,
    stepCents: 20,
    bars: Array.from({ length: 20 }, () => 1),
    maxCents: 700,
  };

  it("turns edges into a range, open at the outer edges", () => {
    expect(edgesToRange([0, 20], histogram)).toBeNull();
    expect(edgesToRange([2, 20], histogram)).toEqual({ minCents: 340, maxCents: null });
    expect(edgesToRange([0, 5], histogram)).toEqual({ minCents: null, maxCents: 400 });
  });

  it("survives a round trip on a short list's wider bars", () => {
    const short = priceHistogram([360, 400, 480, 560, 600]);
    expect(rangeToEdges(edgesToRange([1, 4], short), short)).toEqual([1, 4]);
    expect(edgesToRange([0, short.bars.length], short)).toBeNull();
  });

  it("widens a range picked on narrower bars to the edges around it", () => {
    const wide = { startCents: 300, stepCents: 100, bars: [1, 1, 1, 1], maxCents: 700 };
    expect(rangeToEdges({ minCents: 420, maxCents: 440 }, wide)).toEqual([1, 2]);
    expect(rangeToEdges({ minCents: 380, maxCents: 520 }, wide)).toEqual([0, 3]);
  });

  it("covers one bar for a range beyond every price", () => {
    expect(rangeToEdges({ minCents: 900, maxCents: null }, histogram)).toEqual([19, 20]);
    expect(rangeToEdges({ minCents: null, maxCents: 100 }, histogram)).toEqual([0, 1]);
  });

  it("puts a range back on its edges", () => {
    expect(rangeToEdges(null, histogram)).toEqual([0, 20]);
    expect(rangeToEdges({ minCents: 340, maxCents: null }, histogram)).toEqual([2, 20]);
    expect(rangeToEdges({ minCents: 0, maxCents: 99_999 }, histogram)).toEqual([0, 20]);
  });
});

describe("protein types", () => {
  const whey = product("whey", [price("boost", 3000)], { proteinType: "whey" });
  const isolate = product("isolate", [price("boost", 4000)], { proteinType: "isolate" });
  const vegan = product("vegan", [price("prime-health", 3500)], { proteinType: "plant" });
  const proteins = [vegan, isolate, whey];

  it("keeps every ticked type", () => {
    const filters = { ...NO_FILTERS, types: ["whey" as const, "plant" as const] };
    expect(keys(filterProducts(proteins, filters, "weight", 1000))).toEqual(["vegan", "whey"]);
  });

  it("counts the types without their own filter, in a fixed order", () => {
    const { types } = filterFacets(proteins, { ...NO_FILTERS, types: ["whey"] }, "weight", 1000);
    expect(types.map(({ id, count }) => [id, count])).toEqual([
      ["whey", 1],
      ["isolate", 1],
      ["plant", 1],
    ]);
  });

  it("offers no type in a list that holds more than proteins", () => {
    expect(filterFacets([...proteins, tub], NO_FILTERS, "weight", 1000).types).toEqual([]);
  });

  it("names a ticked type and takes it out again", () => {
    const [chip] = activeFilters({ ...NO_FILTERS, types: ["whey"] }, "weight", 1000, new Map());
    expect(chip.label).toBe("Type: Whey");
    expect(chip.rest).toEqual(NO_FILTERS);
  });
});

describe("filterFacets", () => {
  it("lists the shop with the most products first", () => {
    const counts = filterFacets(all, NO_FILTERS, "weight", 1000).shops.map(({ count }) => count);
    expect(counts).toEqual(counts.toSorted((a, b) => b - a));
    expect(counts[0]).toBeGreaterThan(0);
  });

  it("counts a group without its own filter", () => {
    const { shops, forms, brands } = filterFacets(
      all,
      { ...NO_FILTERS, shops: ["boost"] },
      "weight",
      1000,
    );
    expect(shops.map(({ id, count }) => [id, count])).toContainEqual(["protein-malta", 2]);
    expect(shops.map(({ id, count }) => [id, count])).toContainEqual(["boost", 2]);
    expect(forms).toEqual([
      { id: "powder", label: "Powder", count: 1 },
      { id: "capsules", label: "Capsules", count: 1 },
    ]);
    expect(brands).toEqual([{ id: "now-foods", label: "Now Foods", count: 1 }]);
  });

  it("counts pack sizes and costs in the ranked family", () => {
    const { sizes, histogram } = filterFacets(all, NO_FILTERS, "weight", 1000);
    expect(sizes.map(({ id, count }) => [id, count])).toEqual([
      ["under-300", 1],
      ["300-600", 1],
      ["600-1500", 0],
      ["over-1500", 0],
    ]);
    expect(histogram.bars.reduce((sum, bar) => sum + bar, 0)).toBe(2);
  });

  it("counts a bar and its box as the one row they share", () => {
    const wafer = (key: string, amount: number): Product =>
      product(key, [price("protein-malta", 175 * amount)], {
        brand: "QNT",
        name: "Protein Wafer",
        form: "bar",
        packSize: { family: "bars", amount },
      });
    const { brands, forms, shops, sizes } = filterFacets(
      [wafer("wafer-1", 1), wafer("wafer-12", 12)],
      NO_FILTERS,
      "bars",
      12,
    );
    expect(brands).toEqual([{ id: "qnt", label: "QNT", count: 1 }]);
    expect(forms).toEqual([{ id: "bar", label: "Bars", count: 1 }]);
    expect(shops.find(({ id }) => id === "protein-malta")?.count).toBe(1);
    expect(sizes.map(({ id, count }) => [id, count])).toEqual([
      ["single", 1],
      ["box", 1],
    ]);
  });

  it("keeps a ticked brand and the price bars when nothing matches them", () => {
    const { brands, histogram } = filterFacets(
      all,
      {
        ...NO_FILTERS,
        brands: ["leap-nutrition"],
        shops: ["boost"],
        price: { minCents: 100, maxCents: 200 },
      },
      "weight",
      1000,
    );
    expect(brands).toEqual([{ id: "leap-nutrition", label: "Leap Nutrition", count: 0 }]);
    expect(histogram.bars.length).toBeGreaterThan(1);
  });
});

describe("activeFilters", () => {
  it("lists each filter with what is left without it", () => {
    const filters = {
      ...NO_FILTERS,
      shops: ["boost" as const, "protein-malta" as const],
      sizes: ["300-600", "under-60"],
      price: { minCents: 3600, maxCents: null },
      inStock: true,
    };
    const active = activeFilters(filters, "weight", 1000, new Map());
    expect(active.map(({ label }) => label)).toEqual([
      "From €36.00 for 1kg",
      "Shop: Boost",
      "Shop: Protein Malta",
      "Size: 300-600g",
      "In stock",
    ]);
    expect(active[1].rest.shops).toEqual(["protein-malta"]);
  });
});
