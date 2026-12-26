import { describe, expect, it } from "vite-plus/test";

import type { Bundle, Offer, ShopSnapshot } from "../src/lib/model/offer-schema.ts";
import {
  applyBundleContents,
  BundleContentsSchema,
  readBundleContents,
} from "./bundle-contents.ts";

const CREATINE = { offerId: "boost:creatine", label: "Creatine 300g", quantity: 2 };
const SHAKER = { offerId: null, label: "Free shaker", quantity: 1 };

function offer(id: string): Offer {
  return {
    id,
    shop: "boost",
    url: "https://boost.com.mt/products/creatine",
    title: "Creatine 300g",
    brand: null,
    category: "creatine",
    form: "powder",
    packSize: null,
    packSizeFlags: [],
    flavours: [],
    priceCents: 2499,
    compareAtCents: null,
    inStock: true,
    imageUrl: null,
    productKey: null,
  };
}

function bundle(id: string): Bundle {
  return {
    id,
    shop: "boost",
    url: "https://boost.com.mt/products/duo",
    title: "Creatine Duo",
    priceCents: 3999,
    compareAtCents: null,
    inStock: true,
    imageUrl: null,
    items: [],
  };
}

const SNAPSHOT: ShopSnapshot = {
  shop: "boost",
  checkedAt: "2026-12-23",
  offers: [offer("boost:creatine")],
  bundles: [bundle("boost:duo"), bundle("boost:mystery")],
};

describe("applyBundleContents", () => {
  it("fills in the bundles the file knows and leaves the rest empty", () => {
    const { snapshot, warnings } = applyBundleContents(SNAPSHOT, {
      "boost:duo": [CREATINE, SHAKER],
    });
    expect(snapshot.bundles.map((entry) => entry.items)).toEqual([[CREATINE, SHAKER], []]);
    expect(warnings).toEqual([]);
  });

  it("drops all items of a bundle when one is not an offer of the shop", () => {
    const gone = { ...CREATINE, offerId: "j-supps:creatine" };
    const { snapshot, warnings } = applyBundleContents(SNAPSHOT, { "boost:duo": [CREATINE, gone] });
    expect(snapshot.bundles[0]?.items).toEqual([]);
    expect(warnings).toEqual(["boost:duo left without items, no offer j-supps:creatine"]);
  });

  it("warns about a bundle the shop does not have, but not about other shops' bundles", () => {
    const { warnings } = applyBundleContents(SNAPSHOT, {
      "boost:gone": [CREATINE],
      "j-supps:duo": [CREATINE],
    });
    expect(warnings).toEqual([
      "boost:gone is in bundle-contents.json but the shop has no such bundle",
    ]);
  });
});

describe("BundleContentsSchema", () => {
  it("rejects an unknown shop, an empty list and a missing quantity", () => {
    const { offerId, label } = CREATINE;
    expect(BundleContentsSchema.safeParse({ "nowhere:duo": [CREATINE] }).success).toBe(false);
    expect(BundleContentsSchema.safeParse({ "boost:duo": [] }).success).toBe(false);
    expect(BundleContentsSchema.safeParse({ "boost:duo": [{ offerId, label }] }).success).toBe(
      false,
    );
  });
});

describe("readBundleContents", () => {
  it("reads a valid file sorted by bundle id", async () => {
    const ids = Object.keys(await readBundleContents());
    expect(ids.length).toBeGreaterThan(0);
    expect(ids).toEqual([...ids].sort());
  });
});
