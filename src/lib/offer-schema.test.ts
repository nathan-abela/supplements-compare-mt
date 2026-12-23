import { describe, expect, it } from "vite-plus/test";

import { OfferSchema, ShopHistorySchema, ShopSnapshotSchema } from "./offer-schema.ts";
import type { Offer } from "./offer-schema.ts";

const offer: Offer = {
  id: "protein-malta:creatine-monohydrate:500g",
  shop: "protein-malta",
  url: "https://proteinmalta.com/products/creatine-monohydrate",
  title: "Applied Nutrition Creatine Monohydrate 500g",
  brand: "Applied Nutrition",
  category: "creatine",
  form: "powder",
  packSize: { family: "weight", amount: 500 },
  packSizeFlags: [],
  flavours: [{ name: "Unflavoured", inStock: true }],
  priceCents: 1799,
  compareAtCents: null,
  inStock: true,
  imageUrl: null,
  productKey: "applied-nutrition-creatine-monohydrate-500g",
};

describe("OfferSchema", () => {
  it("accepts a complete offer", () => {
    expect(OfferSchema.parse(offer)).toEqual(offer);
  });

  it("accepts an offer whose pack size could not be parsed", () => {
    const unparsed = { ...offer, packSize: null, form: null, brand: null, productKey: null };
    expect(OfferSchema.safeParse(unparsed).success).toBe(true);
  });

  it.each([
    ["an unknown shop", { shop: "amazon" }],
    ["a price in euro instead of cents", { priceCents: 17.99 }],
    ["a zero price", { priceCents: 0 }],
    ["a compare-at price that is not above the price", { compareAtCents: 1799 }],
    ["a relative url", { url: "/products/creatine" }],
    ["a category that is not a slug", { category: "Pre Workout" }],
    ["an unknown unit family", { packSize: { family: "volume", amount: 500 } }],
  ])("rejects %s", (_name, patch) => {
    expect(OfferSchema.safeParse({ ...offer, ...patch }).success).toBe(false);
  });
});

describe("ShopSnapshotSchema", () => {
  const snapshot = { shop: "protein-malta", checkedAt: "2026-12-23", offers: [offer], bundles: [] };

  it("accepts a snapshot", () => {
    expect(ShopSnapshotSchema.safeParse(snapshot).success).toBe(true);
  });

  it("rejects an offer from another shop", () => {
    const stray = { ...offer, id: "malta-elite-supps:creatine:500g", shop: "malta-elite-supps" };
    expect(ShopSnapshotSchema.safeParse({ ...snapshot, offers: [offer, stray] }).success).toBe(
      false,
    );
  });

  it("rejects a repeated id", () => {
    expect(ShopSnapshotSchema.safeParse({ ...snapshot, offers: [offer, offer] }).success).toBe(
      false,
    );
  });

  it("rejects a date with a time", () => {
    expect(
      ShopSnapshotSchema.safeParse({ ...snapshot, checkedAt: "2026-12-23T10:00:00Z" }).success,
    ).toBe(false);
  });
});

describe("ShopHistorySchema", () => {
  it("accepts price points per offer", () => {
    const history = {
      shop: "protein-malta",
      offers: {
        [offer.id]: [
          {
            date: "2026-11-24",
            priceCents: 1599,
            compareAtCents: 1799,
            inStock: true,
            note: "Black Friday",
          },
          { date: "2026-12-23", priceCents: 1799, compareAtCents: null, inStock: true },
        ],
      },
    };
    expect(ShopHistorySchema.safeParse(history).success).toBe(true);
  });

  it("rejects an offer with no points", () => {
    expect(
      ShopHistorySchema.safeParse({ shop: "protein-malta", offers: { [offer.id]: [] } }).success,
    ).toBe(false);
  });
});
