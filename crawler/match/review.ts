import { borrowSizes } from "../../src/lib/catalogue/borrow-sizes.ts";
import { formatEuro } from "../../src/lib/money.ts";
import type { Offer } from "../../src/lib/model/offer-schema.ts";
import { shopById } from "../../src/lib/model/shops.ts";
import { identifyProduct } from "./product-key.ts";
import type { ProductIdentity } from "./product-key.ts";
import { editDistance, squash } from "../text.ts";

interface Listing {
  offer: Offer;
  identity: ProductIdentity;
  /** The key after sizes were borrowed, which is how the site groups listings. */
  key: string;
}

/** A match whose dearest listing costs this many times its cheapest is worth a look. */
const SUSPECT_PRICE_RATIO = 1.6;
/** Names this close in spelling are likely one product with a typo. */
const TYPO_DISTANCE = 2;
const TYPO_MIN_LENGTH = 8;

function shopsOf(listings: Listing[]): string[] {
  return [...new Set(listings.map((listing) => listing.offer.shop))];
}

function priceRange(listings: Listing[]): string {
  const prices = listings.map((listing) => listing.offer.priceCents);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  return low === high ? formatEuro(low) : `${formatEuro(low)} to ${formatEuro(high)}`;
}

/** One line per shop: its name, price range, listing count and first title. */
function describe(listings: Listing[]): string[] {
  return [...Map.groupBy(listings, (listing) => listing.offer.shop)].map(([shop, mine]) => {
    const count = mine.length > 1 ? ` in ${mine.length} listings` : "";
    return `  - ${shopById(shop).name}, ${priceRange(mine)}${count}: ${mine[0].offer.title.trim()}`;
  });
}

function isSuspect(listings: Listing[]): boolean {
  const prices = listings.map((listing) => listing.offer.priceCents);
  return Math.max(...prices) > Math.min(...prices) * SUSPECT_PRICE_RATIO;
}

/** Why two names of one brand and pack size may be the same product, or null. */
function nearMiss(a: string, b: string): string | null {
  if (squash(a) === squash(b)) return "same letters";
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  const longWords = new Set(long.split(" "));
  const shortWords = short.split(" ");
  if (shortWords.every((word) => longWords.has(word))) {
    const extra = long.split(" ").filter((word) => !shortWords.includes(word));
    return `extra words: ${extra.join(" ")}`;
  }
  const isLong = squash(short).length >= TYPO_MIN_LENGTH;
  return isLong && editDistance(squash(a), squash(b)) <= TYPO_DISTANCE ? "spelling" : null;
}

function nearMisses(listings: Listing[]): string[] {
  const lines: string[] = [];
  const byBlock = Map.groupBy(listings, ({ identity, offer }) => {
    const size = offer.packSize ? `${offer.packSize.amount} ${offer.packSize.family}` : "no size";
    return `${identity.brand}, ${size}`;
  });
  for (const [block, members] of [...byBlock].sort(([a], [b]) => a.localeCompare(b))) {
    const names = [...Map.groupBy(members, ({ identity }) => identity.name)];
    for (const [index, [a, listingsA]] of names.entries()) {
      for (const [b, listingsB] of names.slice(index + 1)) {
        const reason = nearMiss(a, b);
        if (!reason) continue;
        const shops = (group: Listing[]): string => shopsOf(group).join(", ");
        lines.push(
          `- ${block}: "${a}" (${shops(listingsA)}, ${priceRange(listingsA)}) and "${b}" (${shops(listingsB)}, ${priceRange(listingsB)}) - ${reason}`,
        );
      }
    }
  }
  return lines;
}

/**
 * Keys are worked out afresh, so an alias shows in the report as soon as it is
 * written, and sizes are borrowed the way the site borrows them.
 */
function toListings(offers: Offer[]): Listing[] {
  const identified = offers.flatMap((offer) => {
    const identity = identifyProduct(offer);
    return identity ? [{ offer: { ...offer, productKey: identity.key }, identity }] : [];
  });
  const withSizes = borrowSizes(identified.map(({ offer }) => offer));
  return identified.map(({ identity }, index) => {
    const offer = withSizes[index] ?? identified[index].offer;
    return { offer, identity, key: offer.productKey ?? identity.key };
  });
}

/**
 * A report of how listings were matched, for a person to check: what matched
 * across shops, which matches look wrong and which names nearly matched.
 */
export function buildMatchingReview(offers: Offer[]): string {
  const listings = toListings(offers);
  const borrowed = listings.filter(({ offer }) => offer.packSizeFlags.includes("borrowed"));
  const products = [...Map.groupBy(listings, ({ key }) => key)].sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const shared = products.filter(([, group]) => shopsOf(group).length > 1);
  const suspects = products.filter(([, group]) => isSuspect(group));

  const perShop = [...Map.groupBy(listings, ({ offer }) => offer.shop)].map(([shop, mine]) => {
    const keys = new Set(mine.map(({ key }) => key));
    return `| ${shopById(shop).name} | ${mine.length} | ${keys.size} |`;
  });
  const section = (title: string, groups: typeof products): string[] => [
    `## ${title} (${groups.length})`,
    "",
    ...groups.flatMap(([key, group]) => [`- \`${key}\``, ...describe(group)]),
    "",
  ];

  return [
    "# Matching review",
    "",
    `${offers.length} offers, ${offers.length - listings.length} without a brand and so without a key.`,
    `${products.length} products, ${shared.length} of them sold by more than one shop.`,
    `${borrowed.length} listings state no pack size and borrow it from the same product elsewhere.`,
    "",
    "| Shop | Listings | Products |",
    "| --- | --- | --- |",
    ...perShop,
    "",
    ...section("Matches with a wide price gap", suspects),
    ...section("Matched across shops", shared),
    `## Near misses`,
    "",
    "Names of one brand and pack size that did not match. Add an alias when two are one product.",
    "",
    ...nearMisses(listings),
    "",
  ].join("\n");
}
