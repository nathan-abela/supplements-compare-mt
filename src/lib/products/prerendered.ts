import { presetsIn } from "./amount.ts";
import { FIRST_ROWS, listRows } from "./product-list.ts";
import type { ListRow } from "./product-list.ts";
import type { Catalogue } from "../catalogue/catalogue.ts";
import type { UnitFamily } from "../model/units.ts";
import { bundleFacets, NO_BUNDLE_FILTERS, searchedBundles } from "../bundles/bundle-filters.ts";
import type { BundleFacets } from "../bundles/bundle-filters.ts";
import { priceBundles } from "../bundles/bundles.ts";
import { CATEGORY_IDS } from "../model/categories.ts";
import type { CategoryId } from "../model/categories.ts";
import {
  BRANDS_SHOWN,
  familyFor,
  filterFacets,
  NO_FILTERS,
  rowCount,
} from "../search/list-filters.ts";
import type { FilterFacets } from "../search/list-filters.ts";
import { DEFAULT_CATEGORY, resolveAmount, resolveSort } from "../search/list-search.ts";

/** How many brands a filter skeleton is drawn from. One more than show at first, for the brand search and "Show all". */
const SKELETON_BRANDS = BRANDS_SHOWN + 1;

/** How many rows each list of the category menu has. */
export type CategoryCounts = Record<CategoryId | "all" | "bundles", number>;

export function countCategories({
  products,
  bundles,
}: Pick<Catalogue, "products" | "bundles">): CategoryCounts {
  const counts = CATEGORY_IDS.map((id) => [
    id,
    rowCount(products.filter(({ category }) => category === id)),
  ]);
  return {
    ...(Object.fromEntries(counts) as Record<CategoryId, number>),
    all: rowCount(products),
    bundles: bundles.length,
  };
}

/** What the bundles' filter skeleton is drawn from. */
export function buildBundleFacets(catalogue: Catalogue): BundleFacets {
  const all = searchedBundles(priceBundles(catalogue));
  const facets = bundleFacets(all, all, NO_BUNDLE_FILTERS);
  return { ...facets, brands: facets.brands.slice(0, SKELETON_BRANDS) };
}

/** The start of the list as it opens without a search or a filter, small enough to sit in the page's HTML. */
export interface FrontList {
  rows: ListRow[];
  family: UnitFamily | null;
  amount: number;
  /** As in `lowestCostKey`, over the whole list. */
  lowestKey: string | null;
  /** How many rows and offers the whole list has. */
  rowCount: number;
  offerCount: number;
  checkedAt: string;
  /** What the filter skeleton is drawn from. */
  facets: FilterFacets;
}

export function buildFrontList({
  products,
  checkedAt,
}: Pick<Catalogue, "products" | "checkedAt">): FrontList {
  const listed = products.filter(({ category }) => category === DEFAULT_CATEGORY);
  const family = familyFor(listed, []);
  const amount = family ? resolveAmount(undefined, family, presetsIn(family, DEFAULT_CATEGORY)) : 0;
  const { rows, lowestKey, offerCount } = listRows(
    listed,
    family,
    amount,
    resolveSort(undefined, family),
  );
  const facets = filterFacets(listed, NO_FILTERS, family, amount);
  return {
    rows: rows.slice(0, FIRST_ROWS),
    family,
    amount,
    lowestKey,
    rowCount: rows.length,
    offerCount,
    checkedAt,
    facets: { ...facets, brands: facets.brands.slice(0, SKELETON_BRANDS) },
  };
}
