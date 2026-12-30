import { describe, expect, it } from "vite-plus/test";

import {
  CarriedSearchSchema,
  filtersFromSearch,
  filtersToSearch,
  ListSearchSchema,
  resolveAmount,
  resolveBundleSort,
  bundleFiltersFromSearch,
  bundleFiltersToSearch,
  BundlesCarriedSearchSchema,
  bundleSortValue,
  BundlesSearchSchema,
  resolveSort,
  sortValue,
} from "./list-search.ts";

describe("ListSearchSchema", () => {
  it("falls back to defaults for values it does not know", () => {
    expect(
      ListSearchSchema.parse({ cat: "sauces", sort: "cheapest", amount: -5, view: "table" }),
    ).toEqual({
      cat: "protein",
    });
  });

  it("keeps a full, valid state", () => {
    const search = { cat: "creatine", q: "leap", amount: 500, sort: "-pack", view: "grid" };
    expect(ListSearchSchema.parse(search)).toEqual(search);
  });
});

describe("CarriedSearchSchema", () => {
  it("keeps the search words and leaves the brand behind", () => {
    const search = { cat: "protein", q: "critical whey", brand: "usn", shop: "boost" };
    expect(CarriedSearchSchema.parse(search)).toEqual({ q: "critical whey", shop: "boost" });
  });

  it("drops a link to a shop's product", () => {
    expect(CarriedSearchSchema.parse({ q: "https://boost.com.mt/products/tub" })).toEqual({});
  });
});

describe("resolveSort", () => {
  it("defaults to cost for a ranked list and to name without a family", () => {
    expect(resolveSort(undefined, "weight")).toEqual({ key: "cost", descending: false });
    expect(resolveSort(undefined, null)).toEqual({ key: "name", descending: false });
  });

  it("reads the direction, and drops a sort the list cannot do", () => {
    expect(resolveSort("-unit", "weight")).toEqual({ key: "unit", descending: true });
    expect(resolveSort("-unit", null)).toEqual({ key: "name", descending: false });
  });
});

describe("sortValue", () => {
  it("leaves the default out of the URL", () => {
    expect(sortValue({ key: "cost", descending: false }, "weight")).toBeUndefined();
    expect(sortValue({ key: "cost", descending: true }, "weight")).toBe("-cost");
    expect(sortValue({ key: "pack", descending: false }, null)).toBe("pack");
  });
});

describe("bundle sort in the URL", () => {
  it("leaves the default out of the URL", () => {
    expect(resolveBundleSort(undefined)).toEqual({ key: "saving", descending: true });
    expect(bundleSortValue({ key: "saving", descending: true })).toBeUndefined();
  });

  it("round-trips every other sort", () => {
    expect(bundleSortValue({ key: "saving", descending: false })).toBe("saving");
    expect(resolveBundleSort("-price")).toEqual({ key: "price", descending: true });
    expect(BundlesSearchSchema.parse({ sort: "-singles" })).toEqual({ sort: "-singles" });
    expect(bundleSortValue({ key: "singles", descending: false })).toBe("singles");
    expect(resolveBundleSort(bundleSortValue({ key: "percent", descending: true }))).toEqual({
      key: "percent",
      descending: true,
    });
  });

  it("carries the words, shop, brand and stock over from a product list", () => {
    const search = { cat: "protein", q: "abe", brand: "applied-nutrition", stock: 1, sort: "unit" };
    expect(BundlesCarriedSearchSchema.parse(search)).toEqual({
      q: "abe",
      brand: "applied-nutrition",
      stock: 1,
    });
  });

  it("reads back the filters it writes, without categories it does not know", () => {
    const filters = bundleFiltersFromSearch({ contains: "pre-workout,sauces", shop: "boost" });
    expect(filters).toEqual({
      contains: ["pre-workout"],
      shops: ["boost"],
      brands: [],
      inStock: false,
    });
    expect(bundleFiltersFromSearch(bundleFiltersToSearch(filters))).toEqual(filters);
  });

  it("drops a sort it does not know", () => {
    expect(BundlesSearchSchema.parse({ sort: "cost" })).toEqual({});
  });
});

describe("resolveAmount", () => {
  it("accepts only a preset of the family", () => {
    expect(resolveAmount(500, "weight")).toBe(500);
    expect(resolveAmount(1000, "count")).toBe(120);
    expect(resolveAmount(undefined, "bars")).toBe(12);
  });

  it("picks from the amounts on offer", () => {
    expect(resolveAmount(250, "weight", [1000, 2000])).toBe(1000);
    expect(resolveAmount(undefined, "weight", [2000])).toBe(2000);
  });

  it("raises an amount below the smallest on offer to that one", () => {
    expect(resolveAmount(250, "weight", [500, 1000, 2000])).toBe(500);
    expect(resolveAmount(30, "count", [90, 120, 180, 240])).toBe(90);
    expect(resolveAmount(12, "weight", [500, 1000, 2000])).toBe(1000);
  });
});

describe("filters in the URL", () => {
  it("reads lists, a price range and the two switches", () => {
    const search = ListSearchSchema.parse({
      type: "isolate,nonsense",
      form: "powder,nonsense",
      shop: "boost,protein-malta",
      brand: 1883,
      size: "300-600",
      cost: "20-40",
      stock: 1,
      sale: "yes",
    });
    expect(filtersFromSearch(search)).toEqual({
      types: ["isolate"],
      forms: ["powder"],
      shops: ["protein-malta", "boost"],
      brands: ["1883"],
      sizes: ["300-600"],
      price: { minCents: 2000, maxCents: 4000 },
      inStock: true,
      onSale: false,
    });
  });

  it("reads open price ranges", () => {
    expect(filtersFromSearch({ cost: "0-40" }).price).toEqual({ minCents: null, maxCents: 4000 });
    expect(filtersFromSearch({ cost: "20-" }).price).toEqual({ minCents: 2000, maxCents: null });
    expect(filtersFromSearch({ cost: "cheap" }).price).toBeNull();
  });

  it("writes filters back, leaving out what narrows nothing", () => {
    const filters = filtersFromSearch({ shop: "boost", cost: "0-40", stock: 1 });
    expect(filtersToSearch(filters)).toEqual({
      type: undefined,
      form: undefined,
      shop: "boost",
      brand: undefined,
      size: undefined,
      cost: "0-40",
      stock: 1,
      sale: undefined,
    });
  });
});
