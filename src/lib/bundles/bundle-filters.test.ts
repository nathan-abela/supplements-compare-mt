import { describe, expect, it } from "vite-plus/test";

import {
  activeBundleFilters,
  bundleFacets,
  filterBundles,
  NO_BUNDLE_FILTERS,
  searchedBundles,
} from "./bundle-filters.ts";
import type { BundleFilters } from "./bundle-filters.ts";
import { priceBundles } from "./bundles.ts";
import { buildCatalogue } from "../catalogue/catalogue.ts";
import type { Bundle, Offer } from "../model/offer-schema.ts";

const offer = (handle: string, patch: Partial<Offer>): Offer => ({
  id: `j-supps:${handle}`,
  shop: "j-supps",
  url: "https://example.com",
  title: handle,
  brand: "Applied Nutrition",
  category: "protein",
  form: "powder",
  packSize: { family: "weight", amount: 1000 },
  packSizeFlags: [],
  flavours: [],
  priceCents: 2000,
  compareAtCents: null,
  inStock: true,
  imageUrl: null,
  productKey: null,
  ...patch,
});

const bundle = (handle: string, items: string[], inStock = true): Bundle => ({
  id: `j-supps:${handle}`,
  shop: "j-supps",
  url: "https://example.com",
  title: handle,
  priceCents: 3000,
  compareAtCents: null,
  inStock,
  imageUrl: null,
  items: items.map((item) => ({
    offerId: item === "Shaker" ? null : `j-supps:${item}`,
    label: item,
    quantity: 1,
  })),
});

const all = searchedBundles(
  priceBundles(
    buildCatalogue([
      {
        shop: "j-supps",
        checkedAt: "2026-12-23",
        offers: [
          offer("Whey", {}),
          offer("ABE", { category: "pre-workout" }),
          offer("Total War", { category: "pre-workout", brand: "Redcon1" }),
        ],
        bundles: [
          bundle("Junkie", ["ABE", "Shaker"]),
          bundle("Mixed", ["Whey", "Total War"]),
          bundle("Sold out", ["ABE", "Whey"], false),
          bundle("Mystery", []),
        ],
      },
    ]),
  ),
);
const titles = (found: typeof all): string[] => found.map(({ priced }) => priced.bundle.title);
const search = (text: string): typeof all =>
  searchedBundles(
    all.map(({ priced }) => priced),
    text,
  );
const filter = (patch: Partial<BundleFilters>, from = all): string[] =>
  titles(filterBundles(from, { ...NO_BUNDLE_FILTERS, ...patch }));

describe("searchedBundles", () => {
  it("finds a bundle by its title, by a product inside and by an item no shop lists", () => {
    expect(titles(search("junkie"))).toEqual(["Junkie"]);
    expect(titles(search("applied abe"))).toEqual(["Junkie", "Sold out"]);
    expect(titles(search("shaker"))).toEqual(["Junkie"]);
  });

  it("finds a bundle whose items have the words between them", () => {
    expect(titles(search("whey and total war"))).toEqual(["Mixed"]);
    expect(titles(search("whey creatine"))).toEqual([]);
  });

  it("finds every bundle without a search, also one with unknown contents", () => {
    expect(all).toHaveLength(4);
  });
});

describe("filterBundles", () => {
  it("wants one item to pass both the category and the brand", () => {
    expect(filter({ contains: ["pre-workout"] })).toEqual(["Junkie", "Mixed", "Sold out"]);
    expect(filter({ contains: ["pre-workout"], brands: ["applied-nutrition"] })).toEqual([
      "Junkie",
      "Sold out",
    ]);
  });

  it("wants an item for every category ticked", () => {
    expect(filter({ contains: ["pre-workout", "protein"] })).toEqual(["Mixed", "Sold out"]);
    expect(filter({ contains: ["pre-workout", "protein"], brands: ["redcon1"] })).toEqual([]);
  });

  it("looks only at the items the search found", () => {
    expect(filter({ contains: ["protein"] }, search("abe"))).toEqual([]);
  });

  it("filters on shop and stock", () => {
    expect(filter({ inStock: true })).toEqual(["Junkie", "Mixed", "Mystery"]);
    expect(filter({ shops: ["boost"] })).toEqual([]);
  });
});

describe("bundleFacets", () => {
  it("counts a category together with the ones already ticked", () => {
    const facets = bundleFacets(all, all, { ...NO_BUNDLE_FILTERS, contains: ["protein"] });
    expect(facets.contains.map(({ id, count }) => [id, count])).toEqual([
      ["protein", 2],
      ["pre-workout", 2],
    ]);
    expect(facets.brands.map(({ id, count }) => [id, count])).toEqual([["applied-nutrition", 2]]);
    expect(facets.shops).toEqual([{ id: "j-supps", label: "J Supps Malta", count: 2 }]);
  });
});

describe("activeBundleFilters", () => {
  it("names each filter and leaves it out of the rest", () => {
    const filters: BundleFilters = {
      ...NO_BUNDLE_FILTERS,
      contains: ["pre-workout"],
      brands: ["redcon1"],
    };
    const active = activeBundleFilters(filters, bundleFacets(all, all, filters).brands);
    expect(active.map(({ label }) => label)).toEqual(["Contains: Pre-workout", "Brand: Redcon1"]);
    expect(active[0].rest).toEqual({ ...filters, contains: [] });
  });
});
