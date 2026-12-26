import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

import { priceBundles } from "../bundles/bundles.ts";
import { packCatalogue, unpackCatalogue } from "./catalogue-file.ts";
import type { CatalogueFile } from "./catalogue-file.ts";
import { buildCatalogue, buildFlavourPictures } from "./catalogue.ts";
import type { Catalogue } from "./catalogue.ts";
import type { Offer, ShopSnapshot } from "../model/offer-schema.ts";

function send(catalogue: Catalogue): Catalogue {
  return unpackCatalogue(JSON.parse(JSON.stringify(packCatalogue(catalogue))) as CatalogueFile);
}

function offer(handle: string, priceCents: number): Offer {
  return {
    id: `boost:${handle}`,
    shop: "boost",
    url: `https://boost.com.mt/products/${handle}`,
    title: "Applied Nutrition Critical Whey 2kg",
    brand: "Applied Nutrition",
    category: "protein",
    form: "powder",
    packSize: { family: "weight", amount: 2000 },
    packSizeFlags: [],
    flavours: [],
    priceCents,
    compareAtCents: null,
    inStock: true,
    imageUrl: null,
    productKey: "applied-nutrition-critical-whey-2kg",
  };
}

describe("packCatalogue", () => {
  const key = "applied-nutrition-critical-whey-2kg";
  const catalogue = buildCatalogue([
    {
      shop: "boost",
      checkedAt: "2026-01-01",
      offers: [offer("whey-vanilla", 5000), offer("whey-banana", 5500), offer("whey-mocha", 6000)],
      bundles: [
        {
          id: "boost:stack",
          shop: "boost",
          url: "https://boost.com.mt/products/stack",
          title: "Stack",
          priceCents: 5200,
          compareAtCents: null,
          inStock: true,
          imageUrl: null,
          items: [
            { offerId: "boost:whey-mocha", label: "Whey", quantity: 1 },
            { offerId: null, label: "Shaker", quantity: 1 },
          ],
        },
      ],
    },
  ]);
  const file = packCatalogue(catalogue);

  it("keeps the product keys of listings in bundles only", () => {
    expect(file.productKeys).toEqual({ "boost:whey-mocha": key });
  });

  it("leaves out the listing a shop's price already links to", () => {
    expect(file.otherListings).toEqual({
      "boost.com.mt/products/whey-banana": [key],
      "boost.com.mt/products/whey-mocha": [key],
    });
  });

  it("finds every listing again once unpacked", () => {
    expect(send(catalogue).productKeysByListing).toEqual(catalogue.productKeysByListing);
  });
});

describe("the committed snapshots, packed and unpacked", () => {
  const folder = new URL("../../../data/snapshots/", import.meta.url);
  const snapshots = readdirSync(folder).map(
    (name) => JSON.parse(readFileSync(new URL(name, folder), "utf8")) as ShopSnapshot,
  );
  const full = buildCatalogue(snapshots);
  const { productKeys, ...sent } = send(full);

  it("give the site the same products, bundles, listings and date", () => {
    const { productKeys: _, ...expected } = full;
    expect(sent).toEqual(expected);
  });

  it("name every flavour picture after a product and flavour the site has", () => {
    const flavours = new Map(sent.products.map((product) => [product.key, product.flavours]));
    const unknown = Object.entries(buildFlavourPictures(snapshots)).flatMap(([key, pictures]) =>
      Object.keys(pictures ?? {}).filter((name) => !flavours.get(key)?.includes(name)),
    );
    expect(unknown).toEqual([]);
  });

  it("price every bundle the same", () => {
    expect(priceBundles({ ...sent, productKeys })).toEqual(priceBundles(full));
  });
});
