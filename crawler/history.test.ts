import { describe, expect, it } from "vite-plus/test";

import type { Offer, ShopSnapshot } from "../src/lib/model/offer-schema.ts";
import { recordSnapshot } from "./history.ts";

const offer: Offer = {
  id: "protein-malta:creatine:500g",
  shop: "protein-malta",
  url: "https://proteinmalta.com/products/creatine",
  title: "Creatine 500g",
  brand: null,
  category: "creatine",
  form: "powder",
  packSize: { family: "weight", amount: 500 },
  packSizeFlags: [],
  flavours: [],
  priceCents: 1799,
  compareAtCents: null,
  inStock: true,
  imageUrl: null,
  productKey: null,
};

function snapshot(checkedAt: string, patch: Partial<Offer> = {}): ShopSnapshot {
  return { shop: "protein-malta", checkedAt, offers: [{ ...offer, ...patch }], bundles: [] };
}

describe("recordSnapshot", () => {
  it("starts a history with one point per offer", () => {
    expect(recordSnapshot(null, snapshot("2026-12-23"))).toEqual({
      shop: "protein-malta",
      offers: {
        [offer.id]: [{ date: "2026-12-23", priceCents: 1799, compareAtCents: null, inStock: true }],
      },
    });
  });

  it("adds nothing when the offer is unchanged", () => {
    const first = recordSnapshot(null, snapshot("2026-09-20"));
    expect(recordSnapshot(first, snapshot("2026-12-23"))).toEqual(first);
  });

  it.each<[string, Partial<Offer>]>([
    ["price", { priceCents: 1599 }],
    ["sale price", { compareAtCents: 2199 }],
    ["stock", { inStock: false }],
  ])("adds a point when the %s changes", (_name, patch) => {
    const first = recordSnapshot(null, snapshot("2026-09-20"));
    const points = recordSnapshot(first, snapshot("2026-12-23", patch)).offers[offer.id];
    expect(points).toHaveLength(2);
    expect(points?.at(-1)).toMatchObject({ date: "2026-12-23", ...patch });
  });

  it("replaces the point of a day that is crawled twice", () => {
    const first = recordSnapshot(null, snapshot("2026-09-20"));
    const second = recordSnapshot(first, snapshot("2026-12-23", { priceCents: 1599 }));
    const third = recordSnapshot(second, snapshot("2026-12-23", { priceCents: 1699 }));
    expect(third.offers[offer.id]?.map((point) => point.priceCents)).toEqual([1799, 1699]);
  });

  it("drops a same-day point that went back to the earlier state", () => {
    const first = recordSnapshot(null, snapshot("2026-09-20"));
    const second = recordSnapshot(first, snapshot("2026-12-23", { priceCents: 1599 }));
    expect(recordSnapshot(second, snapshot("2026-12-23"))).toEqual(first);
  });

  it("keeps the history of offers missing from the new snapshot", () => {
    const first = recordSnapshot(null, snapshot("2026-09-20"));
    const empty: ShopSnapshot = {
      shop: "protein-malta",
      checkedAt: "2026-12-23",
      offers: [],
      bundles: [],
    };
    expect(recordSnapshot(first, empty)).toEqual(first);
  });

  it("leaves no trace of a crawl the offer was missing from, when it returns unchanged", () => {
    const first = recordSnapshot(null, snapshot("2026-09-20"));
    const missing = recordSnapshot(first, { ...snapshot("2026-12-23"), offers: [] });
    expect(recordSnapshot(missing, snapshot("2027-01-05"))).toEqual(first);
  });
});
