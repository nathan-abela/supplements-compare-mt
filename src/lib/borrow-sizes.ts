import type { Offer } from "./offer-schema.ts";
import { packSizeSlug } from "./units.ts";
import type { Form, UnitFamily } from "./units.ts";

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

/** The product key without its pack size, which is all an unsized listing has. */
function nameKey(offer: Offer): string | null {
  if (!offer.productKey || !offer.packSize) return offer.productKey;
  const suffix = `-${packSizeSlug(offer.packSize)}`;
  return offer.productKey.endsWith(suffix) ? offer.productKey.slice(0, -suffix.length) : null;
}

function isCloseInPrice(a: Offer, b: Offer): boolean {
  const [low, high] = a.priceCents < b.priceCents ? [a, b] : [b, a];
  return high.priceCents <= low.priceCents * MAX_PRICE_RATIO;
}

/** The sized listing to copy from, or undefined when the evidence is too thin. */
function sourceFor(offer: Offer, sized: Offer[], isOnlyUnsized: boolean): Offer | undefined {
  const sizes = new Set(sized.map((candidate) => JSON.stringify(candidate.packSize)));
  if (sizes.size !== 1) return undefined;
  const family = offer.form ? FAMILY_OF_FORM[offer.form] : undefined;
  if (family && family !== sized[0]?.packSize?.family) return undefined;

  const samePrice = (candidate: Offer): boolean => candidate.priceCents === offer.priceCents;
  const inShop = sized.filter((candidate) => candidate.shop === offer.shop);
  if (inShop.length > 0) return inShop.find(samePrice);
  return (
    sized.find(samePrice) ??
    (isOnlyUnsized ? sized.find((c) => isCloseInPrice(c, offer)) : undefined)
  );
}

/**
 * Gives a listing that states no pack size the size of the same product listed
 * elsewhere, with the `borrowed` flag and that listing's product key. Snapshot
 * files only hold what a shop states, so this runs on offers after loading.
 *
 * A size is borrowed only when every sized listing of the product agrees on
 * it and it fits the listing's form. Next to a sized listing in its own shop,
 * the price must be equal, since a different price there means a different
 * pack. Against other shops, the price must be equal or, for a shop's only
 * unsized listing of the product, close.
 */
export function borrowSizes(offers: Offer[]): Offer[] {
  const named = offers.flatMap((offer) => {
    const key = nameKey(offer);
    return key ? [{ offer, key }] : [];
  });
  const sizedByKey = Map.groupBy(
    named.filter(({ offer }) => offer.packSize && offer.packSizeFlags.length === 0),
    ({ key }) => key,
  );
  const unsizedInShop = Map.groupBy(
    named.filter(({ offer }) => !offer.packSize),
    ({ offer, key }) => `${offer.shop} ${key}`,
  );

  return offers.map((offer) => {
    if (offer.packSize || !offer.productKey) return offer;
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
