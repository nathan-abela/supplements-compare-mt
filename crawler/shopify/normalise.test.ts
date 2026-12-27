import { describe, expect, it } from "vite-plus/test";

import { ShopSnapshotSchema } from "../../src/lib/model/offer-schema.ts";
import { shopById } from "../../src/lib/model/shops.ts";
import type { ShopId } from "../../src/lib/model/shops.ts";
import { normaliseShopify } from "./normalise.ts";
import type { NormaliseResult } from "../offer-parts.ts";

const IMAGE = "https://cdn.shopify.com/s/files/1/pack.jpg";

function variant(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    option1: "Default Title",
    option2: null,
    option3: null,
    price: "24.99",
    compare_at_price: null,
    available: true,
    featured_image: null,
    ...patch,
  };
}

function product(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    title: "Skull Labs Creatine (300g)",
    handle: "skull-labs-creatine",
    vendor: "Skull Labs",
    product_type: "Creatine",
    tags: [],
    variants: [variant()],
    images: [{ src: IMAGE }],
    options: [{ name: "Title" }],
    ...patch,
  };
}

function normalise(shop: ShopId, ...products: Record<string, unknown>[]): NormaliseResult {
  const result = normaliseShopify(shopById(shop), products, "2026-12-23");
  ShopSnapshotSchema.parse(result.snapshot);
  return result;
}

describe("normaliseShopify", () => {
  it("turns a single-variant product into one offer", () => {
    const { snapshot } = normalise("supplemented-malta", product());
    expect(snapshot.offers).toEqual([
      {
        id: "supplemented-malta:skull-labs-creatine",
        shop: "supplemented-malta",
        url: "https://supplementedmalta.com/products/skull-labs-creatine",
        title: "Skull Labs Creatine (300g)",
        brand: "Skull Labs",
        category: "creatine",
        form: "powder",
        packSize: { family: "weight", amount: 300 },
        packSizeFlags: [],
        flavours: [],
        priceCents: 2499,
        compareAtCents: null,
        inStock: true,
        imageUrl: IMAGE,
        productKey: "skull-labs-creatine-300g",
      },
    ]);
  });

  it("keeps a flavour's own picture and drops one that two flavours share", () => {
    const picture = (name: string): Record<string, string> => ({
      src: `https://cdn.shopify.com/s/files/1/${name}.jpg`,
    });
    const { snapshot } = normalise(
      "supplemented-malta",
      product({
        options: [{ name: "Flavour" }],
        variants: [
          variant({ option1: "Cola", featured_image: picture("cola") }),
          variant({ option1: "Mango", featured_image: picture("mango") }),
          variant({ option1: "Lemon", featured_image: picture("tub") }),
          variant({ option1: "Lime", featured_image: picture("tub") }),
        ],
      }),
    );
    expect(snapshot.offers[0].flavours.map(({ imageUrl }) => imageUrl)).toEqual([
      picture("cola").src,
      picture("mango").src,
      undefined,
      undefined,
    ]);
  });

  it("collapses flavours and leads with the cheapest one in stock", () => {
    const { snapshot } = normalise(
      "supplemented-malta",
      product({
        options: [{ name: "Flavour" }],
        variants: [
          variant({ option1: "Cola", price: "19.99", available: false }),
          variant({ option1: "Mango", price: "24.99", compare_at_price: "32.99" }),
          variant({ option1: "Peach", price: "26.99" }),
        ],
      }),
    );
    expect(snapshot.offers).toHaveLength(1);
    expect(snapshot.offers[0]).toMatchObject({
      priceCents: 2499,
      compareAtCents: 3299,
      inStock: true,
      flavours: [
        { name: "Cola", inStock: false, priceCents: 1999 },
        { name: "Mango", inStock: true },
        { name: "Peach", inStock: true, priceCents: 2699 },
      ],
    });
    expect(snapshot.offers[0].flavours[1]).not.toHaveProperty("priceCents");
  });

  it("takes the flavour and the brand spelling from the title of a one-flavour listing", () => {
    const { snapshot } = normalise(
      "protein-malta",
      product({
        title: "AN Critical Whey White Choc Pistachio 2Kg",
        handle: "an-critical-whey-white-choc-pistachio",
        vendor: "APPLIED NUTRITION",
        product_type: "Protein",
      }),
    );
    expect(snapshot.offers[0]).toMatchObject({
      brand: "Applied Nutrition",
      flavours: [{ name: "White Chocolate Pistachio", inStock: true }],
      productKey: "applied-nutrition-critical-whey-2kg",
    });
  });

  it("drops a compare-at price that is not above the price", () => {
    const { snapshot } = normalise(
      "supplemented-malta",
      product({ variants: [variant({ compare_at_price: "0.00" })] }),
    );
    expect(snapshot.offers[0]?.compareAtCents).toBeNull();
  });

  it("splits a product into one offer per pack size", () => {
    const { snapshot } = normalise(
      "boost",
      product({
        title: "NOW Foods NAC 600mg",
        handle: "now-foods-nac-600mg",
        vendor: "Now Foods",
        product_type: "",
        tags: ["Antioxidants", "Veg Capsules"],
        options: [{ name: "Size" }],
        variants: [
          variant({ option1: "100 Veg Capsules", price: "23.99" }),
          variant({ option1: "250 Veg Capsules", price: "50.99" }),
        ],
      }),
    );
    expect(
      snapshot.offers.map((offer) => [offer.id, offer.packSize?.amount, offer.priceCents]),
    ).toEqual([
      ["boost:now-foods-nac-600mg:100-veg-capsules", 100, 2399],
      ["boost:now-foods-nac-600mg:250-veg-capsules", 250, 5099],
    ]);
    expect(snapshot.offers[0]).toMatchObject({
      category: "vitamins",
      form: "capsules",
      flavours: [],
    });
  });

  it("reads Protein Malta's tags and ignores its lone customer option", () => {
    const { snapshot } = normalise(
      "protein-malta",
      product({
        title: "Applied Nutrition Critical Mass OriginalVanilla6Kg",
        handle: "critical-mass-vanilla",
        vendor: "APPLIED NUTRITION",
        product_type: "Protein",
        tags: ["Brand_Applied Nutrition", "Type_Protein", "Subtype_Weight Gainers"],
        options: [{ name: "Customer" }],
        variants: [variant({ option1: "GS", price: "62.50" })],
      }),
    );
    expect(snapshot.offers[0]).toMatchObject({
      id: "protein-malta:critical-mass-vanilla",
      title: "Applied Nutrition Critical Mass OriginalVanilla6Kg",
      brand: "Applied Nutrition",
      category: "mass-gainers",
      form: "powder",
      packSize: { family: "weight", amount: 6000 },
    });
  });

  it("trusts the shop's container count over a box size in the title", () => {
    const { snapshot } = normalise(
      "protein-malta",
      product({
        title: "ZAN Na11 Hydration Lime And Cucumber *12 330ml",
        tags: ["Type_Drinks", "Subtype_Isotonic Drinks", "with-deposit", "multiplier-1"],
        variants: [variant({ price: "2.89" })],
      }),
    );
    expect(snapshot.offers[0]).toMatchObject({
      category: "drinks",
      form: "drink",
      packSize: { family: "drinks", amount: 1, each: { value: 330, unit: "ml" } },
      packSizeFlags: [],
    });
  });

  it("flags a box title sold at a single-item price", () => {
    const { snapshot } = normalise(
      "protein-malta",
      product({
        title: "NT Excellent 25% Protein Bar Chocolate Coconut x30",
        tags: ["Type_Foods Snacks & Protein Bars", "Subtype_Protein Bars"],
        variants: [variant({ price: "1.75" })],
      }),
    );
    expect(snapshot.offers[0]).toMatchObject({
      packSize: { family: "bars", amount: 30 },
      packSizeFlags: ["suspect-multipack"],
    });
  });

  it("keeps bundles apart from offers", () => {
    const { snapshot } = normalise(
      "supplemented-malta",
      product({ title: "ABE Bundle", handle: "abe-bundle", product_type: "Bundles" }),
    );
    expect(snapshot.offers).toEqual([]);
    expect(snapshot.bundles).toMatchObject([
      { id: "supplemented-malta:abe-bundle", priceCents: 2499, items: [] },
    ]);
  });

  it("skips gift cards, apparel and products outside supplements", () => {
    const giftCard = product({ handle: "gift", options: [{ name: "Denominations" }] });
    const shirt = product({ handle: "shirt", product_type: "Apparel" });
    expect(normalise("supplemented-malta", giftCard, shirt)).toMatchObject({
      skipped: 2,
      snapshot: { offers: [] },
    });

    const soap = product({ handle: "soap", tags: ["cat_beauty"] });
    const whey = product({ handle: "whey", tags: ["cat_sports_nutrition", "whey_protein_sup"] });
    const { snapshot, skipped } = normalise("prime-health", soap, whey);
    expect(skipped).toBe(1);
    expect(snapshot.offers.map((offer) => [offer.id, offer.category])).toEqual([
      ["prime-health:whey", "protein"],
    ]);
  });

  it("reads the brand from the description when the vendor is the shop itself", () => {
    const flakes = product({
      title: "Magnesium Chloride flakes 1kg",
      vendor: "Prime Health Shop",
      tags: ["cat_vitamins_supplements"],
      body_html: "<p>DeliFood Magnesium Chloride crystals</p>",
    });
    expect(normalise("prime-health", flakes).snapshot.offers[0]?.brand).toBe("DeliFood");
  });

  it("leaves out the brand when the vendor is the shop itself", () => {
    const { snapshot } = normalise("supplemented-malta", product({ vendor: "Supplemented Malta" }));
    expect(snapshot.offers[0]?.brand).toBeNull();
  });

  it("reads Titan Fuel's brand and category from the title, never from its vendor", () => {
    const totalWar = product({
      title: "Total War Pre-Workout 441g",
      handle: "total-war",
      vendor: "My Store",
      product_type: "",
    });
    const zinc = product({
      title: "NOW Foods Zinc 50mg",
      handle: "zinc",
      vendor: "TITAN FUEL",
      product_type: "Supplements",
      tags: ["Now Food", "Minerals"],
    });
    const { offers } = normalise("titan-fuel", totalWar, zinc).snapshot;
    expect(offers.map((offer) => [offer.brand, offer.category])).toEqual([
      ["Redcon1", "pre-workout"],
      ["Now Foods", "vitamins"],
    ]);
  });

  it("keeps a Titan Fuel stack apart as a bundle", () => {
    const stack = product({
      title: "Mutant Hardcore Stack",
      handle: "stack",
      vendor: "TITAN FUEL",
    });
    const { snapshot } = normalise("titan-fuel", stack);
    expect(snapshot.offers).toEqual([]);
    expect(snapshot.bundles.map((bundle) => bundle.id)).toEqual(["titan-fuel:stack"]);
  });

  it("reads an option named after one of its own values as the flavour", () => {
    const gel = product({
      title: "Applied Nutrition Isotonic Energy Gel",
      handle: "gel",
      vendor: "TITAN FUEL",
      options: [{ name: "cola" }],
      variants: [variant({ option1: "Cola" }), variant({ option1: "Blackcurrant" })],
    });
    const { offers } = normalise("titan-fuel", gel).snapshot;
    expect(offers.map((offer) => offer.id)).toEqual(["titan-fuel:gel"]);
    expect(offers[0]?.flavours.map((flavour) => flavour.name)).toEqual(["Cola", "Blackcurrant"]);
  });

  it("gives a box that states no count no size, and the single item its own", () => {
    const shot = product({
      title: "ABE Ultimate Pre Workout Shot 60ml",
      handle: "shot",
      vendor: "TITAN FUEL",
      options: [{ name: "Size" }],
      variants: [
        variant({ option1: "Individual", price: "2.60" }),
        variant({ option1: "Box", price: "30.00" }),
      ],
    });
    const { offers } = normalise("titan-fuel", shot).snapshot;
    expect(Object.fromEntries(offers.map((offer) => [offer.id, offer.packSize]))).toEqual({
      "titan-fuel:shot:individual": {
        family: "drinks",
        amount: 1,
        each: { value: 60, unit: "ml" },
      },
      "titan-fuel:shot:box": null,
    });
  });

  it("reads XXL Nutrition Malta's own brand, its categories from titles and a combi as a bundle", () => {
    const whey = product({
      title: "Whey Isolate Zero - 1000 g",
      handle: "whey",
      vendor: "XXL Nutrition Malta",
      product_type: "",
    });
    const bar = product({
      title: "Crunchy Protein Bar - 12 Pack",
      handle: "bar",
      vendor: "XXL Nutrition",
      product_type: "",
    });
    const combi = product({
      title: "Deep Sleep Combi",
      handle: "combi",
      vendor: "XXL Nutrition Malta",
      product_type: "",
    });
    const { snapshot } = normalise("xxl-nutrition", whey, bar, combi);
    expect(snapshot.offers.map((offer) => [offer.brand, offer.category, offer.form])).toEqual([
      ["XXL Nutrition", "bars-snacks", "bar"],
      ["XXL Nutrition", "protein", "powder"],
    ]);
    expect(snapshot.bundles.map((bundle) => bundle.id)).toEqual(["xxl-nutrition:combi"]);
  });

  it("reads the size from a product's one pack option and keeps it out of the id", () => {
    const gainer = product({
      title: "Weight Gainer",
      handle: "gainer",
      vendor: "XXL Nutrition Malta",
      product_type: "",
      options: [{ name: "Flavor" }, { name: "Amount" }],
      variants: [
        variant({ option1: "Banana", option2: "2500 Grams" }),
        variant({ option1: "Chocolate", option2: "2500 Grams" }),
      ],
    });
    const { offers } = normalise("xxl-nutrition", gainer).snapshot;
    expect(offers.map((offer) => [offer.id, offer.packSize])).toEqual([
      ["xxl-nutrition:gainer", { family: "weight", amount: 2500 }],
    ]);
  });
});
