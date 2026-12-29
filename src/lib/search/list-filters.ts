import { formatAmount, planFor } from "../products/amount.ts";
import type { Product } from "../catalogue/catalogue.ts";
import { PROTEIN_TYPES } from "../catalogue/protein-types.ts";
import type { ProteinType } from "../catalogue/protein-types.ts";
import { formatEuro } from "../money.ts";
import { rankedFamily, rowKey, salePercent } from "../products/product-list.ts";
import { SHOPS, shopById } from "../model/shops.ts";
import type { ShopId } from "../model/shops.ts";
import { slugify } from "../slug.ts";
import { FORMS } from "../model/units.ts";
import type { Form, UnitFamily } from "../model/units.ts";

/** A range in cents of what the chosen amount costs in whole packs. A null end is open. */
export interface PriceRange {
  minCents: number | null;
  /** Exclusive, so ranges that share an end do not overlap. */
  maxCents: number | null;
}

/** What the visitor narrowed a category down to. Empty lists and nulls filter nothing. */
export interface ListFilters {
  types: ProteinType[];
  forms: Form[];
  shops: ShopId[];
  /** Brand slugs, see `brandSlug`. */
  brands: string[];
  /** Ids of `SIZE_BUCKETS` of the ranked family. */
  sizes: string[];
  price: PriceRange | null;
  inStock: boolean;
  onSale: boolean;
}

/** How many brands the filters show before "Show all". Ticked ones always show. */
export const BRANDS_SHOWN = 6;

export const NO_FILTERS: ListFilters = {
  types: [],
  forms: [],
  shops: [],
  brands: [],
  sizes: [],
  price: null,
  inStock: false,
  onSale: false,
};

export const FORM_LABELS: Record<Form, string> = {
  powder: "Powder",
  capsules: "Capsules",
  tablets: "Tablets",
  softgels: "Softgels",
  gummies: "Gummies",
  bar: "Bars",
  drink: "Drinks",
  liquid: "Liquid",
  other: "Other",
};

/** A pack size range in the family's base unit. `min` is inclusive, `max` exclusive, null is open. */
export interface SizeBucket {
  id: string;
  label: string;
  min: number | null;
  max: number | null;
}

export const SIZE_BUCKETS: Record<UnitFamily, SizeBucket[]> = {
  weight: [
    { id: "under-300", label: "Under 300g", min: null, max: 300 },
    { id: "300-600", label: "300-600g", min: 300, max: 600 },
    { id: "600-1500", label: "600g-1.5kg", min: 600, max: 1500 },
    { id: "over-1500", label: "Over 1.5kg", min: 1500, max: null },
  ],
  count: [
    { id: "under-60", label: "Under 60", min: null, max: 60 },
    { id: "60-120", label: "60-119", min: 60, max: 120 },
    { id: "over-120", label: "120 or more", min: 120, max: null },
  ],
  bars: [
    { id: "single", label: "Single bar", min: null, max: 2 },
    { id: "box", label: "Box", min: 2, max: null },
  ],
  drinks: [
    { id: "single", label: "Single drink", min: null, max: 2 },
    { id: "box", label: "Pack", min: 2, max: null },
  ],
  volume: [
    { id: "under-100", label: "Under 100ml", min: null, max: 100 },
    { id: "100-500", label: "100-499ml", min: 100, max: 500 },
    { id: "over-500", label: "500ml or more", min: 500, max: null },
  ],
};

/** The brand as it sits in the URL, ex. "applied-nutrition". Null for a product without a brand. */
export function brandSlug({ brand }: Product): string | null {
  return brand ? slugify(brand) : null;
}

/**
 * The unit family a list is ranked in once Form is chosen: the family most
 * listings of those forms are sold in. Only Form moves it, so ticking a shop
 * or a brand never changes what the prices are compared on.
 */
export function familyFor(products: Product[], forms: Form[]): UnitFamily | null {
  return rankedFamily(products.filter((product) => hasForm(product, forms)));
}

function hasForm({ form }: Product, forms: Form[]): boolean {
  return forms.length === 0 || (form !== null && forms.includes(form));
}

function hasType({ proteinType }: Product, types: ProteinType[]): boolean {
  return types.length === 0 || (proteinType !== undefined && types.includes(proteinType));
}

function inBucket(amount: number, { min, max }: SizeBucket): boolean {
  return (min === null || amount >= min) && (max === null || amount < max);
}

function hasSize({ packSize }: Product, sizes: string[], family: UnitFamily | null): boolean {
  const buckets = family ? SIZE_BUCKETS[family].filter((bucket) => sizes.includes(bucket.id)) : [];
  if (buckets.length === 0) return true;
  return packSize?.family === family && buckets.some((bucket) => inBucket(packSize.amount, bucket));
}

/** What the amount costs at the product's shown shop, or null when it is not sold in the family. */
function costOf(
  { packSize, shops }: Product,
  family: UnitFamily | null,
  amount: number,
): number | null {
  return packSize?.family === family
    ? planFor(packSize.amount, shops[0].priceCents, amount).costCents
    : null;
}

function inPriceRange(cents: number | null, { minCents, maxCents }: PriceRange): boolean {
  if (cents === null) return false;
  return (minCents === null || cents >= minCents) && (maxCents === null || cents < maxCents);
}

/** A reduced price counts only while it can be bought, which is also when a row shows it. */
function isReduced({ shops: [best] }: Product): boolean {
  return best.inStock && (salePercent(best) ?? 0) > 0;
}

/**
 * The products that pass every filter. With shops ticked, a product keeps only
 * those shops' prices, so the price it shows and is ranked by is one the
 * visitor can use. Stock, sale and cost are then judged on that price.
 *
 * @param family The family costs and pack sizes are read in, see `familyFor`.
 * @param amount The amount the price range is for, in the family's base unit.
 */
export function filterProducts(
  products: Product[],
  filters: ListFilters,
  family: UnitFamily | null,
  amount: number,
): Product[] {
  const { types, forms, shops, brands, sizes, price, inStock, onSale } = filters;
  return products
    .map((product) =>
      shops.length === 0
        ? product
        : { ...product, shops: product.shops.filter(({ shop }) => shops.includes(shop)) },
    )
    .filter(
      (product) =>
        product.shops.length > 0 &&
        hasType(product, types) &&
        hasForm(product, forms) &&
        (brands.length === 0 || brands.includes(brandSlug(product) ?? "")) &&
        hasSize(product, sizes, family) &&
        (!inStock || product.shops[0].inStock) &&
        (!onSale || isReduced(product)) &&
        (!price || inPriceRange(costOf(product, family, amount), price)),
    );
}

/** One choice of a filter group, with how many products it would list. */
export interface FilterOption<Id extends string = string> {
  id: Id;
  label: string;
  count: number;
}

/**
 * Costs as bars of equal width. The last bar also holds everything above
 * it, so a few dear outliers do not flatten the rest.
 */
export interface PriceHistogram {
  /** The low end of the first bar, in cents. */
  startCents: number;
  /** The width of one bar, in cents. */
  stepCents: number;
  /** Products per bar. Empty when nothing has a cost. */
  bars: number[];
  /** The highest cost, which can sit far above the last bar's low end. */
  maxCents: number;
}

/** Every group's choices for the sidebar, counted with the other groups' filters applied. */
export interface FilterFacets {
  /** Empty unless every product listed is a protein. */
  types: FilterOption<ProteinType>[];
  forms: FilterOption<Form>[];
  /** Most products first, then in the order of `SHOPS`. */
  shops: FilterOption<ShopId>[];
  /** Most products first. */
  brands: FilterOption[];
  sizes: FilterOption[];
  histogram: PriceHistogram;
}

const MIN_BARS = 5;
const MAX_BARS = 20;
/** The share of costs the bars are spread over. The rest lands in the last bar. */
const SPREAD_SHARE = 0.95;

/** The smallest of 1, 2 and 5 times a power of ten that is at least `cents`. */
function roundStep(cents: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(cents, 1)));
  return [1, 2, 5, 10].map((factor) => factor * magnitude).find((step) => step >= cents) ?? 1;
}

/** How many bars suit a number of prices: twice its square root, so a short list is not mostly gaps. */
function barsFor(priceCount: number): number {
  return Math.min(MAX_BARS, Math.max(MIN_BARS, Math.ceil(2 * Math.sqrt(priceCount))));
}

/**
 * Spreads costs, in cents, over bars with a round width. The fewer the
 * prices, the fewer and wider the bars, and never more than 20.
 */
export function priceHistogram(costs: number[]): PriceHistogram {
  if (costs.length === 0) return { startCents: 0, stepCents: 1, bars: [], maxCents: 0 };
  const sorted = costs.toSorted((a, b) => a - b);
  const spreadEnd = sorted[Math.ceil(sorted.length * SPREAD_SHARE) - 1];
  const stepCents = roundStep((spreadEnd - sorted[0]) / barsFor(sorted.length));
  const startCents = Math.floor(sorted[0] / stepCents) * stepCents;
  const lastBar = Math.min(MAX_BARS - 1, Math.floor((spreadEnd - startCents) / stepCents));
  const bars = Array.from({ length: lastBar + 1 }, () => 0);
  for (const cents of sorted) {
    bars[Math.min(lastBar, Math.floor((cents - startCents) / stepCents))] += 1;
  }
  return { startCents, stepCents, bars, maxCents: sorted.at(-1) ?? 0 };
}

/**
 * A price range as the two bar edges it covers, 0 to the number of bars.
 * An open end sits at the outer edge. A range picked on other bars is widened to
 * the edges around it, and always covers at least one bar.
 */
export function rangeToEdges(
  price: PriceRange | null,
  histogram: PriceHistogram,
): [number, number] {
  const { startCents, stepCents, bars } = histogram;
  const barsBelow = (cents: number): number => (cents - startCents) / stepCents;
  const minCents = price?.minCents ?? null;
  const maxCents = price?.maxCents ?? null;
  const lowest = minCents === null ? 0 : Math.floor(barsBelow(minCents));
  const low = Math.max(0, Math.min(bars.length - 1, lowest));
  const highest = maxCents === null ? bars.length : Math.ceil(barsBelow(maxCents));
  return [low, Math.min(bars.length, Math.max(low + 1, highest))];
}

/** The price range between two bar edges. Null when it covers every bar. */
export function edgesToRange(
  [low, high]: readonly number[],
  { startCents, stepCents, bars }: PriceHistogram,
): PriceRange | null {
  if (low <= 0 && high >= bars.length) return null;
  return {
    minCents: low <= 0 ? null : startCents + low * stepCents,
    maxCents: high >= bars.length ? null : startCents + high * stepCents,
  };
}

/** How many rows a list makes of the products. A bar and its box share one, see `rowKey`. */
export function rowCount(products: Product[]): number {
  return new Set(products.map(rowKey)).size;
}

/** The rows per id, ex. per brand. Products without an id are left out. */
function countRowsBy<Id extends string>(
  products: Product[],
  idOf: (product: Product) => Id | null,
): Map<Id, number> {
  const grouped = new Map<Id, Product[]>();
  for (const product of products) {
    const id = idOf(product);
    if (id !== null) grouped.set(id, [...(grouped.get(id) ?? []), product]);
  }
  return new Map([...grouped].map(([id, group]) => [id, rowCount(group)]));
}

/**
 * The choices of every filter group. A group's counts ignore its own filter,
 * so they say how many rows ticking one more choice would list. Form is counted without
 * pack size and cost, which mean something else in another family. What is
 * in force is always listed, even with no match left, so it can be turned off.
 */
export function filterFacets(
  products: Product[],
  filters: ListFilters,
  family: UnitFamily | null,
  amount: number,
): FilterFacets {
  const without = (patch: Partial<ListFilters>): Product[] =>
    filterProducts(products, { ...filters, ...patch }, family, amount);

  const isAllProtein = products.every(({ proteinType }) => proteinType !== undefined);
  const typeCounts = countRowsBy(
    isAllProtein ? without({ types: [] }) : [],
    ({ proteinType }) => proteinType ?? null,
  );
  const formCounts = countRowsBy(
    without({ forms: [], sizes: [], price: null }),
    ({ form }) => form,
  );
  const brandCounts = countRowsBy(without({ brands: [] }), brandSlug);
  for (const id of filters.brands) if (!brandCounts.has(id)) brandCounts.set(id, 0);
  const brandNames = new Map(products.map((product) => [brandSlug(product), product.brand]));
  const sized = without({ sizes: [] });
  const costsOf = (found: Product[]): number[] =>
    found.map((product) => costOf(product, family, amount)).filter((cents) => cents !== null);
  const histogram = priceHistogram(costsOf(without({ price: null })));
  const needsWiderBars = filters.price !== null && histogram.bars.length < 2;

  return {
    types: PROTEIN_TYPES.filter(({ id }) => typeCounts.has(id) || filters.types.includes(id)).map(
      ({ id, label }) => ({ id, label, count: typeCounts.get(id) ?? 0 }),
    ),
    forms: FORMS.filter((id) => formCounts.has(id) || filters.forms.includes(id))
      .map((id) => ({ id, label: FORM_LABELS[id], count: formCounts.get(id) ?? 0 }))
      .sort((a, b) => b.count - a.count || FORMS.indexOf(a.id) - FORMS.indexOf(b.id)),
    shops: SHOPS.map(({ id, name }) => ({
      id,
      label: name,
      count: rowCount(without({ shops: [id] })),
    })).toSorted((a, b) => b.count - a.count),
    brands: [...brandCounts]
      .map(([id, count]) => ({ id, label: brandNames.get(id) ?? id, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    sizes: (family ? SIZE_BUCKETS[family] : []).map((bucket) => ({
      id: bucket.id,
      label: bucket.label,
      count: rowCount(
        sized.filter(
          ({ packSize }) => packSize?.family === family && inBucket(packSize.amount, bucket),
        ),
      ),
    })),
    histogram: needsWiderBars
      ? priceHistogram(costsOf(filterProducts(products, NO_FILTERS, family, amount)))
      : histogram,
  };
}

/** One filter in force, as the removable chip under the toolbar. */
export interface ActiveFilter<Filters = ListFilters> {
  /** Unique among the active filters, ex. "shop:boost". */
  key: string;
  label: string;
  /** The filters with this one taken out. */
  rest: Filters;
}

function priceLabel(
  { minCents, maxCents }: PriceRange,
  family: UnitFamily | null,
  amount: number,
): string {
  const target = family ? ` for ${formatAmount(amount, family)}` : "";
  if (minCents === null) return `Under ${formatEuro(maxCents ?? 0)}${target}`;
  if (maxCents === null) return `From ${formatEuro(minCents)}${target}`;
  return `${formatEuro(minCents)}-${formatEuro(maxCents)}${target}`;
}

/**
 * Every filter in force, in the sidebar's order. A pack size of another
 * family is skipped, since it filters nothing.
 *
 * @param brandNames Brand slug to the brand as written, for the chip's text.
 */
export function activeFilters(
  filters: ListFilters,
  family: UnitFamily | null,
  amount: number,
  brandNames: ReadonlyMap<string, string>,
): ActiveFilter[] {
  const { types, forms, shops, brands, sizes, price, inStock, onSale } = filters;
  const drop = <Value>(values: Value[], value: Value): Value[] =>
    values.filter((other) => other !== value);
  const buckets = (family ? SIZE_BUCKETS[family] : []).filter(({ id }) => sizes.includes(id));
  return [
    ...(price
      ? [
          {
            key: "price",
            label: priceLabel(price, family, amount),
            rest: { ...filters, price: null },
          },
        ]
      : []),
    ...PROTEIN_TYPES.filter(({ id }) => types.includes(id)).map(({ id, label }) => ({
      key: `type:${id}`,
      label: `Type: ${label}`,
      rest: { ...filters, types: drop(types, id) },
    })),
    ...forms.map((form) => ({
      key: `form:${form}`,
      label: `Form: ${FORM_LABELS[form]}`,
      rest: { ...filters, forms: drop(forms, form) },
    })),
    ...shops.map((shop) => ({
      key: `shop:${shop}`,
      label: `Shop: ${shopById(shop).name}`,
      rest: { ...filters, shops: drop(shops, shop) },
    })),
    ...brands.map((brand) => ({
      key: `brand:${brand}`,
      label: `Brand: ${brandNames.get(brand) ?? brand}`,
      rest: { ...filters, brands: drop(brands, brand) },
    })),
    ...buckets.map(({ id, label }) => ({
      key: `size:${id}`,
      label: `Size: ${label}`,
      rest: { ...filters, sizes: drop(sizes, id) },
    })),
    ...(inStock ? [{ key: "stock", label: "In stock", rest: { ...filters, inStock: false } }] : []),
    ...(onSale ? [{ key: "sale", label: "On sale", rest: { ...filters, onSale: false } }] : []),
  ];
}
