import { describe, expect, it } from "vite-plus/test";

import type { Bundle, Offer, ShopSnapshot } from "../src/lib/model/offer-schema.ts";
import { buildChangesReport, diffSnapshots, summariseChanges } from "./changes.ts";

function offer(handle: string, patch: Partial<Offer> = {}): Offer {
  return {
    id: `protein-malta:${handle}`,
    shop: "protein-malta",
    url: `https://proteinmalta.com/products/${handle}`,
    title: handle,
    brand: null,
    category: "creatine",
    form: "powder",
    packSize: { family: "weight", amount: 500 },
    packSizeFlags: [],
    flavours: [],
    priceCents: 2000,
    compareAtCents: null,
    inStock: true,
    imageUrl: null,
    productKey: null,
    ...patch,
  };
}

function bundle(handle: string, patch: Partial<Bundle> = {}): Bundle {
  return {
    id: `protein-malta:${handle}`,
    shop: "protein-malta",
    url: `https://proteinmalta.com/products/${handle}`,
    title: handle,
    priceCents: 5000,
    compareAtCents: null,
    inStock: true,
    imageUrl: null,
    items: [{ offerId: "protein-malta:whey", label: "Whey", quantity: 2 }],
    ...patch,
  };
}

function snapshot(checkedAt: string, offers: Offer[], bundles: Bundle[] = []): ShopSnapshot {
  return { shop: "protein-malta", checkedAt, offers, bundles };
}

const ids = (listings: { id: string }[]): string[] => listings.map(({ id }) => id);
const afterIds = (pairs: { after: { id: string } }[]): string[] =>
  pairs.map(({ after }) => after.id);

describe("diffSnapshots", () => {
  const before = snapshot("2026-12-23", [
    offer("cheaper"),
    offer("dearer"),
    offer("on-sale"),
    offer("sold-out"),
    offer("restocked", { inStock: false }),
    offer("delisted"),
    offer("steady"),
  ]);
  const after = snapshot("2027-01-05", [
    offer("cheaper", { priceCents: 1800 }),
    offer("dearer", { priceCents: 2200 }),
    offer("on-sale", { compareAtCents: 2500 }),
    offer("sold-out", { inStock: false }),
    offer("restocked"),
    offer("steady"),
    offer("brand-new", { packSize: null }),
  ]);
  const changes = diffSnapshots(before, after);

  it("lists an offer under each thing that changed about it", () => {
    expect({
      priceMoves: afterIds(changes.priceMoves),
      saleChanges: afterIds(changes.saleChanges),
      outOfStock: afterIds(changes.outOfStock),
      backInStock: afterIds(changes.backInStock),
      added: ids(changes.added),
      gone: ids(changes.gone),
    }).toEqual({
      priceMoves: ["protein-malta:cheaper", "protein-malta:dearer"],
      saleChanges: ["protein-malta:on-sale"],
      outOfStock: ["protein-malta:sold-out"],
      backInStock: ["protein-malta:restocked"],
      added: ["protein-malta:brand-new"],
      gone: ["protein-malta:delisted"],
    });
  });

  it("counts the offers and the sized ones in each crawl", () => {
    expect(changes.offers).toEqual({ before: 7, after: 7, sizedBefore: 7, sizedAfter: 6 });
  });

  it("says in one line what moved", () => {
    expect(summariseChanges(changes)).toBe(
      "since 2026-12-23: 2 prices changed (1 down, 1 up), 1 back in stock, 1 out of stock, 1 new, 1 gone",
    );
  });

  it("flags a new offer and an offer whose flag is new, not one that kept its flag", () => {
    const flagged = diffSnapshots(
      snapshot("2026-12-23", [offer("kept", { packSizeFlags: ["multiplier"] }), offer("gained")]),
      snapshot("2027-01-05", [
        offer("kept", { packSizeFlags: ["multiplier"] }),
        offer("gained", { packSizeFlags: ["suspect-multipack"] }),
        offer("arrived", { packSizeFlags: ["multiplier"] }),
      ]),
    );
    expect(ids(flagged.newlyFlagged)).toEqual(["protein-malta:arrived", "protein-malta:gained"]);
  });

  it("separates the bundles that need their contents entered", () => {
    const { bundles } = diffSnapshots(
      snapshot("2026-12-23", [], [bundle("emptied"), bundle("repriced"), bundle("dropped")]),
      snapshot(
        "2027-01-05",
        [],
        [
          bundle("emptied", { items: [] }),
          bundle("repriced", { priceCents: 4500 }),
          bundle("unfilled", { items: [] }),
          bundle("filled"),
        ],
      ),
    );
    expect({
      lostContents: ids(bundles.lostContents),
      addedWithoutContents: ids(bundles.addedWithoutContents),
      added: ids(bundles.added),
      gone: ids(bundles.gone),
      priceMoves: afterIds(bundles.priceMoves),
    }).toEqual({
      lostContents: ["protein-malta:emptied"],
      addedWithoutContents: ["protein-malta:unfilled"],
      added: ["protein-malta:filled", "protein-malta:unfilled"],
      gone: ["protein-malta:dropped"],
      priceMoves: ["protein-malta:repriced"],
    });
  });
});

describe("buildChangesReport", () => {
  it("says so when no shop has two crawls", () => {
    expect(buildChangesReport([])).toContain("No shop has an earlier crawl");
  });

  it("puts the biggest drop first and leaves out empty sections", () => {
    const report = buildChangesReport([
      diffSnapshots(
        snapshot("2026-12-23", [offer("small-drop"), offer("big-drop")]),
        snapshot("2027-01-05", [
          offer("small-drop", { priceCents: 1900 }),
          offer("big-drop", { priceCents: 1500 }),
        ]),
      ),
    ]);
    expect(report.indexOf("big-drop")).toBeLessThan(report.indexOf("small-drop"));
    expect(report).not.toContain("Price rises");
  });
});
