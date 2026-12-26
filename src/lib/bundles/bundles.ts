import { compareByCost, planFor, unitPriceCents } from "../products/amount.ts";
import type { Plan } from "../products/amount.ts";
import type { Catalogue, Product, ShopPrice } from "../catalogue/catalogue.ts";
import type { Bundle, BundleItem } from "../model/offer-schema.ts";
import { sizeLabel } from "../products/product-list.ts";
import { listingKey } from "../model/shops.ts";
import type { ShopId } from "../model/shops.ts";
import { matchesQuery, parseQuery, textHasWord } from "../search/text-search.ts";
import type { SearchQuery } from "../search/text-search.ts";
import type { PackSize } from "../model/units.ts";

/** The same amount of an item bought in another pack size. */
export interface OtherSize {
  product: Product;
  price: ShopPrice;
  plan: Plan;
}

/** One of the products a buyer can pick for a line of a bundle. */
export interface PricedChoice {
  label: string;
  /** Null when no shop is known to sell it. */
  product: Product | null;
  /** The cheapest shop that has it in stock on its own. Null when none does. */
  price: ShopPrice | null;
}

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
  /** Whether the bundle's shop has the item in stock on its own. */
  isSingleInStock: boolean;
  /** Another shop's listing that is in stock and asks less than the single price. Null when none does. */
  cheaper: ShopPrice | null;
  /**
   * Another pack size, at any shop with stock, that gives at least as much for
   * less than the line costs at its cheapest shop, ex. one 1kg tub for four of
   * 250g. Null when none does.
   */
  otherSize: OtherSize | null;
  /** What the buyer picks from. Never counted in the singles total, since it depends on the pick. Empty for a fixed item. */
  choices: PricedChoice[];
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
   * The singles total with each item bought at its cheapest shop and in its
   * cheapest pack size, in cents. Equal to `singlesCents` when nothing is cheaper.
   */
  anywhereCents: number | null;
}

/** The product's name with its pack size. A single bar or drink is left as the name alone. */
function nameOf(product: Product): string {
  const isSingle = product.packSize?.amount === 1 && product.packSize.family !== "count";
  return [product.name, !isSingle && sizeLabel(product)].filter(Boolean).join(" ");
}

/** Bars and drinks are left out: a box is the same item, and a 40g and an 85g bar are not. */
const SIZED_FAMILIES: ReadonlySet<PackSize["family"]> = new Set(["weight", "count", "volume"]);

/** What a product's pack sizes have in common. Null for a product whose sizes cannot stand in for each other. */
function sizeGroup({ brand, name, packSize }: Product): string | null {
  if (!brand || !packSize || !SIZED_FAMILIES.has(packSize.family)) return null;
  return `${packSize.family} ${brand} ${name.toLowerCase()}`;
}

function cheapestSizeFor(
  product: Product,
  quantity: number,
  sizes: Product[],
  underCents: number,
): OtherSize | null {
  const wanted = quantity * (product.packSize?.amount ?? 0);
  const [cheapest] = sizes
    .flatMap((size) => {
      const [price] = size.shops;
      if (size.key === product.key || !size.packSize || !price.inStock) return [];
      return [
        { product: size, price, plan: planFor(size.packSize.amount, price.priceCents, wanted) },
      ];
    })
    .sort((a, b) => compareByCost(a.plan, b.plan));
  return cheapest && cheapest.plan.costCents < underCents ? cheapest : null;
}

function priceChoices(item: BundleItem, products: Map<string, Product>): PricedChoice[] {
  return (item.choices ?? []).map(({ productKey, label }) => {
    const product = (productKey && products.get(productKey)) || null;
    const price = product?.shops[0];
    return { label, product, price: price?.inStock ? price : null };
  });
}

function priceBundle(
  bundle: Bundle,
  products: Map<string, Product>,
  sizes: Map<string | null, Product[]>,
  productKeys: Catalogue["productKeys"],
): PricedBundle {
  const found = bundle.items.map((item) => {
    const product = (item.offerId && products.get(productKeys[item.offerId])) || null;
    const own = product?.shops.find((price) => price.shop === bundle.shop);
    const single = own?.priceCents ?? null;
    const cheaper =
      (single !== null &&
        product?.shops
          .filter(
            (price) => price.shop !== bundle.shop && price.inStock && price.priceCents < single,
          )
          .toSorted((a, b) => a.priceCents - b.priceCents)[0]) ||
      null;
    const group = product && sizeGroup(product);
    const otherSize =
      product && group && single !== null
        ? cheapestSizeFor(
            product,
            item.quantity,
            sizes.get(group) ?? [],
            item.quantity * (cheaper?.priceCents ?? single),
          )
        : null;
    return {
      item,
      product: single === null ? null : product,
      single,
      isSingleInStock: own?.inStock ?? false,
      cheaper,
      otherSize,
      choices: priceChoices(item, products),
    };
  });
  const singles = found.reduce((sum, { item, single }) => sum + item.quantity * (single ?? 0), 0);
  const saving = singles - bundle.priceCents;
  const isCompared = saving > 0 || found.every(({ single }) => single !== null);
  const anywhere = found.reduce(
    (sum, { item, single, cheaper, otherSize }) =>
      sum + (otherSize?.plan.costCents ?? item.quantity * (cheaper?.priceCents ?? single ?? 0)),
    0,
  );
  const lines = found.map(({ item, product, single, ...rest }) => ({
    ...rest,
    quantity: item.quantity,
    label: product ? nameOf(product) : item.label,
    product,
    singleCents: single,
    impliedCents:
      single === null || !isCompared ? null : Math.round((single * bundle.priceCents) / singles),
    lineCents: single === null ? null : item.quantity * single,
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
  const sizes = Map.groupBy(products, sizeGroup);
  return bundles.map((bundle) => priceBundle(bundle, byKey, sizes, productKeys));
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

/** The bundles that hold any of the products, ex. a tub in each of its sizes, the biggest saving first. */
export function bundlesWith(
  priced: PricedBundle[],
  productKeys: ReadonlySet<string>,
): PricedBundle[] {
  return priced
    .filter(({ lines }) => lines.some(({ product }) => product && productKeys.has(product.key)))
    .sort(bySaving);
}

/**
 * The lines of a bundle a search is about, or null when it is not found. A
 * title with every word keeps every line. Otherwise the lines that have every
 * word on their own are kept, and failing that the words may be spread over the
 * title and the lines, ex. "whey and creatine".
 */
export function linesFound(
  { bundle, lines }: PricedBundle,
  { words, amounts }: SearchQuery,
): BundleLine[] | null {
  const has = ({ product, label }: BundleLine, query: SearchQuery): boolean =>
    product
      ? matchesQuery(product, query)
      : query.amounts.length === 0 && query.words.every((word) => textHasWord(label, word));
  const parts = [
    ...words.map((word) => ({ words: [word], amounts: [] })),
    ...amounts.map((amount) => ({ words: [], amounts: [amount] })),
  ];
  const isInTitle = ({ words: [word] }: SearchQuery): boolean =>
    word !== undefined && textHasWord(bundle.title, word);
  if (parts.every(isInTitle)) return lines;
  const whole = lines.filter((line) => has(line, { words, amounts }));
  if (whole.length > 0) return whole;
  const isSpread = parts.every((part) => isInTitle(part) || lines.some((line) => has(line, part)));
  return isSpread ? lines.filter((line) => parts.some((part) => has(line, part))) : null;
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

/** What one pack of a found item costs inside a bundle. */
export interface MatchedItem {
  /** One pack's share of the bundle price, as on the bundle's receipt. */
  impliedCents: number;
  packSize: PackSize;
  /** The share for the size's unit basis, ex. per 100g. May be a fraction of a cent. */
  unitCents: number;
}

/** From this share of the singles total up, a bundle is a way to buy the found item in bulk. */
const MOSTLY_FOUND = 0.75;

/** A bundle a search found. */
export interface BundleMatch {
  priced: PricedBundle;
  /** Whether nearly all of its worth is in the found items, ex. three tubs and a shaker. */
  isMostlyFound: boolean;
  /** The found item with the lowest unit price. Null when none has a size and a share. */
  item: MatchedItem | null;
}

interface BundleSearch {
  /** The words searched for. Empty when only filters narrow the list. */
  text: string;
  /** The products the filters left, before the search. */
  listed: Product[];
  /** The products the search found among them. */
  found: Product[];
  /** The shops filtered on. Empty for every shop. */
  shops: ShopId[];
}

/**
 * The buyable bundles that hold a product the search found, or that hold a
 * listed product and have the words between them. Bundles that are mostly the
 * found items come first, since the price of one pack in a mixed bundle only
 * counts for who wants the rest too. Then the lowest unit price comes first.
 */
export function searchBundles(
  priced: PricedBundle[],
  { text, listed, found, shops }: BundleSearch,
): BundleMatch[] {
  const keys = new Set(found.map(({ key }) => key));
  const listedKeys = new Set(listed.map(({ key }) => key));
  const query = parseQuery(text);
  const isNamed = (candidate: PricedBundle): boolean =>
    candidate.lines.some(({ product }) => product && listedKeys.has(product.key)) &&
    linesFound(candidate, query) !== null;
  return priced
    .filter(({ bundle }) => bundle.inStock && (shops.length === 0 || shops.includes(bundle.shop)))
    .flatMap((candidate) => {
      const held = candidate.lines.filter(({ product }) => product && keys.has(product.key));
      if (held.length === 0 && !isNamed(candidate)) return [];
      const items = held.flatMap(({ product, impliedCents }) => {
        if (!product?.packSize || impliedCents === null) return [];
        const { packSize } = product;
        return [{ impliedCents, packSize, unitCents: unitPriceCents(impliedCents, packSize) }];
      });
      const [item = null] = items.toSorted((a, b) => a.unitCents - b.unitCents);
      const heldCents = held.reduce((sum, { lineCents }) => sum + (lineCents ?? 0), 0);
      const isMostlyFound = heldCents >= (candidate.singlesCents ?? Infinity) * MOSTLY_FOUND;
      return [{ priced: candidate, isMostlyFound, item }];
    })
    .sort(
      (a, b) =>
        Number(b.isMostlyFound) - Number(a.isMostlyFound) ||
        (a.item?.unitCents ?? Infinity) - (b.item?.unitCents ?? Infinity) ||
        bySaving(a.priced, b.priced),
    );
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
