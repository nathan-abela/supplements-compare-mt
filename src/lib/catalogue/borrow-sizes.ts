import type { Offer } from "../model/offer-schema.ts";
import { packSizeSlug } from "../model/units.ts";
import type { Form, PackSize, UnitFamily } from "../model/units.ts";

/** Shops price the same pack within this ratio of each other, ex. J Supps under the rest. */
const MAX_PRICE_RATIO = 1.4;
/**
 * The family a form is sold in, so capsules never borrow a tub's weight. Bars
 * and drinks are left out: shops size them by item or by weight at will.
 */
const FAMILY_OF_FORM: Partial<Record<Form, UnitFamily>> = {
  powder: "weight",
  capsules: "count",
  tablets: "count",
  softgels: "count",
  gummies: "count",
};

/**
 * What a size with no item count can turn out to be: a weight is one bar, a
 * volume one drink, when another shop sells the product as that single item.
 */
const SINGLE_ITEM_OF: Partial<Record<UnitFamily, { family: UnitFamily; unit: "g" | "ml" }>> = {
  weight: { family: "bars", unit: "g" },
  volume: { family: "drinks", unit: "ml" },
};

/** The product key without its pack size, which is all an unsized listing has. */
function nameKey(offer: Offer): string | null {
  if (!offer.productKey || !offer.packSize) return offer.productKey;
  const suffix = `-${packSizeSlug(offer.packSize)}`;
  return offer.productKey.endsWith(suffix) ? offer.productKey.slice(0, -suffix.length) : null;
}

function isClose(cents: number, otherCents: number): boolean {
  return Math.max(cents, otherCents) <= Math.min(cents, otherCents) * MAX_PRICE_RATIO;
}

function isCloseInPrice(a: Offer, b: Offer): boolean {
  return isClose(a.priceCents, b.priceCents);
}

function pricePerItem(offer: Offer, size: PackSize): number {
  return offer.priceCents / size.amount;
}

/** How big a sized listing says one item is, and what one item costs there. */
interface ItemQuote {
  each: NonNullable<PackSize["each"]>;
  perItemCents: number;
  /** The listing states a weight or a volume and no count, so it is one item only if its price says so. */
  isBare: boolean;
}

function itemQuote(candidate: Offer, family: UnitFamily): ItemQuote | null {
  const from = candidate.packSize;
  if (!from) return null;
  if (from.family === family) {
    return from.each
      ? { each: from.each, perItemCents: pricePerItem(candidate, from), isBare: false }
      : null;
  }
  const single = SINGLE_ITEM_OF[from.family];
  if (single?.family !== family || from.each) return null;
  return {
    each: { value: from.amount, unit: single.unit },
    perItemCents: candidate.priceCents,
    isBare: true,
  };
}

/**
 * The weight or volume of one item, for a listing that counts bars or drinks
 * without saying how big each is. It is taken from the listings of the same
 * product that do say, when they all say the same and one of them sells an
 * item at a price close to this listing's. A listing that states only a weight
 * or a volume says so too, when its price is close to one item's here.
 */
function itemSizeFor(offer: Offer, size: PackSize, sized: Offer[]): PackSize["each"] {
  const mine = pricePerItem(offer, size);
  const quotes = sized.flatMap((candidate) => {
    const quote = itemQuote(candidate, size.family);
    return quote && (!quote.isBare || isClose(mine, quote.perItemCents)) ? [quote] : [];
  });
  const distinct = new Set(quotes.map(({ each }) => `${each.value}${each.unit}`));
  if (distinct.size !== 1) return undefined;
  return quotes.find((quote) => isClose(mine, quote.perItemCents))?.each;
}

function agreeOnSize(offers: Offer[]): boolean {
  return new Set(offers.map((offer) => JSON.stringify(offer.packSize))).size === 1;
}

/** The sized listing to copy from, or undefined when the evidence is too thin. */
function sourceFor(offer: Offer, listed: Offer[], isOnlyUnsized: boolean): Offer | undefined {
  const samePrice = (candidate: Offer): boolean => candidate.priceCents === offer.priceCents;
  const sized = agreeOnSize(listed) ? listed : listed.filter(samePrice);
  if (sized.length === 0 || !agreeOnSize(sized)) return undefined;
  const family = offer.form ? FAMILY_OF_FORM[offer.form] : undefined;
  if (family && family !== sized[0]?.packSize?.family) return undefined;

  const inShop = sized.filter((candidate) => candidate.shop === offer.shop);
  if (inShop.length > 0) return inShop.find(samePrice);
  return (
    sized.find(samePrice) ??
    (isOnlyUnsized ? sized.find((c) => isCloseInPrice(c, offer)) : undefined)
  );
}

interface Named {
  offer: Offer;
  /** The offer's product key without its pack size. */
  key: string;
}

function named(offers: Offer[]): Named[] {
  return offers.flatMap((offer) => {
    const key = nameKey(offer);
    return key ? [{ offer, key }] : [];
  });
}

/**
 * The listings whose size can be trusted, by product name.
 *
 * @param alsoTrusted Ids of listings to count although their size is flagged.
 */
function sizedByName(listings: Named[], alsoTrusted?: Set<string>): Map<string, Named[]> {
  return Map.groupBy(
    listings.filter(
      ({ offer }) =>
        offer.packSize && (offer.packSizeFlags.length === 0 || alsoTrusted?.has(offer.id)),
    ),
    ({ key }) => key,
  );
}

/**
 * Gives a listing that states no pack size the size of the same product listed
 * elsewhere, with the `borrowed` flag and that listing's product key. Snapshot
 * files only hold what a shop states, so this runs on offers after loading.
 *
 * A size is borrowed only when every sized listing of the product agrees on
 * it, or every one at this listing's exact price does, and it fits the
 * listing's form. Next to a sized listing in its own shop,
 * the price must be equal, since a different price there means a different
 * pack. Against other shops, the price must be equal or, for a shop's only
 * unsized listing of the product, close.
 *
 * A listing that counts bars or drinks borrows only the size of one item, ex.
 * "1 bar" becomes "1 bar of 55g", so it meets the shops that state both. A
 * listing that states only a weight or a volume becomes one item when the same
 * product is sold elsewhere as one item of that size, ex. "55g" becomes "1 bar
 * of 55g" and "60ml" becomes "1 drink of 60ml". It does so too next to "1 bar"
 * of no stated size at a close price, and that bar then takes the weight.
 */
export function borrowSizes(offers: Offer[]): Offer[] {
  const stated = sizedByName(named(offers));
  // Items are settled first. Left as a weight, a volume or a bare count, they
  // would disagree with the item sizes an unsized listing of the product may borrow.
  const settled = offers.map((offer) => {
    if (!offer.packSize) return offer;
    return (
      asSingleItem(offer, offer.packSize, stated) ??
      withItemSize(offer, offer.packSize, stated) ??
      offer
    );
  });
  const itemSized = new Set(
    settled.filter((offer, index) => offer !== offers[index]).map((offer) => offer.id),
  );
  const listings = named(settled);
  const sizedByKey = sizedByName(listings, itemSized);
  const unsizedInShop = Map.groupBy(
    listings.filter(({ offer }) => !offer.packSize),
    ({ offer, key }) => `${offer.shop} ${key}`,
  );

  return settled.map((offer) => {
    if (!offer.productKey || offer.packSize) return offer;
    const sized = sizedByKey.get(offer.productKey)?.map((entry) => entry.offer);
    if (!sized) return offer;
    const isOnlyUnsized = unsizedInShop.get(`${offer.shop} ${offer.productKey}`)?.length === 1;
    const source = sourceFor(offer, sized, isOnlyUnsized);
    if (!source) return offer;
    return {
      ...offer,
      packSize: source.packSize,
      packSizeFlags: ["borrowed"],
      productKey: source.productKey,
    };
  });
}

function withItemSize(
  offer: Offer,
  size: PackSize,
  sizedByKey: Map<string, { offer: Offer }[]>,
): Offer | null {
  const isItems = size.family === "bars" || size.family === "drinks";
  const key = nameKey(offer);
  if (!isItems || size.each || offer.packSizeFlags.length > 0 || !key) return null;
  const sized = sizedByKey.get(key)?.map((entry) => entry.offer) ?? [];
  const each = itemSizeFor(offer, size, sized);
  if (!each) return null;
  const packSize: PackSize = { ...size, each };
  return {
    ...offer,
    packSize,
    packSizeFlags: ["borrowed"],
    productKey: `${key}-${packSizeSlug(packSize)}`,
  };
}

function asSingleItem(
  offer: Offer,
  size: PackSize,
  sizedByKey: Map<string, { offer: Offer }[]>,
): Offer | null {
  const key = nameKey(offer);
  const item = SINGLE_ITEM_OF[size.family];
  if (!item || size.each || offer.packSizeFlags.length > 0 || !key) return null;
  const singles = (sizedByKey.get(key) ?? []).filter(
    (entry) => entry.offer.packSize?.family === item.family && entry.offer.packSize.amount === 1,
  );
  const isThatItem = singles.some(({ offer: other }) => {
    const each = other.packSize?.each;
    return each
      ? each.unit === item.unit && each.value === size.amount
      : isCloseInPrice(other, offer);
  });
  if (!isThatItem) return null;
  const packSize: PackSize = {
    family: item.family,
    amount: 1,
    each: { value: size.amount, unit: item.unit },
  };
  return {
    ...offer,
    packSize,
    packSizeFlags: ["borrowed"],
    productKey: `${key}-${packSizeSlug(packSize)}`,
  };
}
