import { describe, expect, it } from "vite-plus/test";

import { ShopSnapshotSchema } from "../../src/lib/offer-schema.ts";
import { shopById } from "../../src/lib/shops.ts";
import { normaliseWix } from "./normalise.ts";
import type { NormaliseResult } from "../offer-parts.ts";
import { extractWixProduct } from "./feed.ts";

const SITE = "https://www.jsuppsmalta.com/product-page";
const IMAGE = "https://static.wixstatic.com/media/pack.png";

function item(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    price: 33.95,
    comparePrice: 0,
    optionsSelections: [],
    inventory: { status: "in_stock" },
    ...patch,
  };
}

function option(title: string, values: [id: number, value: string][]): Record<string, unknown> {
  return { title, selections: values.map(([id, value]) => ({ id, value })) };
}

function product(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: "Bulk Ashwagandha KSM-66 (90 Capsules)",
    urlPart: "bulk-ashwagandha",
    brand: null,
    ribbon: "",
    price: 33.95,
    discountedPrice: 33.95,
    isInStock: true,
    categories: [
      { name: "All Products" },
      { name: "Bulk" },
      { name: "Health and Wellness" },
      { name: "Individual Products" },
    ],
    media: [{ fullUrl: IMAGE }],
    options: [],
    productItems: [item()],
    ...patch,
  };
}

function normalise(...products: Record<string, unknown>[]): NormaliseResult {
  const pages = products.map((entry) => ({
    url: `${SITE}/${String(entry.urlPart)}`,
    product: entry,
  }));
  const result = normaliseWix(shopById("j-supps"), pages, "2026-12-23");
  ShopSnapshotSchema.parse(result.snapshot);
  return result;
}

describe("extractWixProduct", () => {
  it("finds the product record inside the page data", () => {
    const record = { urlPart: "whey", productItems: [] };
    const data = {
      appsWarmupData: { app: { productPage_EUR_whey: { catalog: { product: record } } } },
    };
    const html = `<html><script type="application/json" id="wix-warmup-data">${JSON.stringify(data)}</script></html>`;
    expect(extractWixProduct(html)).toEqual(record);
  });

  it("returns null for a page without a product", () => {
    expect(extractWixProduct("<html></html>")).toBeNull();
    expect(
      extractWixProduct('<script type="application/json" id="wix-warmup-data">{}</script>'),
    ).toBeNull();
  });
});

describe("normaliseWix", () => {
  it("turns a product without options into one offer", () => {
    const { snapshot } = normalise(product());
    expect(snapshot.offers).toEqual([
      {
        id: "j-supps:bulk-ashwagandha",
        shop: "j-supps",
        url: `${SITE}/bulk-ashwagandha`,
        title: "Bulk Ashwagandha KSM-66 (90 Capsules)",
        brand: "Bulk",
        category: "vitamins",
        form: "capsules",
        packSize: { family: "count", amount: 90 },
        packSizeFlags: [],
        flavours: [],
        priceCents: 3395,
        compareAtCents: null,
        inStock: true,
        imageUrl: IMAGE,
        productKey: "bulk-ashwagandha-ksm-66-90-count",
      },
    ]);
  });

  it("reads Wix's compare price as the reduced price", () => {
    const reduced = item({
      price: 39.99,
      comparePrice: 29.99,
      inventory: { status: "out_of_stock" },
    });
    expect(normalise(product({ productItems: [reduced] })).snapshot.offers[0]).toMatchObject({
      priceCents: 2999,
      compareAtCents: 3999,
      inStock: false,
    });
  });

  it("lists flavours chosen at the till and ignores free gifts", () => {
    const { snapshot } = normalise(
      product({
        options: [
          option("Flavour", [
            [1, "Sour Apple"],
            [2, "Tropical"],
          ]),
          option("FREE Sample", [
            [3, "Applied Nutrition EAA 91g"],
            [4, "None"],
          ]),
        ],
      }),
    );
    expect(snapshot.offers).toHaveLength(1);
    expect(snapshot.offers[0]?.flavours).toEqual([
      { name: "Sour Apple", inStock: true },
      { name: "Tropical", inStock: true },
    ]);
  });

  it("splits tracked sizes into offers with their own price and stock", () => {
    const { snapshot } = normalise(
      product({
        name: "Grenade Protein Bar",
        urlPart: "grenade-bar",
        categories: [{ name: "Snacks" }, { name: "Grenade" }],
        options: [
          option("Size", [
            [1, "6 Bars"],
            [2, "12 Bars (€2.50 Each)"],
          ]),
          option("Flavour", [
            [3, "Oreo"],
            [4, "Mixed"],
          ]),
        ],
        productItems: [
          item({ price: 16, optionsSelections: [1, 3] }),
          item({ price: 16, optionsSelections: [1, 4], inventory: { status: "out_of_stock" } }),
          item({ price: 30, optionsSelections: [2, 3] }),
        ],
      }),
    );
    expect(snapshot.offers).toMatchObject([
      {
        id: "j-supps:grenade-bar:12-bars-2-50-each",
        brand: "Grenade",
        category: "bars-snacks",
        form: "bar",
        packSize: { family: "bars", amount: 12 },
        priceCents: 3000,
        flavours: [{ name: "Oreo", inStock: true }],
      },
      {
        id: "j-supps:grenade-bar:6-bars",
        packSize: { family: "bars", amount: 6 },
        priceCents: 1600,
        flavours: [
          { name: "Oreo", inStock: true },
          { name: "Mixed", inStock: false },
        ],
      },
    ]);
  });

  it("names a yes to an upsell question after the question", () => {
    const { snapshot } = normalise(
      product({
        name: "Applied Nutrition Creatine Monohydrate",
        urlPart: "an-creatine",
        categories: [{ name: "Applied Nutrition" }, { name: "Creatine" }],
        options: [
          option("Supersize to 500g Creatine?", [
            [1, "Yes (Save Extra 5%)"],
            [2, "No"],
          ]),
        ],
        productItems: [
          item({ price: 51.5, comparePrice: 29, optionsSelections: [1] }),
          item({ price: 35.5, comparePrice: 19.99, optionsSelections: [2] }),
        ],
      }),
    );
    expect(
      snapshot.offers.map((offer) => [offer.id, offer.packSize?.amount ?? null, offer.priceCents]),
    ).toEqual([
      ["j-supps:an-creatine", null, 1999],
      ["j-supps:an-creatine:supersize-to-500g-creatine", 500, 2900],
    ]);
  });

  it("ignores a yes or no question about a free gift", () => {
    const { snapshot } = normalise(
      product({
        options: [
          option("Add FREE ABE Shaker?", [
            [1, "Yes"],
            [2, "No"],
          ]),
        ],
        productItems: [item({ optionsSelections: [1] }), item({ optionsSelections: [2] })],
      }),
    );
    expect(snapshot.offers.map((offer) => offer.id)).toEqual(["j-supps:bulk-ashwagandha"]);
  });

  it("reads a size the title lacks from the first line of the description", () => {
    const description = JSON.stringify({
      nodes: [
        { type: "PARAGRAPH", nodes: [] },
        {
          type: "PARAGRAPH",
          nodes: [{ type: "TEXT", textData: { text: "Ghost Whey (900g - 26 Servings)" } }],
        },
        { type: "PARAGRAPH", nodes: [{ type: "TEXT", textData: { text: "Mix 35g with water" } }] },
      ],
    });
    const ghost = product({
      name: "Ghost Whey Protein",
      categories: [{ name: "Protein" }],
      description,
    });
    expect(normalise(ghost).snapshot.offers[0]?.packSize).toEqual({
      family: "weight",
      amount: 900,
    });
    const plain = product({ name: "Ghost Whey Protein", description: "<p>900g</p>" });
    expect(normalise(plain).snapshot.offers[0]?.packSize).toBeNull();
  });

  it("merges items that differ only in a free sample", () => {
    const { snapshot } = normalise(
      product({
        options: [
          option("Flavour", [[1, "Green Apple"]]),
          option("FREE Sample", [
            [2, "EAA 91g"],
            [3, "None"],
          ]),
        ],
        productItems: [
          item({ optionsSelections: [1, 2], inventory: { status: "out_of_stock" } }),
          item({ optionsSelections: [1, 3] }),
        ],
      }),
    );
    expect(snapshot.offers).toHaveLength(1);
    expect(snapshot.offers[0]?.flavours).toEqual([{ name: "Green Apple", inStock: true }]);
  });

  it("keeps bundles apart and skips pages without a product", () => {
    const bundle = product({
      urlPart: "bundle",
      categories: [{ name: "Bundles" }, { name: "Protein" }],
    });
    const pages = [
      { url: `${SITE}/bundle`, product: bundle },
      { url: `${SITE}/gone`, product: null },
    ];
    const { snapshot } = normaliseWix(shopById("j-supps"), pages, "2026-12-23");
    expect(snapshot.offers).toEqual([]);
    expect(snapshot.bundles).toMatchObject([{ id: "j-supps:bundle", priceCents: 3395 }]);
  });
});
