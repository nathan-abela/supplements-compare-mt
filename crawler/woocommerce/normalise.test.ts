import { describe, expect, it } from "vite-plus/test";

import { ShopSnapshotSchema } from "../../src/lib/model/offer-schema.ts";
import { shopById } from "../../src/lib/model/shops.ts";
import type { ShopId } from "../../src/lib/model/shops.ts";
import { normaliseWoo } from "./normalise.ts";
import type { NormaliseResult } from "../offer-parts.ts";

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
    images: [{ src: `${SITE}/wp-content/uploads/pack-full.webp`, thumbnail: IMAGE }],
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
    const { snapshot } = normalise("malta-elite-supps", item());
    expect(snapshot.offers).toEqual([
      {
        id: "malta-elite-supps:qnt-creatine-300g",
        shop: "malta-elite-supps",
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
        productKey: "qnt-creatine-monohydrate-300g",
      },
    ]);
  });

  it("notes the larger copy of a picture, but never a full-size file", () => {
    const folder = `${SITE}/wp-content/uploads`;
    const pictured = (srcset: string): string | null | undefined => {
      const images = [{ src: `${folder}/a.png`, thumbnail: `${folder}/a-300x300.png`, srcset }];
      return normalise("malta-elite-supps", item({ images })).snapshot.offers[0]?.imageUrl;
    };
    const full = `${folder}/a.png 1080w, ${folder}/a-300x300.png 300w`;
    expect(pictured(`${full}, ${folder}/a-768x768.png 768w, ${folder}/a-600x640.png 600w`)).toBe(
      `${folder}/a-300x300.png#600x640`,
    );
    expect(pictured(full)).toBe(`${folder}/a-300x300.png`);
    expect(pictured(`${folder}/a.png 500w`)).toBe(`${folder}/a-300x300.png#500`);
  });

  it("keeps the regular price when the product is reduced", () => {
    const prices = { price: "1599", regular_price: "1999", currency_minor_unit: 2 };
    expect(normalise("malta-elite-supps", item({ prices })).snapshot.offers[0]).toMatchObject({
      priceCents: 1599,
      compareAtCents: 1999,
    });
  });

  describe("a price the feed's own fields leave out", () => {
    const amount = (euro: string): string =>
      `<span class="woocommerce-Price-amount amount"><span class="woocommerce-Price-currencySymbol" dir="auto">&euro;</span>${euro}</span>`;
    const reduced = `<del aria-hidden="true">${amount("15.99")}</del> <span class="screen-reader-text">Original price was: &euro;15.99.</span><ins>${amount("14.39")}</ins>`;
    const priced = (price: string, regular: string, html: string): NormaliseResult =>
      normalise(
        "malta-elite-supps",
        item({
          prices: { price, regular_price: regular, currency_minor_unit: 2 },
          price_html: html,
        }),
      );

    it("reads the displayed price, without calling a shop-wide discount a sale", () => {
      expect(priced("1599", "1599", reduced).snapshot.offers[0]).toMatchObject({
        priceCents: 1439,
        compareAtCents: null,
      });
    });

    it("keeps the old price of a product the shop reduced", () => {
      expect(priced("1399", "1599", reduced).snapshot.offers[0]).toMatchObject({
        priceCents: 1439,
        compareAtCents: 1599,
      });
    });

    it("reads thousands, and leaves a price range to the feed", () => {
      expect(priced("1", "1", amount("1,249.50")).snapshot.offers[0]?.priceCents).toBe(124950);
      const range = `${amount("2.35")} &ndash; ${amount("47.00")}`;
      expect(priced("235", "235", range).snapshot.offers[0]?.priceCents).toBe(235);
    });
  });

  it("prices each pack of a variable product from its own variations", () => {
    const { snapshot } = normalise(
      "malta-elite-supps",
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
        id: "malta-elite-supps:nutrend-deluxe:box-of-12",
        title: "Nutrend Deluxe Protein Bars - Box of 12",
        form: "bar",
        packSize: { family: "bars", amount: 12 },
        priceCents: 2700,
        flavours: [{ name: "Choc Brownie", inStock: true }],
      },
      {
        id: "malta-elite-supps:nutrend-deluxe:individual",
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
      "malta-elite-supps",
      item({ type: "variable", attributes: [{ name: "Smooth or Crunchy", has_variations: true }] }),
      variation("Smooth or Crunchy: Smooth", "1999"),
      variation("Smooth or Crunchy: Crunchy", "2099"),
    );
    expect(snapshot.offers).toHaveLength(1);
    expect(snapshot.offers[0]).toMatchObject({
      id: "malta-elite-supps:qnt-creatine-300g",
      priceCents: 1999,
      flavours: [
        { name: "Smooth", inStock: true },
        { name: "Crunchy", inStock: true },
      ],
    });
  });

  it("reads a size option as the pack", () => {
    const { snapshot } = normalise(
      "malta-elite-supps",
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
      ["malta-elite-supps:qnt-creatine-300g:300g", 300, 2999],
      ["malta-elite-supps:qnt-creatine-300g:500g", 500, 3999],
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
    const { snapshot, skipped } = normalise("malta-elite-supps", bundle, sauce);
    expect(skipped).toBe(1);
    expect(snapshot.offers).toEqual([]);
    expect(snapshot.bundles).toMatchObject([{ id: "malta-elite-supps:offer", priceCents: 1999 }]);
  });

  it("tells the stacks from the single tubs in the shop's seasonal offers", () => {
    const offers = [CREATINE, category("December Offers &amp; Bundles", "december-offers")];
    const { snapshot } = normalise(
      "malta-elite-supps",
      item({ slug: "stack", name: "Winter Arc: Whey 2KG + Creatine 500g", categories: offers }),
      item({ slug: "two", name: "January Offer: Creatine 500g (X2)", categories: offers }),
      item({ slug: "tub", name: "Creatine 500g + FREE Shaker", categories: offers }),
    );
    expect(snapshot.bundles.map((bundle) => bundle.id)).toEqual([
      "malta-elite-supps:stack",
      "malta-elite-supps:two",
    ]);
    expect(snapshot.offers.map((offer) => offer.id)).toEqual(["malta-elite-supps:tub"]);
  });

  it("files kombucha under drinks, though the shop calls it health", () => {
    const kombucha = item({
      name: "YAYA Organic Kombucha Mate 330ml",
      categories: [
        category("Digestion", "health-wellness/digestion-gut-health"),
        category("YAYA Kombucha", "brands/yaya-kombucha"),
      ],
    });
    expect(normalise("malta-elite-supps", kombucha).snapshot.offers[0]).toMatchObject({
      category: "drinks",
      form: "drink",
    });
  });

  it("sizes a vial sold singly or by the box from its description", () => {
    const { snapshot } = normalise(
      "malta-elite-supps",
      item({
        type: "variable",
        name: "Nutrend MagnesLife",
        description: "<p>1 monodose</p><table><td>100 ml</td><td>25 ml</td></table>",
        categories: [category("Magnesium", "health-wellness/magnesium")],
        attributes: [{ name: "Individual or Box", has_variations: true }],
      }),
      variation("Individual or Box: Individual", "125"),
      variation("Individual or Box: Box of 10", "1250"),
    );
    const each = { value: 25, unit: "ml" };
    expect(snapshot.offers.map((offer) => offer.packSize)).toEqual([
      { family: "drinks", amount: 10, each },
      { family: "drinks", amount: 1, each },
    ]);
  });

  it("skips gift vouchers filed under bundles", () => {
    const voucher = item({
      name: "Gift Vouchers",
      slug: "christmas-gift-vouchers",
      categories: [category("Bundles", "special-offers")],
    });
    const { snapshot, skipped } = normalise("malta-elite-supps", voucher);
    expect(skipped).toBe(1);
    expect(snapshot.bundles).toEqual([]);
  });
});

describe("normaliseWoo on a shop that states its brands in words", () => {
  const shop = "https://supplementsmalta.com";
  const filed = (...paths: string[]): Record<string, string>[] =>
    paths.map((path) => ({ name: path, link: `${shop}/product-category/${path}/` }));
  const tub = (patch: Record<string, unknown> = {}): Record<string, unknown> =>
    item({
      name: "100% WHEY PROTEIN PROFESSIONAL (1,815 KG) (Copy)",
      slug: "whey-professional",
      permalink: `${shop}/product/whey-professional/`,
      description: "<p>Scitec Nutrition whey with added amino acids.</p>",
      categories: filed("amino-acid-formulas", "creatine-formulas", "whey-protein-concentrate"),
      ...patch,
    });
  const offerOf = (...items: Record<string, unknown>[]) =>
    normalise("supplements-malta", ...items).snapshot.offers[0];

  it("reads the brand from the description and the category from the title's product", () => {
    expect(offerOf(tub())).toMatchObject({
      title: "100% WHEY PROTEIN PROFESSIONAL (1,815 KG)",
      brand: "Scitec Nutrition",
      category: "protein",
      packSize: { family: "weight", amount: 1815 },
    });
  });

  it("trusts a brand in the title over one the description names", () => {
    const named = tub({ name: "BiotechUSA Iso Whey Zero 2270g" });
    expect(offerOf(named)?.brand).toBe("BioTechUSA");
  });

  it("reads a brand from the category names last", () => {
    const filedAs = [
      { name: "Scitec Essentials", link: `${shop}/product-category/scitec-essentials/` },
    ];
    const plain = tub({ name: "Ashwagandha (60 caps)", description: "", categories: filedAs });
    const other = tub({ description: "<p>By BioTechUSA.</p>", categories: filedAs });
    expect(offerOf(plain)?.brand).toBe("Scitec Nutrition");
    expect(offerOf(other)?.brand).toBe("BioTechUSA");
  });

  it("files a product by its title before the shop's broad labels", () => {
    const aminos = tub({
      name: "BCAA-XPRESS (700 GR.)",
      categories: filed("preworkouts", "protein-formulas", "amino-powders/bcaa"),
    });
    expect(offerOf(aminos)?.category).toBe("amino-acids");
  });

  it("leaves a size option unread when it holds a placeholder", () => {
    const capsules = tub({
      type: "variable",
      name: "ZMB (60 CAPS)",
      categories: filed("recovery-support"),
      attributes: [{ name: "size", has_variations: true }],
    });
    expect(offerOf(capsules, variation("size: 0,92 kg", "2500"))).toMatchObject({
      id: "supplements-malta:whey-professional",
      packSize: { family: "count", amount: 60 },
    });
  });

  it("tells a bundle by its title", () => {
    const pair = tub({ name: "Radical Whey 2kg + BCAA Express 280g" });
    const { snapshot } = normalise("supplements-malta", pair);
    expect(snapshot.offers).toEqual([]);
    expect(snapshot.bundles).toHaveLength(1);
  });
});
