import { describe, expect, it } from "vite-plus/test";

import type { Offer } from "../../src/lib/model/offer-schema.ts";
import type { ShopId } from "../../src/lib/model/shops.ts";
import { buildMatchingReview } from "./review.ts";

function offer(shop: ShopId, title: string, priceCents: number): Offer {
  return {
    id: `${shop}:${title}`,
    shop,
    url: "https://example.com/product",
    title,
    brand: "QNT",
    category: "protein",
    form: "powder",
    packSize: { family: "weight", amount: 908 },
    packSizeFlags: [],
    flavours: [],
    priceCents,
    compareAtCents: null,
    inStock: true,
    imageUrl: null,
    productKey: null,
  };
}

describe("buildMatchingReview", () => {
  const review = buildMatchingReview([
    offer("protein-malta", "QNT Prime Whey Vanilla 908g", 4399),
    offer("protein-malta", "QNT Prime Whey Chocolate 908g", 4399),
    offer("malta-elite-supps", "QNT Prime Whey – 908G", 4399),
    offer("prime-health", "QNT Prime Whey Protein Vanilla 908g", 8999),
  ]);

  it("lists a product matched across shops with each shop's price and listings", () => {
    expect(review).toContain("2 products, 1 of them sold by more than one shop.");
    expect(review).toContain("- `qnt-prime-whey-908g`");
    expect(review).toContain(
      "  - Protein Malta, €43.99 in 2 listings: QNT Prime Whey Vanilla 908g",
    );
    expect(review).toContain("  - Malta Elite Supps, €43.99: QNT Prime Whey – 908G");
  });

  it("lists names that nearly matched, with what sets them apart", () => {
    expect(review).toContain(
      '- QNT, 908 weight: "prime whey" (protein-malta, malta-elite-supps, €43.99) and "prime whey protein" (prime-health, €89.99) - extra words: protein',
    );
  });

  it("flags a match whose prices are far apart", () => {
    const wide = buildMatchingReview([
      offer("protein-malta", "QNT Prime Whey Vanilla 908g", 4399),
      offer("prime-health", "QNT Prime Whey Vanilla 908g", 8999),
    ]);
    expect(wide).toContain("## Matches with a wide price gap (1)");
    expect(review).toContain("## Matches with a wide price gap (0)");
  });
});
