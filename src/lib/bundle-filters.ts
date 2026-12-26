import type { PricedBundle } from "./bundles.ts";
import type { Product } from "./catalogue.ts";
import { CATEGORIES } from "./categories.ts";
import type { CategoryId } from "./categories.ts";
import { brandSlug } from "./list-filters.ts";
import type { ActiveFilter, FilterOption } from "./list-filters.ts";
import { matchesSearch } from "./product-list.ts";
import { SHOPS, shopById } from "./shops.ts";
import type { ShopId } from "./shops.ts";

/** What the visitor narrowed the bundles down to. Empty lists filter nothing. */
export interface BundleFilters {
  /** Categories of the items inside. */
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

function hasWords(text: string, words: string[]): boolean {
  const lower = text.toLowerCase();
  return words.every((word) => lower.includes(word));
}

/**
 * The bundles a search finds: by the title, which keeps every product inside,
 * or by an item, which keeps only the ones found. No text finds every bundle.
 */
export function searchedBundles(priced: PricedBundle[], text = ""): SearchedBundle[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return priced.flatMap((candidate) => {
    const isNamed = hasWords(candidate.bundle.title, words);
    const lines = isNamed
      ? candidate.lines
      : candidate.lines.filter(({ product, label }) =>
          product ? matchesSearch(product, text) : hasWords(label, words),
        );
    if (!isNamed && lines.length === 0) return [];
    return [{ priced: candidate, products: lines.flatMap(({ product }) => product ?? []) }];
  });
}

/**
 * The bundles that pass every filter. One item has to pass both Contains and
 * Brand, so pre-workout by Applied Nutrition does not find a bundle with its
 * whey and another brand's pre-workout.
 */
export function filterBundles(
  searched: SearchedBundle[],
  { contains, shops, brands, inStock }: BundleFilters,
): SearchedBundle[] {
  const isAboutItems = contains.length > 0 || brands.length > 0;
  const passes = (product: Product): boolean =>
    (contains.length === 0 || contains.some((id) => id === product.category)) &&
    (brands.length === 0 || brands.includes(brandSlug(product) ?? ""));
  return searched.filter(
    ({ priced: { bundle }, products }) =>
      (shops.length === 0 || shops.includes(bundle.shop)) &&
      (!inStock || bundle.inStock) &&
      (!isAboutItems || products.some(passes)),
  );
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
      count: count({ contains: [id] }),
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
