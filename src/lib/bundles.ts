import type { Catalogue, Product, ShopPrice } from "./catalogue.ts";
import type { Bundle } from "./offer-schema.ts";
import { sizeLabel } from "./product-list.ts";
import { listingKey } from "./shops.ts";

/** One line of a bundle's receipt. */
export interface BundleLine {
  quantity: number;
  /** The product's name with its pack size, or the bundle's own words for an item without a listing. */
  label: string;
  /** The item's product. Null when the shop does not sell it on its own. */
  product: Product | null;
  /** What the bundle's shop asks for one today, in cents. Null without a listing. */
  singleCents: number | null;
  /** The single price with the bundle's saving spread over it, in cents. */
  impliedCents: number | null;
  /** Quantity times the single price, in cents. */
  lineCents: number | null;
  /** Another shop's listing that is in stock and asks less than the single price. Null when none does. */
  cheaper: ShopPrice | null;
}

/** A bundle set against buying its items one by one at the same shop. */
export interface PricedBundle {
  bundle: Bundle;
  /** Empty when the bundle's contents are not known. */
  lines: BundleLine[];
  /** What the items with a single price cost bought one by one. Null when none has one. */
  singlesCents: number | null;
  /** Singles total minus the bundle price. Negative when the bundle costs more. */
  savingCents: number | null;
  /** The saving as a share of the singles total, in whole percent. */
  savingPercent: number | null;
  /**
   * The singles total with each item bought at its cheapest shop, in cents.
   * Equal to `singlesCents` when no other shop asks less for any item.
   */
  anywhereCents: number | null;
}

/** The product's name with its pack size. A single bar or drink is left as the name alone. */
function nameOf(product: Product): string {
  const isSingle = product.packSize?.amount === 1 && product.packSize.family !== "count";
  return [product.name, !isSingle && sizeLabel(product)].filter(Boolean).join(" ");
}

function priceBundle(
  bundle: Bundle,
  products: Map<string, Product>,
  productKeys: Catalogue["productKeys"],
): PricedBundle {
  const found = bundle.items.map((item) => {
    const product = (item.offerId && products.get(productKeys[item.offerId])) || null;
    const single = product?.shops.find((price) => price.shop === bundle.shop)?.priceCents ?? null;
    const cheaper =
      (single !== null &&
        product?.shops
          .filter(
            (price) => price.shop !== bundle.shop && price.inStock && price.priceCents < single,
          )
          .toSorted((a, b) => a.priceCents - b.priceCents)[0]) ||
      null;
    return { item, product: single === null ? null : product, single, cheaper };
  });
  const singles = found.reduce((sum, { item, single }) => sum + item.quantity * (single ?? 0), 0);
  const saving = singles - bundle.priceCents;
  const isCompared = saving > 0 || found.every(({ single }) => single !== null);
  const anywhere = found.reduce(
    (sum, { item, single, cheaper }) => sum + item.quantity * (cheaper?.priceCents ?? single ?? 0),
    0,
  );
  const lines = found.map(({ item, product, single, cheaper }) => ({
    quantity: item.quantity,
    label: product ? nameOf(product) : item.label,
    product,
    singleCents: single,
    impliedCents:
      single === null || !isCompared ? null : Math.round((single * bundle.priceCents) / singles),
    lineCents: single === null ? null : item.quantity * single,
    cheaper,
  }));
  if (!isCompared || singles === 0) {
    return {
      bundle,
      lines,
      singlesCents: null,
      savingCents: null,
      savingPercent: null,
      anywhereCents: null,
    };
  }
  return {
    bundle,
    lines,
    singlesCents: singles,
    savingCents: saving,
    savingPercent: Math.round((saving / singles) * 100),
    anywhereCents: anywhere,
  };
}

/**
 * Sets every bundle against the single prices of its items at the bundle's own
 * shop. An item the shop does not sell on its own has no price and is left out
 * of the singles total, so the saving is then the least the bundle saves. When
 * the priced items alone cost less than the bundle, the unpriced one may be
 * what makes up the difference, so the bundle gets no saving at all.
 */
export function priceBundles({ bundles, products, productKeys }: Catalogue): PricedBundle[] {
  const byKey = new Map(products.map((product) => [product.key, product]));
  return bundles.map((bundle) => priceBundle(bundle, byKey, productKeys));
}

export const BUNDLE_SORT_KEYS = ["saving", "percent", "singles", "price", "name"] as const;
export type BundleSortKey = (typeof BUNDLE_SORT_KEYS)[number];

export interface BundleSort {
  key: BundleSortKey;
  descending: boolean;
}

/** The biggest saving in euro first. */
export const DEFAULT_BUNDLE_SORT: BundleSort = { key: "saving", descending: true };

const FIGURES: Record<BundleSortKey, (priced: PricedBundle) => number | null> = {
  saving: ({ savingCents }) => savingCents,
  percent: ({ savingPercent }) => savingPercent,
  singles: ({ singlesCents }) => singlesCents,
  price: ({ bundle }) => bundle.priceCents,
  name: () => 0,
};

/**
 * Orders bundles by a sort. In both directions the buyable ones come first and
 * the ones without the figure, ex. no saving because the contents are not
 * known, come last. Ties fall back to the title.
 */
export function compareBundles({
  key,
  descending,
}: BundleSort): (a: PricedBundle, b: PricedBundle) => number {
  const direction = descending ? -1 : 1;
  const figure = FIGURES[key];
  return (a, b) => {
    const [left, right] = [figure(a), figure(b)];
    const byTitle = a.bundle.title.localeCompare(b.bundle.title);
    return (
      Number(b.bundle.inStock) - Number(a.bundle.inStock) ||
      Number(left === null) - Number(right === null) ||
      ((left ?? 0) - (right ?? 0)) * direction ||
      (key === "name" ? byTitle * direction : byTitle)
    );
  };
}

/** Buyable bundles first, then the biggest saving in euro, then bundles whose contents are not known, by title. */
export const bySaving = compareBundles(DEFAULT_BUNDLE_SORT);

/** The bundles that hold a product, the biggest saving first. */
export function bundlesWith(priced: PricedBundle[], productKey: string): PricedBundle[] {
  return priced
    .filter(({ lines }) => lines.some((line) => line.product?.key === productKey))
    .sort(bySaving);
}

/** The other bundles that hold any of a bundle's items, the biggest saving first. */
export function relatedBundles(
  priced: PricedBundle[],
  { bundle, lines }: PricedBundle,
): PricedBundle[] {
  const keys = new Set(lines.flatMap(({ product }) => (product ? [product.key] : [])));
  return priced
    .filter(
      (other) =>
        other.bundle.id !== bundle.id &&
        other.lines.some(({ product }) => product && keys.has(product.key)),
    )
    .sort(bySaving);
}

/** A bundle's contents on one line, ex. "2 × Critical Whey 2kg, Shaker". */
export function contentsNote(lines: BundleLine[]): string {
  return lines
    .map(({ quantity, label }) => (quantity > 1 ? `${quantity} × ${label}` : label))
    .join(", ");
}

/** How many packs a bundle holds, counting each quantity. */
export function packCount(lines: BundleLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

/**
 * The bundle sold on the shop page a pasted link points to. Null when the text
 * is not a link to a known shop, or that page is no bundle of the catalogue.
 */
export function bundleByLink(bundles: Bundle[], text: string): Bundle | null {
  const listing = listingKey(text);
  if (!listing) return null;
  return bundles.find((bundle) => listingKey(bundle.url) === listing) ?? null;
}
