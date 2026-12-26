import type {
  Offer,
  PricePoint,
  ShopHistory,
  ShopSnapshot,
} from "../src/lib/model/offer-schema.ts";

function pointOf(offer: Offer, date: string): PricePoint {
  return {
    date,
    priceCents: offer.priceCents,
    compareAtCents: offer.compareAtCents,
    inStock: offer.inStock,
  };
}

function isSameState(a: PricePoint, b: PricePoint): boolean {
  return (
    a.priceCents === b.priceCents &&
    a.compareAtCents === b.compareAtCents &&
    a.inStock === b.inStock
  );
}

/**
 * Adds a price point for every offer whose price, sale price or stock changed
 * since its last point. Running twice on one day replaces that day's point.
 */
export function recordSnapshot(history: ShopHistory | null, snapshot: ShopSnapshot): ShopHistory {
  const offers: ShopHistory["offers"] = { ...history?.offers };
  for (const offer of snapshot.offers) {
    const earlier = (offers[offer.id] ?? []).filter((point) => point.date !== snapshot.checkedAt);
    const next = pointOf(offer, snapshot.checkedAt);
    const last = earlier.at(-1);
    offers[offer.id] = last && isSameState(last, next) ? earlier : [...earlier, next];
  }
  return { shop: snapshot.shop, offers };
}
