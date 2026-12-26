import { linesFound } from "./bundles.ts";
import type { PricedBundle } from "./bundles.ts";
import type { Product } from "../catalogue/catalogue.ts";
import { CATEGORIES } from "../model/categories.ts";
import type { CategoryId } from "../model/categories.ts";
import { brandSlug } from "../search/list-filters.ts";
import type { ActiveFilter, FilterOption } from "../search/list-filters.ts";
import { SHOPS, shopById } from "../model/shops.ts";
import type { ShopId } from "../model/shops.ts";
import { parseQuery } from "../search/text-search.ts";

/** What the visitor narrowed the bundles down to. Empty lists filter nothing. */
export interface BundleFilters {
  /** Categories of the items inside. A bundle needs all of them. */
  contains: CategoryId[];
  shops: ShopId[];
  /** Brand slugs of the items inside, see `brandSlug`. */
  brands: string[];
  inStock: boolean;
}

export const NO_BUNDLE_FILTERS: BundleFilters = {
  contains: [],
  shops: [],
  brands: [],
  inStock: false,
};

/** A bundle with the products inside that the search is about, which the filters then look at. */
export interface SearchedBundle {
  priced: PricedBundle;
  products: Product[];
}

/** The bundles a search finds, each with the products `linesFound` keeps. No text finds every bundle. */
export function searchedBundles(priced: PricedBundle[], text = ""): SearchedBundle[] {
  const query = parseQuery(text);
  return priced.flatMap((candidate) => {
    const lines = linesFound(candidate, query);
    if (!lines) return [];
    return [{ priced: candidate, products: lines.flatMap(({ product }) => product ?? []) }];
  });
}

/**
 * The bundles that pass every filter. Every category in Contains needs an item
 * of its own, so protein and creatine finds the bundles that hold both. That
 * item also has to pass Brand, so pre-workout by Applied Nutrition does not find
 * a bundle with its whey and another brand's pre-workout.
 */
export function filterBundles(
  searched: SearchedBundle[],
  { contains, shops, brands, inStock }: BundleFilters,
): SearchedBundle[] {
  const isOfBrand = (product: Product): boolean =>
    brands.length === 0 || brands.includes(brandSlug(product) ?? "");
  return searched.filter(({ priced: { bundle }, products }) => {
    const ofBrand = products.filter(isOfBrand);
    return (
      (shops.length === 0 || shops.includes(bundle.shop)) &&
      (!inStock || bundle.inStock) &&
      (brands.length === 0 || ofBrand.length > 0) &&
      contains.every((id) => ofBrand.some((product) => product.category === id))
    );
  });
}

/** Every group's choices, counted in bundles with the other groups' filters applied. */
export interface BundleFacets {
  /** In the order of `CATEGORIES`. */
  contains: FilterOption<CategoryId>[];
  /** Most bundles first. */
  shops: FilterOption<ShopId>[];
  /** Most bundles first. */
  brands: FilterOption[];
}

/**
 * The choices of every filter group. Only shops and categories with a bundle in
 * `all` are offered. A brand in force is always listed, so it can be turned off.
 *
 * @param all Every bundle, before the search.
 */
export function bundleFacets(
  all: SearchedBundle[],
  searched: SearchedBundle[],
  filters: BundleFilters,
): BundleFacets {
  const count = (patch: Partial<BundleFilters>): number =>
    filterBundles(searched, { ...filters, ...patch }).length;
  const products = all.flatMap((candidate) => candidate.products);
  const categories = new Set(products.map(({ category }) => category));
  const shops = new Set(all.map(({ priced }) => priced.bundle.shop));
  const brandNames = new Map(filters.brands.map((slug) => [slug, slug]));
  for (const product of products) {
    const slug = brandSlug(product);
    if (slug && product.brand) brandNames.set(slug, product.brand);
  }
  return {
    contains: CATEGORIES.filter(({ id }) => categories.has(id)).map(({ id, label }) => ({
      id,
      label,
      count: count({ contains: [...new Set([...filters.contains, id])] }),
    })),
    shops: SHOPS.filter(({ id }) => shops.has(id) || filters.shops.includes(id))
      .map(({ id, name }) => ({ id, label: name, count: count({ shops: [id] }) }))
      .toSorted((a, b) => b.count - a.count),
    brands: [...brandNames]
      .map(([id, label]) => ({ id, label, count: count({ brands: [id] }) }))
      .filter(({ id, count: found }) => found > 0 || filters.brands.includes(id))
      .toSorted((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
  };
}

/** Every filter in force, in the sidebar's order, as the removable chips above the list. */
export function activeBundleFilters(
  filters: BundleFilters,
  brands: FilterOption[],
): ActiveFilter<BundleFilters>[] {
  const labels = new Map([...CATEGORIES, ...brands].map(({ id, label }) => [id as string, label]));
  return [
    ...filters.contains.map((id) => ({
      key: `contains:${id}`,
      label: `Contains: ${labels.get(id) ?? id}`,
      rest: { ...filters, contains: filters.contains.filter((other) => other !== id) },
    })),
    ...filters.shops.map((id) => ({
      key: `shop:${id}`,
      label: `Shop: ${shopById(id).name}`,
      rest: { ...filters, shops: filters.shops.filter((other) => other !== id) },
    })),
    ...filters.brands.map((id) => ({
      key: `brand:${id}`,
      label: `Brand: ${labels.get(id) ?? id}`,
      rest: { ...filters, brands: filters.brands.filter((other) => other !== id) },
    })),
    ...(filters.inStock
      ? [{ key: "stock", label: "In stock", rest: { ...filters, inStock: false } }]
      : []),
  ];
}
