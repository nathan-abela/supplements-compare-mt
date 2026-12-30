import * as z from "zod";

import { AMOUNT_PRESETS } from "../products/amount.ts";
import type { BundleFilters } from "../bundles/bundle-filters.ts";
import { BUNDLE_SORT_KEYS, DEFAULT_BUNDLE_SORT } from "../bundles/bundles.ts";
import type { BundleSort, BundleSortKey } from "../bundles/bundles.ts";
import { PROTEIN_TYPE_IDS } from "../catalogue/protein-types.ts";
import { CATEGORY_IDS } from "../model/categories.ts";
import type { ListFilters, PriceRange } from "./list-filters.ts";
import { SORT_KEYS } from "../products/product-list.ts";
import type { Sort, SortKey } from "../products/product-list.ts";
import { SHOP_IDS, shopByUrl } from "../model/shops.ts";
import { FORMS } from "../model/units.ts";
import type { UnitFamily } from "../model/units.ts";

/** Every category at once. It mixes unit families, so nothing in it is ranked by amount. */
export const ALL_CATEGORIES = "all";
/** The products saved in this browser, whatever their category. Only the visitor's own list, so a shared link shows theirs. */
export const FAVOURITES = "favourites";
export const DEFAULT_CATEGORY = "protein";
export const VIEWS = ["list", "grid"] as const;
export type View = (typeof VIEWS)[number];

const SORT_VALUES = SORT_KEYS.flatMap((key) => [key, `-${key}`] as const);

/**
 * A comma separated list or a range. The router reads a value that looks like
 * a number as one, ex. a brand called "1883", so those are turned back.
 */
const text = z
  .union([z.string().min(1), z.number().transform(String)])
  .optional()
  .catch(undefined);
const flag = z.literal(1).optional().catch(undefined);

/**
 * The list's state as it sits in the URL. Anything that does not parse falls
 * back to its default, so an old or hand-edited link still opens.
 */
export const ListSearchSchema = z.object({
  cat: z
    .enum([ALL_CATEGORIES, FAVOURITES, ...CATEGORY_IDS])
    .default(DEFAULT_CATEGORY)
    .catch(DEFAULT_CATEGORY),
  /** Search text, see `matchesSearch`, or a link to a shop's product page. */
  q: z.string().trim().min(1).optional().catch(undefined),
  /** Target amount in the ranked family's base unit, ex. 1000 for 1kg. */
  amount: z.number().positive().optional().catch(undefined),
  /** A sort key, with a leading "-" for descending. */
  sort: z.enum(SORT_VALUES).optional().catch(undefined),
  view: z.enum(VIEWS).optional().catch(undefined),
  /** Protein types, ex. "whey,isolate". */
  type: text,
  /** Forms, ex. "powder,capsules". */
  form: text,
  /** Shop ids, ex. "protein-malta,boost". */
  shop: text,
  /** Brand slugs, ex. "applied-nutrition". */
  brand: text,
  /** Pack size bucket ids of the ranked family, ex. "300-600". */
  size: text,
  /** What the amount costs, as a range in euros, ex. "20-40". "0-40" has no low end and "20-" no high end. */
  cost: text,
  /** In stock only. */
  stock: flag,
  /** On sale only. */
  sale: flag,
});

export type ListSearch = z.infer<typeof ListSearchSchema>;

/** The URL keys that change the list. Any other, ex. a tracking parameter, leaves it as it opens. */
export const LIST_SEARCH_KEYS = Object.keys(ListSearchSchema.shape);

/**
 * What a category link carries over from the page it sits on. Another page's
 * value under the same key, ex. the bundles list's sort, is dropped. So is a
 * pasted shop link, which lists the same products in every category.
 */
export const CarriedSearchSchema = ListSearchSchema.pick({
  q: true,
  sort: true,
  view: true,
  shop: true,
  stock: true,
  sale: true,
}).transform(({ q, ...carried }) => (q && !shopByUrl(q) ? { q, ...carried } : carried));

/** A product page's state in the URL. */
export const ProductSearchSchema = ListSearchSchema.pick({ amount: true }).extend({
  /** The slug of the flavour it is priced for, ex. "vanilla-ice-cream". */
  flavour: text,
});

export type ProductSearch = z.infer<typeof ProductSearchSchema>;

const BUNDLE_SORT_VALUES = BUNDLE_SORT_KEYS.flatMap((key) => [key, `-${key}`] as const);

/** The bundles list's state in the URL. */
export const BundlesSearchSchema = z.object({
  /** A bundle sort key, with a leading "-" for descending. */
  sort: z.enum(BUNDLE_SORT_VALUES).optional().catch(undefined),
  /** Search text, see `searchedBundles`. */
  q: ListSearchSchema.shape.q,
  /** Categories of the items inside, ex. "protein,creatine". */
  contains: text,
  shop: text,
  brand: text,
  stock: flag,
});

/** What the link to the bundles carries over from a product list: the words and the filters both lists have. */
export const BundlesCarriedSearchSchema = BundlesSearchSchema.pick({
  q: true,
  shop: true,
  brand: true,
  stock: true,
}).transform(({ q, ...carried }) => (q && !shopByUrl(q) ? { q, ...carried } : carried));

export type BundlesSearch = z.infer<typeof BundlesSearchSchema>;

/** The sort the bundles list uses: the one in the URL, else the biggest saving first. */
export function resolveBundleSort(value: BundlesSearch["sort"]): BundleSort {
  if (!value) return DEFAULT_BUNDLE_SORT;
  return { key: value.replace("-", "") as BundleSortKey, descending: value.startsWith("-") };
}

/** A bundle sort as its URL value, or undefined when it is the default. */
export function bundleSortValue({ key, descending }: BundleSort): BundlesSearch["sort"] {
  const isDefault =
    key === DEFAULT_BUNDLE_SORT.key && descending === DEFAULT_BUNDLE_SORT.descending;
  if (isDefault) return undefined;
  return descending ? `-${key}` : key;
}

/**
 * The sort a list uses: the one in the URL when the list can be sorted that
 * way, else cost for a ranked list and name for one without a unit family.
 */
export function resolveSort(value: ListSearch["sort"], family: UnitFamily | null): Sort {
  const key = value?.replace("-", "") as SortKey | undefined;
  const needsFamily = key === "cost" || key === "unit";
  if (!key || (needsFamily && !family)) return { key: family ? "cost" : "name", descending: false };
  return { key, descending: value?.startsWith("-") ?? false };
}

/** A sort as its URL value, or undefined when it is the list's default. */
export function sortValue(sort: Sort, family: UnitFamily | null): ListSearch["sort"] {
  const fallback = resolveSort(undefined, family);
  if (sort.key === fallback.key && sort.descending === fallback.descending) return undefined;
  return sort.descending ? `-${sort.key}` : sort.key;
}

/**
 * The amount prices are worked out for: the one in the URL when it is on
 * offer, or the family's default, or the smallest on offer when the default is
 * not. A preset below the smallest on offer, ex. 250g for a 500g tub, becomes
 * that smallest one, since both cost the same one pack.
 *
 * @param offered The amounts to pick from. The family's presets when left out.
 */
export function resolveAmount(
  value: number | undefined,
  family: UnitFamily,
  offered: readonly number[] = AMOUNT_PRESETS[family].presets,
): number {
  const { presets, default: fallback } = AMOUNT_PRESETS[family];
  if (value !== undefined && offered.includes(value)) return value;
  if (value !== undefined && presets.includes(value) && value < offered[0]) return offered[0];
  return offered.includes(fallback) ? fallback : offered[0];
}

/** The URL keys that hold filters. Clearing these clears every filter. */
export type FilterSearch = Pick<
  ListSearch,
  "type" | "form" | "shop" | "brand" | "size" | "cost" | "stock" | "sale"
>;

const PRICE_RANGE = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)?$/;

function listOf(value: string | undefined): string[] {
  return value?.split(",").filter(Boolean) ?? [];
}

function known<Id extends string>(value: string | undefined, ids: readonly Id[]): Id[] {
  return ids.filter((id) => listOf(value).includes(id));
}

function priceOf(value: string | undefined): PriceRange | null {
  const [, low, high] = value?.match(PRICE_RANGE) ?? [];
  if (low === undefined) return null;
  const minCents = Math.round(Number(low) * 100);
  return {
    minCents: minCents === 0 ? null : minCents,
    maxCents: high === undefined ? null : Math.round(Number(high) * 100),
  };
}

/** The filters a URL asks for. Types, forms and shops that do not exist are dropped. */
export function filtersFromSearch(search: FilterSearch): ListFilters {
  return {
    types: known(search.type, PROTEIN_TYPE_IDS),
    forms: known(search.form, FORMS),
    shops: known(search.shop, SHOP_IDS),
    brands: listOf(search.brand),
    sizes: listOf(search.size),
    price: priceOf(search.cost),
    inStock: search.stock === 1,
    onSale: search.sale === 1,
  };
}

/** Every filter key, present even when undefined, so writing it to the URL removes what was there. */
export interface FilterSearchPatch {
  type: string | undefined;
  form: string | undefined;
  shop: string | undefined;
  brand: string | undefined;
  size: string | undefined;
  cost: string | undefined;
  stock: 1 | undefined;
  sale: 1 | undefined;
}

/** Filters as URL values. A filter that narrows nothing is undefined, which leaves its key out. */
export function filtersToSearch(filters: ListFilters): FilterSearchPatch {
  const { types, forms, shops, brands, sizes, price, inStock, onSale } = filters;
  const euros = (cents: number | null): string => (cents === null ? "" : String(cents / 100));
  return {
    type: types.join(",") || undefined,
    form: forms.join(",") || undefined,
    shop: shops.join(",") || undefined,
    brand: brands.join(",") || undefined,
    size: sizes.join(",") || undefined,
    cost: price ? `${euros(price.minCents) || "0"}-${euros(price.maxCents)}` : undefined,
    stock: inStock ? 1 : undefined,
    sale: onSale ? 1 : undefined,
  };
}

/** The bundle filters a URL asks for. Categories and shops that do not exist are dropped. */
export function bundleFiltersFromSearch(
  search: Pick<BundlesSearch, "contains" | "shop" | "brand" | "stock">,
): BundleFilters {
  return {
    contains: known(search.contains, CATEGORY_IDS),
    shops: known(search.shop, SHOP_IDS),
    brands: listOf(search.brand),
    inStock: search.stock === 1,
  };
}

/** Bundle filters as URL values. A filter that narrows nothing is undefined, which leaves its key out. */
export function bundleFiltersToSearch({ contains, shops, brands, inStock }: BundleFilters): Record<
  "contains" | "shop" | "brand",
  string | undefined
> & {
  stock: 1 | undefined;
} {
  return {
    contains: contains.join(",") || undefined,
    shop: shops.join(",") || undefined,
    brand: brands.join(",") || undefined,
    stock: inStock ? 1 : undefined,
  };
}

/** An amount as it sits in the URL: left out when it is the family's default. */
export function amountValue(amount: number, family: UnitFamily | null): number | undefined {
  return family && amount !== AMOUNT_PRESETS[family].default ? amount : undefined;
}
