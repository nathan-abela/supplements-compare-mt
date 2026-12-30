import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { AMOUNT_PRESETS } from "./products/amount.ts";
import { filterBundles, NO_BUNDLE_FILTERS, searchedBundles } from "./bundles/bundle-filters.ts";
import { bundlesWith, priceBundles, searchBundles } from "./bundles/bundles.ts";
import { buildCatalogue } from "./catalogue/catalogue.ts";
import type { Product } from "./catalogue/catalogue.ts";
import { CATEGORIES } from "./model/categories.ts";
import { flavourKey } from "./catalogue/flavours.ts";
import type { ShopSnapshot } from "./model/offer-schema.ts";
import { lowestCostKey, rankedFamily, sortRows, toRows } from "./products/product-list.ts";
import { sizesOf } from "./products/product-page.ts";
import { inFlavours } from "./products/flavour-prices.ts";
import { searchProducts } from "./search/text-search.ts";

/*
 * What a shopper does, tried on the prices in `data/snapshots`. The checks hold
 * for any crawl: they name well-known products, never a price or a count.
 */

const SNAPSHOTS = join(import.meta.dirname, "../../data/snapshots");
const snapshots = readdirSync(SNAPSHOTS).map(
  (name) => JSON.parse(readFileSync(join(SNAPSHOTS, name), "utf8")) as ShopSnapshot,
);
const catalogue = buildCatalogue(snapshots);
const { products } = catalogue;
const bundles = priceBundles(catalogue);

const search = (text: string): Product[] => searchProducts(products, text).products;
const keysOf = (found: Product[]): string[] => found.map(({ key }) => key);

describe("searching the way people type", () => {
  it.each([
    ["abe pre-workout", "abe preworkout"],
    ["critical whey 2 kg", "critical whey 2kg"],
    ["critical whey cookies and cream", "critical whey cookies n cream"],
    ["iso-xp", "iso xp"],
    ["omega-3", "omega 3"],
    ["beta-alanine", "beta alanine"],
    ["lion's mane", "lions mane"],
    ["creatine 500 g", "creatine 500g"],
    ["my protein", "myprotein"],
    ["my protein impact whey 1kg", "myprotein impact whey 1kg"],
    ["biotech usa", "biotechusa"],
  ])("finds the same for %s and %s", (one, other) => {
    expect(keysOf(search(one)).length).toBeGreaterThan(0);
    expect(keysOf(search(one))).toEqual(keysOf(search(other)));
  });

  it("finds a product by the title its shop gives it", () => {
    const offers = snapshots.flatMap((snapshot) => snapshot.offers);
    const tried = offers.filter((_, index) => index % 15 === 0);
    const missed = tried.filter(
      ({ id, title }) => !keysOf(search(title)).includes(catalogue.productKeys[id]),
    );
    expect(missed.length / tried.length).toBeLessThan(0.02);
  });

  it("finds whey sold under a name of its own for whey protein", () => {
    const found = search("whey protein").map(({ name }) => name);
    expect(found).toContain("Critical Whey");
  });
});

describe("buying more than one tub", () => {
  it("offers bundles of the tub that was searched for", () => {
    const matches = searchBundles(bundles, {
      text: "critical whey",
      listed: products,
      found: search("critical whey"),
      shops: [],
    });
    expect(matches[0]?.isMostlyFound).toBe(true);
    expect(matches[0]?.priced.lines.some(({ product }) => /whey/i.test(product?.name ?? ""))).toBe(
      true,
    );
  });

  it("shows a bundle on the page of every size of the tub", () => {
    for (const { lines } of bundles) {
      for (const { product } of lines) {
        if (!product) continue;
        for (const size of sizesOf(products, product)) {
          const keys = new Set(keysOf(sizesOf(products, size)));
          expect(bundlesWith(bundles, keys).length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("never calls the singles cheapest while another size costs less", () => {
    for (const { lines, singlesCents, anywhereCents } of bundles) {
      if (anywhereCents === null || singlesCents === null) continue;
      expect(anywhereCents).toBeLessThanOrEqual(singlesCents);
      for (const { otherSize, quantity, product, lineCents } of lines) {
        if (!otherSize) continue;
        expect(otherSize.price.inStock).toBe(true);
        expect(otherSize.plan.costCents).toBeLessThan(lineCents ?? 0);
        expect(otherSize.plan.got).toBeGreaterThanOrEqual(
          quantity * (product?.packSize?.amount ?? 0),
        );
      }
    }
  });
});

describe("looking for a bundle", () => {
  const all = searchedBundles(bundles);

  it("holds protein, creatine and pre-workout when all three are ticked", () => {
    const wanted = ["protein", "creatine", "pre-workout"] as const;
    const found = filterBundles(all, { ...NO_BUNDLE_FILTERS, contains: [...wanted] });
    expect(found.length).toBeGreaterThan(0);
    for (const { products: inside } of found) {
      expect(inside.map(({ category }) => category)).toEqual(expect.arrayContaining([...wanted]));
    }
  });

  it("finds two products named in one search", () => {
    const found = searchedBundles(bundles, "whey and creatine");
    expect(found.length).toBeGreaterThan(0);
    expect(found).toHaveLength(searchedBundles(bundles, "creatine whey").length);
  });
});

describe("trusting the lowest price", () => {
  it("keeps mass gainers out of the proteins", () => {
    const namesIn = (id: string): string[] =>
      products.filter(({ category }) => category === id).map(({ name }) => name);
    expect(namesIn("protein").filter((name) => /\b(?:mass|gainer)\b/i.test(name))).toEqual([]);
    expect(namesIn("mass-gainers")).toContain("Critical Mass Original");
  });

  it.each(CATEGORIES.map(({ id }) => id))("tags the cheapest product in stock in %s", (id) => {
    const listed = products.filter(({ category }) => category === id);
    const family = rankedFamily(listed);
    if (!family) return;
    for (const amount of AMOUNT_PRESETS[family].presets) {
      const rows = toRows(listed, family, amount);
      const lowest = rows.find(({ product }) => product.key === lowestCostKey(rows));
      const first = sortRows(rows, { key: "cost", descending: false }).find(
        ({ best }) => best.inStock,
      );
      expect(lowest?.best.inStock ?? true).toBe(true);
      expect(first?.plan?.costCents).toBe(lowest?.plan?.costCents);
    }
  });

  it("prices every flavour at a shop that sells it", () => {
    for (const product of products) {
      for (const name of product.flavours) {
        const { flavour, shops } = inFlavours(product, [name]);
        expect(flavour).toBe(name);
        const [{ shop, priceCents, inStock }] = shops;
        const sold = product.shops.find((price) => price.shop === shop)?.flavours;
        expect(sold).toContainEqual(expect.objectContaining({ name, priceCents, inStock }));
      }
    }
  });

  it("shows a searched flavour only at shops that sell it", () => {
    const [tub] = search("critical whey caramel latte 2kg");
    expect(tub.flavour).toBe("Caramel Latte");
    const all = products.find(({ key }) => key === tub.key);
    expect(tub.shops.length).toBeLessThan(all?.shops.length ?? 0);
    expect(tub.shops.every((shop) => shop.flavours?.some(({ name }) => name === tub.flavour))).toBe(
      true,
    );
  });

  it("keeps the usual price when a search names no flavour", () => {
    expect(search("critical whey 2kg").every(({ flavour }) => flavour === undefined)).toBe(true);
  });

  it("keeps two flavours apart when one shop sells both", () => {
    const seen = new Map<string, { id: string; asWritten: string }>();
    const merged: string[] = [];
    for (const { id, shop, flavours } of snapshots.flatMap(({ offers }) => offers)) {
      const key = catalogue.productKeys[id];
      for (const { name } of flavours) {
        const flavour = `${shop} ${key} ${flavourKey(name, key)}`;
        const asWritten = flavourKey(name, "");
        const known = seen.get(flavour);
        if (known && known.asWritten !== asWritten) merged.push(`${known.id} and ${id}: ${name}`);
        seen.set(flavour, { id, asWritten });
      }
    }
    expect(merged).toEqual([]);
  });
});
