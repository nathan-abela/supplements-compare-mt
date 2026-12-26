import { formatEuro, formatEuroChange } from "../src/lib/money.ts";
import type { Bundle, Offer, ShopSnapshot } from "../src/lib/model/offer-schema.ts";
import { shopById } from "../src/lib/model/shops.ts";

/** Something a shop sells, as both offers and bundles carry it. */
type Listing = Pick<Offer, "id" | "title" | "priceCents" | "compareAtCents" | "inStock" | "url">;

/** A listing found in both crawls, with its state in each. */
export interface Pair<T extends Listing = Listing> {
  before: T;
  after: T;
}

/** What differs between two crawls of one shop. Every list is sorted by listing id. */
export interface ShopChanges {
  shop: ShopSnapshot["shop"];
  /** The days of the two crawls, as ISO dates. */
  from: string;
  to: string;
  /** How many offers each crawl held, and how many of those had a pack size. */
  offers: { before: number; after: number; sizedBefore: number; sizedAfter: number };
  /** Offers whose price changed, whatever happened to their "was" price. */
  priceMoves: Pair<Offer>[];
  /** Offers at the same price that gained or lost a "was" price. */
  saleChanges: Pair<Offer>[];
  backInStock: Pair<Offer>[];
  outOfStock: Pair<Offer>[];
  added: Offer[];
  gone: Offer[];
  /** Offers that carry a pack-size flag they did not have before, new offers included. */
  newlyFlagged: Offer[];
  bundles: {
    added: Bundle[];
    gone: Bundle[];
    priceMoves: Pair<Bundle>[];
    /** Bundles whose contents were known and are now empty. */
    lostContents: Bundle[];
    /** New bundles that still need their contents entered by hand. */
    addedWithoutContents: Bundle[];
  };
}

function byId<T extends { id: string }>(a: T, b: T): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

interface Matched<T extends Listing> {
  pairs: Pair<T>[];
  added: T[];
  gone: T[];
}

function match<T extends Listing>(before: T[], after: T[]): Matched<T> {
  const earlier = new Map(before.map((listing) => [listing.id, listing]));
  const later = new Set(after.map((listing) => listing.id));
  const pairs: Pair<T>[] = [];
  const added: T[] = [];
  for (const listing of after.toSorted(byId)) {
    const twin = earlier.get(listing.id);
    if (twin) pairs.push({ before: twin, after: listing });
    else added.push(listing);
  }
  const gone = before.filter((listing) => !later.has(listing.id)).toSorted(byId);
  return { pairs, added, gone };
}

function sizedCount(offers: Offer[]): number {
  return offers.filter((offer) => offer.packSize).length;
}

/**
 * Compares two crawls of one shop by listing id. A listing whose id changed,
 * ex. because the shop renamed its page, shows as one gone and one added.
 */
export function diffSnapshots(previous: ShopSnapshot, current: ShopSnapshot): ShopChanges {
  const offers = match(previous.offers, current.offers);
  const bundles = match(previous.bundles, current.bundles);
  const samePrice = offers.pairs.filter(
    ({ before, after }) => before.priceCents === after.priceCents,
  );
  return {
    shop: current.shop,
    from: previous.checkedAt,
    to: current.checkedAt,
    offers: {
      before: previous.offers.length,
      after: current.offers.length,
      sizedBefore: sizedCount(previous.offers),
      sizedAfter: sizedCount(current.offers),
    },
    priceMoves: offers.pairs.filter(({ before, after }) => before.priceCents !== after.priceCents),
    saleChanges: samePrice.filter(
      ({ before, after }) => before.compareAtCents !== after.compareAtCents,
    ),
    backInStock: offers.pairs.filter(({ before, after }) => !before.inStock && after.inStock),
    outOfStock: offers.pairs.filter(({ before, after }) => before.inStock && !after.inStock),
    added: offers.added,
    gone: offers.gone,
    newlyFlagged: [
      ...offers.added.filter((offer) => offer.packSizeFlags.length > 0),
      ...offers.pairs
        .filter(({ before, after }) =>
          after.packSizeFlags.some((flag) => !before.packSizeFlags.includes(flag)),
        )
        .map(({ after }) => after),
    ].toSorted(byId),
    bundles: {
      added: bundles.added,
      gone: bundles.gone,
      priceMoves: bundles.pairs.filter(
        ({ before, after }) => before.priceCents !== after.priceCents,
      ),
      lostContents: bundles.pairs
        .filter(({ before, after }) => before.items.length > 0 && after.items.length === 0)
        .map(({ after }) => after),
      addedWithoutContents: bundles.added.filter((bundle) => bundle.items.length === 0),
    },
  };
}

/** One line for the terminal, ex. "12 prices changed (8 down, 4 up), 3 new, 1 gone". */
export function summariseChanges(changes: ShopChanges): string {
  const down = changes.priceMoves.filter(
    ({ before, after }) => after.priceCents < before.priceCents,
  ).length;
  const up = changes.priceMoves.length - down;
  const parts = [
    `${changes.priceMoves.length} prices changed (${down} down, ${up} up)`,
    `${changes.backInStock.length} back in stock`,
    `${changes.outOfStock.length} out of stock`,
    `${changes.added.length} new`,
    `${changes.gone.length} gone`,
  ];
  return `since ${changes.from}: ${parts.join(", ")}`;
}

function percent(part: number, whole: number): string {
  return whole === 0 ? "-" : `${Math.round((part / whole) * 100)}%`;
}

function priceOf(listing: Listing): string {
  const was = listing.compareAtCents === null ? "" : ` (was ${formatEuro(listing.compareAtCents)})`;
  return `${formatEuro(listing.priceCents)}${was}`;
}

function moveLine({ before, after }: Pair): string {
  const change = after.priceCents - before.priceCents;
  const share = Math.round((change / before.priceCents) * 100);
  return `- ${formatEuroChange(change)} (${share}%), ${priceOf(before)} to ${priceOf(after)}: ${after.title.trim()} - \`${after.id}\``;
}

function listingLine(listing: Listing): string {
  const stock = listing.inStock ? "" : ", out of stock";
  return `- ${priceOf(listing)}${stock}: ${listing.title.trim()} - \`${listing.id}\``;
}

function section(title: string, lines: string[]): string[] {
  return lines.length === 0 ? [] : [`### ${title} (${lines.length})`, "", ...lines, ""];
}

function bySize(a: Pair, b: Pair): number {
  const change = (pair: Pair): number => pair.after.priceCents - pair.before.priceCents;
  return change(a) - change(b);
}

function shopSection(changes: ShopChanges): string[] {
  const { offers, bundles } = changes;
  const moves = changes.priceMoves.toSorted(bySize);
  const drops = moves.filter(({ before, after }) => after.priceCents < before.priceCents);
  const rises = moves.filter(({ before, after }) => after.priceCents > before.priceCents).reverse();
  return [
    `## ${shopById(changes.shop).name}`,
    "",
    `${changes.from} to ${changes.to}. Offers ${offers.before} to ${offers.after}, ` +
      `with a pack size ${percent(offers.sizedBefore, offers.before)} to ${percent(offers.sizedAfter, offers.after)}.`,
    "",
    ...section("Price drops", drops.map(moveLine)),
    ...section("Price rises", rises.map(moveLine)),
    ...section(
      "Sale started or ended at the same price",
      changes.saleChanges.map(
        ({ before, after }) =>
          `- ${priceOf(before)} to ${priceOf(after)}: ${after.title.trim()} - \`${after.id}\``,
      ),
    ),
    ...section(
      "Back in stock",
      changes.backInStock.map(({ after }) => listingLine(after)),
    ),
    ...section(
      "Out of stock",
      changes.outOfStock.map(({ after }) => listingLine(after)),
    ),
    ...section("New listings", changes.added.map(listingLine)),
    ...section("Gone listings", changes.gone.map(listingLine)),
    ...section(
      "Newly flagged pack sizes",
      changes.newlyFlagged.map(
        (offer) => `- ${offer.packSizeFlags.join(", ")}: ${offer.title.trim()} - \`${offer.id}\``,
      ),
    ),
    ...section("New bundles without contents", bundles.addedWithoutContents.map(listingLine)),
    ...section("Bundles that lost their contents", bundles.lostContents.map(listingLine)),
    ...section(
      "New bundles",
      bundles.added.filter((bundle) => bundle.items.length > 0).map(listingLine),
    ),
    ...section("Gone bundles", bundles.gone.map(listingLine)),
    ...section("Bundle price changes", bundles.priceMoves.toSorted(bySize).map(moveLine)),
  ];
}

function total(changes: ShopChanges[], count: (shop: ShopChanges) => number): number {
  return changes.reduce((sum, shop) => sum + count(shop), 0);
}

/** A report on what the latest crawl changed at each shop, in Markdown. */
export function buildChangesReport(changes: ShopChanges[]): string {
  if (changes.length === 0) {
    return "# What the latest crawl changed\n\nNo shop has an earlier crawl to compare with.\n";
  }
  const row = (shop: ShopChanges): string =>
    `| ${shopById(shop.shop).name} | ${shop.from} | ${shop.to} | ${shop.priceMoves.length} | ` +
    `${shop.backInStock.length} | ${shop.outOfStock.length} | ${shop.added.length} | ${shop.gone.length} | ` +
    `${shop.newlyFlagged.length} | ${shop.bundles.addedWithoutContents.length + shop.bundles.lostContents.length} |`;
  return [
    "# What the latest crawl changed",
    "",
    `${total(changes, (shop) => shop.priceMoves.length)} prices changed, ` +
      `${total(changes, (shop) => shop.added.length)} listings are new and ` +
      `${total(changes, (shop) => shop.gone.length)} are gone.`,
    "",
    "| Shop | From | To | Prices | Back in stock | Out of stock | New | Gone | Newly flagged | Bundles to fill in |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...changes.map(row),
    "",
    ...changes.flatMap(shopSection),
  ].join("\n");
}
