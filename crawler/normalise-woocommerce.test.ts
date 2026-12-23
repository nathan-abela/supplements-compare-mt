import { describe, expect, it } from "vite-plus/test";

import { ShopSnapshotSchema } from "../src/lib/offer-schema.ts";
import { shopById } from "../src/lib/shops.ts";
import type { ShopId } from "../src/lib/shops.ts";
import { normaliseWoo } from "./normalise-woocommerce.ts";
import type { NormaliseResult } from "./offer-parts.ts";

const SITE = "https://maltaelitesupps.com";
const IMAGE = `${SITE}/wp-content/uploads/pack.webp`;

function category(name: string, path: string): Record<string, string> {
  return { name, link: `${SITE}/product-category/${path}/` };
}

const CREATINE = category("Creatine", "performance/creatine");
const BARS = category(
  "Bars &amp; Cookies &amp; Wafers &amp; more",
  "healthy-foods-snacks/cookies-wafers",
);
const QNT = category("QNT", "brands/qnt");

function item(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 1,
    parent: 0,
    type: "simple",
    name: "QNT Creatine Monohydrate &#8211; 300g",
    slug: "qnt-creatine-300g",
    variation: "",
    permalink: `${SITE}/product/qnt-creatine-300g/`,
    prices: { price: "1999", regular_price: "1999", currency_minor_unit: 2 },
    is_in_stock: true,
    images: [{ src: IMAGE }],
    categories: [CREATINE, QNT],
    attributes: [],
    ...patch,
  };
}

function variation(
  text: string,
  price: string,
  patch: Record<string, unknown> = {},
): Record<string, unknown> {
  return item({
    id: 2,
    parent: 1,
    type: "variation",
    variation: text,
    prices: { price, regular_price: price, currency_minor_unit: 2 },
    categories: [],
    ...patch,
  });
}

function normalise(shop: ShopId, ...items: Record<string, unknown>[]): NormaliseResult {
  const result = normaliseWoo(shopById(shop), items, "2026-12-23");
  ShopSnapshotSchema.parse(result.snapshot);
  return result;
}

describe("normaliseWoo", () => {
  it("turns a simple product into one offer", () => {
    const { snapshot } = normalise("mes", item());
    expect(snapshot.offers).toEqual([
      {
        id: "mes:qnt-creatine-300g",
        shop: "mes",
        url: `${SITE}/product/qnt-creatine-300g/`,
        title: "QNT Creatine Monohydrate – 300g",
        brand: "QNT",
        category: "creatine",
        form: "powder",
        packSize: { family: "weight", amount: 300 },
        packSizeFlags: [],
        flavours: [],
        priceCents: 1999,
        compareAtCents: null,
        inStock: true,
        imageUrl: IMAGE,
        productKey: null,
      },
    ]);
  });

  it("keeps the regular price when the product is reduced", () => {
    const prices = { price: "1599", regular_price: "1999", currency_minor_unit: 2 };
    expect(normalise("mes", item({ prices })).snapshot.offers[0]).toMatchObject({
      priceCents: 1599,
      compareAtCents: 1999,
    });
  });

  it("prices each pack of a variable product from its own variations", () => {
    const { snapshot } = normalise(
      "mes",
      item({
        type: "variable",
        name: "Nutrend Deluxe Protein Bars",
        slug: "nutrend-deluxe",
        categories: [BARS],
        prices: { price: "225", regular_price: "225", currency_minor_unit: 2 },
        attributes: [
          { name: "Flavour", has_variations: true },
          { name: "Individual | Box of 12", has_variations: true },
        ],
      }),
      variation("Flavour: Choc Brownie, Individual | Box of 12: Individual", "225"),
      variation("Flavour: Cookies &#38; Cream, Individual | Box of 12: Individual", "225", {
        is_in_stock: false,
      }),
      variation("Flavour: Choc Brownie, Individual | Box of 12: Box of 12", "2700"),
    );
    expect(snapshot.offers).toMatchObject([
      {
        id: "mes:nutrend-deluxe:box-of-12",
        title: "Nutrend Deluxe Protein Bars - Box of 12",
        form: "bar",
        packSize: { family: "bars", amount: 12 },
        priceCents: 2700,
        flavours: [{ name: "Choc Brownie", inStock: true }],
      },
      {
        id: "mes:nutrend-deluxe:individual",
        packSize: { family: "bars", amount: 1 },
        priceCents: 225,
        flavours: [
          { name: "Choc Brownie", inStock: true },
          { name: "Cookies & Cream", inStock: false },
        ],
      },
    ]);
  });

  it("treats an option without pack values as flavours of one offer", () => {
    const { snapshot } = normalise(
      "mes",
      item({ type: "variable", attributes: [{ name: "Smooth or Crunchy", has_variations: true }] }),
      variation("Smooth or Crunchy: Smooth", "1999"),
      variation("Smooth or Crunchy: Crunchy", "2099"),
    );
    expect(snapshot.offers).toHaveLength(1);
    expect(snapshot.offers[0]).toMatchObject({
      id: "mes:qnt-creatine-300g",
      priceCents: 1999,
      flavours: [
        { name: "Smooth", inStock: true },
        { name: "Crunchy", inStock: true },
      ],
    });
  });

  it("reads a size option as the pack", () => {
    const { snapshot } = normalise(
      "mes",
      item({
        type: "variable",
        name: "7Nutrition CreaCrystal",
        attributes: [{ name: "Size", has_variations: true }],
      }),
      variation("Size: 500g", "3999"),
      variation("Size: 300g", "2999"),
    );
    expect(
      snapshot.offers.map((offer) => [offer.id, offer.packSize?.amount, offer.priceCents]),
    ).toEqual([
      ["mes:qnt-creatine-300g:300g", 300, 2999],
      ["mes:qnt-creatine-300g:500g", 500, 3999],
    ]);
  });

  it("keeps bundles apart and skips sauces", () => {
    const bundle = item({
      slug: "offer",
      categories: [CREATINE, category("Bundles", "special-offers")],
    });
    const sauce = item({
      slug: "sauce",
      categories: [category("Sauces", "healthy-foods-snacks/sauces-syrups")],
    });
    const { snapshot, skipped } = normalise("mes", bundle, sauce);
    expect(skipped).toBe(1);
    expect(snapshot.offers).toEqual([]);
    expect(snapshot.bundles).toMatchObject([{ id: "mes:offer", priceCents: 1999 }]);
  });

  it("skips Nutritix demo products, which have no brand", () => {
    const demo = item({ slug: "demo", categories: [category("Protein", "protein")], brands: [] });
    const real = item({
      slug: "critical-whey",
      name: "APPLIED NUTRITION CRITICAL WHEY &#8211; 2000 G",
      categories: [category("Protein", "protein")],
      brands: [{ name: "Applied Nutrition" }],
    });
    const { snapshot, skipped } = normalise("ntx", demo, real);
    expect(skipped).toBe(1);
    expect(snapshot.offers).toMatchObject([
      {
        id: "ntx:critical-whey",
        brand: "Applied Nutrition",
        category: "protein",
        packSize: { family: "weight", amount: 2000 },
      },
    ]);
  });
});
