import { describe, expect, it } from "vite-plus/test";

import { buildCatalogue, buildFlavourPictures, displayName, spellingsOf } from "./catalogue.ts";
import type { Offer, ShopSnapshot } from "../model/offer-schema.ts";
import type { ShopId } from "../model/shops.ts";
import { otherFlavours } from "../products/flavour-prices.ts";

function offer(shop: ShopId, priceCents: number, patch: Partial<Offer> = {}): Offer {
  return {
    id: `${shop}:critical-whey:${priceCents}`,
    shop,
    url: `https://example.com/${shop}`,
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
    ...patch,
  };
}

function snapshot(shop: ShopId, checkedAt: string, offers: Offer[]): ShopSnapshot {
  return { shop, checkedAt, offers, bundles: [] };
}

describe("a shop's flavours at another price", () => {
  const shopsOf = (offers: Offer[]): ReturnType<typeof buildCatalogue>["products"][0]["shops"] =>
    buildCatalogue([snapshot("protein-malta", "2026-12-24", offers)]).products[0].shops;

  it("lists the flavours a shop sells dearer on listings of their own", () => {
    const [shop] = shopsOf([
      offer("protein-malta", 2625),
      offer("protein-malta", 3550, {
        url: "https://example.com/cherry",
        flavours: [{ name: "Cherry Apple", inStock: true }],
      }),
      offer("protein-malta", 3551, {
        url: "https://example.com/raz",
        flavours: [{ name: "Icy Blue Raz", inStock: false }],
      }),
    ]);
    expect(shop).toMatchObject({ priceCents: 2625, offerCount: 3 });
    expect(otherFlavours(shop)).toEqual([
      { name: "Cherry Apple", priceCents: 3550, inStock: true, url: "https://example.com/cherry" },
      { name: "Icy Blue Raz", priceCents: 3551, inStock: false, url: "https://example.com/raz" },
    ]);
  });

  it("reads a flavour's own price from a listing that sells several", () => {
    const [shop] = shopsOf([
      offer("protein-malta", 7990, {
        flavours: [
          { name: "Vanilla", inStock: true },
          { name: "Strawberry", inStock: true, priceCents: 8200 },
          { name: "Cola", inStock: false, priceCents: 6990 },
        ],
      }),
    ]);
    expect(otherFlavours(shop).map(({ name, priceCents }) => [name, priceCents])).toEqual([
      ["Strawberry Milkshake", 8200],
      ["Cola", 6990],
    ]);
  });

  it("takes a flavour listed twice at its cheapest buyable price", () => {
    const [shop] = shopsOf([
      offer("protein-malta", 5400, { flavours: [{ name: "Orange Squash", inStock: true }] }),
      offer("protein-malta", 4900, {
        inStock: false,
        flavours: [{ name: "Orange Squash", inStock: false }],
      }),
      offer("protein-malta", 5401, { flavours: [{ name: "Orange squash", inStock: true }] }),
    ]);
    expect(shop.priceCents).toBe(5400);
    expect(otherFlavours(shop)).toEqual([]);
  });

  it("says nothing when every flavour costs the same", () => {
    const [shop] = shopsOf([
      offer("protein-malta", 5400, {
        flavours: [
          { name: "Vanilla", inStock: true },
          { name: "Chocolate", inStock: false },
        ],
      }),
    ]);
    expect(otherFlavours(shop)).toEqual([]);
  });
});

describe("displayName", () => {
  it("spells each word the way most shops do", () => {
    const titles = [
      "AN ABE Pre-Workout 375g",
      "Applied Nutrition ABE Pre Workout",
      "abe PRE workout",
    ];
    expect(displayName("abe-pre-workout", titles)).toBe("ABE Pre Workout");
  });

  it("gives a capital to a word no shop writes, and ignores titles in capitals", () => {
    expect(displayName("creatine-monohydrate", ["LEAP CREATINE MONOHYDRATE 1KG"])).toBe(
      "Creatine Monohydrate",
    );
  });

  it("gives a capital to a word every shop writes without one, except small words", () => {
    expect(displayName("creatine-monohydrate", ["ASL Creatine monohydrate 250g"])).toBe(
      "Creatine Monohydrate",
    );
    expect(displayName("cream-of-rice", ["cream of rice 2kg"])).toBe("Cream of Rice");
  });

  it("prefers a spelling in mixed case when two are as common", () => {
    const titles = ["100% WHEY PROTEIN (1kg)", "100% Whey protein 4Kg"];
    expect(displayName("whey-protein", titles)).toBe("Whey Protein");
  });

  it("keeps the mark the titles write inside a figure", () => {
    expect(displayName("bcaa-2-1-1", ["Vplab BCAA 2:1:1 300g"])).toBe("BCAA 2:1:1");
    expect(displayName("1-2l-tumbler", ["AN 1.2L Tumbler"])).toBe("1.2L Tumbler");
    expect(displayName("5-htp", ["NOW 5-HTP 50mg", "5 HTP 50mg", "Now Foods 5-HTP"])).toBe("5-HTP");
    expect(displayName("omega3-6-9", ["Vplab Omega 3-6-9"])).toBe("Omega3-6-9");
  });

  it("joins no words that are not a figure", () => {
    expect(displayName("pre-workout-2", ["ABE Pre-Workout 2"])).toBe("Pre Workout 2");
    expect(displayName("vitamin-d3-k2", ["Vitamin D3, K2", "Vitamin D3 K2"])).toBe("Vitamin D3 K2");
  });

  it("keeps the dots of an abbreviation", () => {
    expect(displayName("n-o-ko-pump", ["Polleo N.O.KO PUMP Pre-Workout, 500 g"])).toBe(
      "N.O.KO PUMP",
    );
    expect(displayName("vitamin-e-400-i-u", ["Amix Vitamin E 400 I.U."])).toBe(
      "Vitamin E 400 I.U.",
    );
  });

  it("keeps the sign most titles write between two words, and a word's accents", () => {
    expect(
      displayName("cheese-crisps-rosemary-garlic", ["Mates Cheese Crisps – Rosemary & Garlic"]),
    ).toBe("Cheese Crisps Rosemary & Garlic");
    expect(displayName("magnesium-b6", ["Magnesium + B6", "MAGNESIUM + B6", "Magnesium B6"])).toBe(
      "Magnesium + B6",
    );
    expect(displayName("spicy-jalapeno", ["Mates Cheese Crisps – Spicy Jalapeño"])).toBe(
      "Spicy Jalapeño",
    );
    expect(
      displayName("whey-protein", ["Whey & Protein", "Whey Protein", "Whey Protein 1kg"]),
    ).toBe("Whey Protein");
  });

  it("keeps the sign the titles write after a number", () => {
    expect(displayName("100-whey", ["Scitec 100% Whey Protein", "100% WHEY"])).toBe("100% Whey");
    expect(displayName("40-trt-supplement", ["AN 40+ TRT Supplement"])).toBe("40+ TRT Supplement");
    expect(displayName("bcaa-6400", ["Scitec BCAA 6400"])).toBe("BCAA 6400");
  });

  it("writes an abbreviation in capitals when every title of the product is in capitals", () => {
    const elsewhere = spellingsOf([
      "Olimp BCAA Xplode",
      "PhD BCAA",
      "Whey Protein",
      "WHEY isolate",
    ]);
    expect(displayName("bcaa-whey-xpress", ["BCAA WHEY XPRESS"], elsewhere)).toBe(
      "BCAA Whey Xpress",
    );
  });

  it("keeps a short word in capitals and tames a long one", () => {
    expect(displayName("bcaa-magnesium", ["7Nutrition BCAA MAGNESIUM 120 caps"])).toBe(
      "BCAA Magnesium",
    );
  });
});

describe("buildCatalogue on flavours", () => {
  it("lists a flavour once however the shops spell it", () => {
    const named = (shop: ShopId, ...names: string[]): Offer =>
      offer(shop, 6325, { flavours: names.map((name) => ({ name, inStock: true })) });
    const { products } = buildCatalogue([
      snapshot("protein-malta", "2026-12-23", [
        named("protein-malta", "Cookies Cream", "Banana Milkshake", "Lemon-Lime"),
        named("protein-malta", "Cookies Cream", "Banana Milk Shake"),
      ]),
      snapshot("prime-health", "2026-12-23", [
        named("prime-health", "Cookies & Cream", "Banana Milkshake", "Lemon Lime"),
      ]),
    ]);
    expect(products[0].flavours).toEqual(["Banana Milkshake", "Cookies & Cream", "Lemon Lime"]);
  });

  it('reads "\'N" between two words as "and"', () => {
    const named = (...names: string[]): Offer =>
      offer("protein-malta", 6325, { flavours: names.map((name) => ({ name, inStock: true })) });
    const { products } = buildCatalogue([
      snapshot("protein-malta", "2026-12-23", [named("Cookies 'N Cream"), named("Cookies Cream")]),
    ]);
    expect(products[0].flavours).toEqual(["Cookies 'N Cream"]);
  });

  const CDN = "https://cdn.shopify.com/s/files/1";
  const flavoured = (name: string, imageUrl: string | null, priceCents = 6325): Offer =>
    offer("protein-malta", priceCents, { flavours: [{ name, inStock: true }], imageUrl });
  const picturesOf = (...offers: Offer[]): Record<string, string> | undefined =>
    buildFlavourPictures([snapshot("protein-malta", "2026-12-23", offers)])[
      "applied-nutrition-critical-whey-2kg"
    ];

  it("gives each flavour the picture of the listing that sells it alone", () => {
    const pictures = picturesOf(
      flavoured("Chocolate", `${CDN}/chocolate.jpg`),
      flavoured("Vanilla", `${CDN}/vanilla.jpg`, 6400),
      flavoured("Banana", null, 6500),
    );
    expect(pictures).toEqual({
      "Chocolate Milkshake": `${CDN}/chocolate.jpg`,
      "Vanilla Ice Cream": `${CDN}/vanilla.jpg`,
    });
  });

  it("takes a poster shop's picture only when no other shop has one", () => {
    const hazelnut = (shop: Offer["shop"], imageUrl: string): Offer =>
      offer(shop, 6325, { flavours: [{ name: "Choco Hazelnut", inStock: true }], imageUrl });
    const snapshots = [
      snapshot("j-supps", "2026-12-23", [hazelnut("j-supps", `${CDN}/poster.jpg`)]),
      snapshot("prime-health", "2026-12-23", [hazelnut("prime-health", `${CDN}/tub.jpg`)]),
    ];
    expect(buildCatalogue(snapshots).products[0].imageUrl).toBe(`${CDN}/tub.jpg`);
    expect(buildCatalogue(snapshots.slice(0, 1)).products[0].imageUrl).toBe(`${CDN}/poster.jpg`);
  });

  it("leaves flavour pictures out when they are all the same picture", () => {
    const pictures = picturesOf(
      flavoured("Chocolate", `${CDN}/tub.jpg`),
      flavoured("Vanilla", `${CDN}/tub.jpg`, 6400),
    );
    expect(pictures).toBeUndefined();
  });

  it("reads a picture per flavour from a listing that sells several", () => {
    const pictures = picturesOf(
      offer("protein-malta", 6325, {
        flavours: [
          { name: "Chocolate", inStock: true, imageUrl: `${CDN}/chocolate.jpg` },
          { name: "Vanilla", inStock: true, imageUrl: `${CDN}/vanilla.jpg` },
          { name: "Banana", inStock: true },
        ],
        imageUrl: `${CDN}/chocolate.jpg`,
      }),
    );
    expect(pictures).toEqual({
      "Chocolate Milkshake": `${CDN}/chocolate.jpg`,
      "Vanilla Ice Cream": `${CDN}/vanilla.jpg`,
    });
  });

  it("takes a listing that names no flavour for the unflavoured one, when there is one", () => {
    const plain = offer("titan-fuel", 2400, { imageUrl: `${CDN}/plain.jpg` });
    const vanilla = flavoured("Vanilla", `${CDN}/vanilla.jpg`);
    const unflavoured = flavoured("Unflavoured", null);
    expect(picturesOf(plain, vanilla, unflavoured)).toEqual({
      Unflavoured: `${CDN}/plain.jpg`,
      "Vanilla Ice Cream": `${CDN}/vanilla.jpg`,
    });
    const shopOf = (...offers: Offer[]): object | undefined =>
      buildCatalogue([snapshot("titan-fuel", "2026-12-23", offers)]).products[0].shops.find(
        (shop) => shop.shop === "titan-fuel",
      );
    expect(shopOf(plain, vanilla, unflavoured)).toMatchObject({
      flavours: [{ name: "Unflavoured", priceCents: 2400 }],
    });
    expect(shopOf(plain, vanilla)).not.toHaveProperty("flavours");
  });

  it("prefers an image network's picture to one on a shop's own server", () => {
    const own = "https://maltaelitesupps.com/wp-content/uploads";
    const pictures = picturesOf(
      flavoured("Chocolate", `${own}/chocolate-300x300.webp`),
      flavoured("Chocolate", `${CDN}/chocolate.jpg`, 6400),
      flavoured("Vanilla", `${own}/vanilla-300x300.webp`, 6500),
    );
    expect(pictures).toEqual({
      "Chocolate Milkshake": `${CDN}/chocolate.jpg`,
      "Vanilla Ice Cream": `${own}/vanilla-300x300.webp`,
    });
  });
});

describe("buildCatalogue", () => {
  const { products, checkedAt, productKeys } = buildCatalogue([
    snapshot("protein-malta", "2026-12-23", [
      offer("protein-malta", 6325, {
        title: "Applied Nutrition Critical Whey Vanilla 2kg",
        flavours: [{ name: "Vanilla", inStock: true }],
        imageUrl: "https://cdn.shopify.com/s/files/1/whey.jpg?v=1",
      }),
      offer("protein-malta", 5900, {
        title: "Applied Nutrition Critical Whey Chocolate 2kg",
        flavours: [{ name: "Chocolate", inStock: false }],
        inStock: false,
      }),
    ]),
    snapshot("prime-health", "2026-11-02", [offer("prime-health", 5600, { compareAtCents: 6325 })]),
    snapshot("malta-elite-supps", "2026-12-20", [
      offer("malta-elite-supps", 6325, {
        imageUrl: "https://maltaelitesupps.com/uploads/whey-300x300.webp",
      }),
      offer("malta-elite-supps", 265, {
        id: "malta-elite-supps:abe-shot",
        title: "ABE Shot x12",
        imageUrl: "https://maltaelitesupps.com/uploads/shot-300x300.webp",
        packSizeFlags: ["suspect-multipack"],
        productKey: "applied-nutrition-abe-shot-12-drinks",
      }),
    ]),
  ]);
  const whey = products.find((entry) => entry.key === "applied-nutrition-critical-whey-2kg");

  it("folds flavours and shops into one product with a clean name", () => {
    expect(products).toHaveLength(2);
    expect(whey).toMatchObject({
      brand: "Applied Nutrition",
      name: "Critical Whey",
      flavours: ["Chocolate Milkshake", "Vanilla Ice Cream"],
      offerCount: 4,
    });
  });

  it("lists one price per shop, the cheapest with stock first", () => {
    expect(whey?.shops.map(({ shop, priceCents }) => [shop, priceCents])).toEqual([
      ["prime-health", 5600],
      ["protein-malta", 6325],
      ["malta-elite-supps", 6325],
    ]);
    expect(whey?.shops[0].compareAtCents).toBe(6325);
  });

  it("drops the old price of a shop that shows one on everything", () => {
    const { products } = buildCatalogue([
      snapshot("malta-nutrition", "2026-12-24", [
        offer("malta-nutrition", 4999, { compareAtCents: 6999 }),
      ]),
      snapshot("prime-health", "2026-12-24", [
        offer("prime-health", 5499, { compareAtCents: 5999 }),
      ]),
    ]);
    expect(products[0].shops.map((price) => price.compareAtCents)).toEqual([null, 5999]);
  });

  it("takes a picture from an image network before one a shop serves itself", () => {
    expect(whey?.imageUrl).toBe("https://cdn.shopify.com/s/files/1/whey.jpg?v=1");
    expect(products.find((entry) => entry.key === "malta-elite-supps:abe-shot")?.imageUrl).toBe(
      "https://maltaelitesupps.com/uploads/shot-300x300.webp",
    );
  });

  it("keeps a listing with a doubtful size on its own, without the size", () => {
    expect(products.find((entry) => entry.key === "malta-elite-supps:abe-shot")).toMatchObject({
      name: "ABE Shot x12",
      packSize: null,
    });
  });

  it("reports the latest crawl", () => {
    expect(checkedAt).toBe("2026-12-23");
  });

  it("records the product each listing was folded into", () => {
    expect(productKeys["prime-health:critical-whey:5600"]).toBe(
      "applied-nutrition-critical-whey-2kg",
    );
    expect(productKeys["malta-elite-supps:abe-shot"]).toBe("malta-elite-supps:abe-shot");
  });

  it("records every listing's page, with one product per pack size it sells", () => {
    const at = (handle: string, priceCents: number, patch: Partial<Offer> = {}): Offer =>
      offer("boost", priceCents, { url: `https://boost.com.mt/products/${handle}`, ...patch });
    const { productKeysByListing } = buildCatalogue([
      snapshot("boost", "2026-12-23", [
        at("whey-vanilla", 6000),
        at("whey-cola", 6500),
        at("whey-cola", 6600),
        at("whey-cola", 2500, {
          packSize: { family: "weight", amount: 500 },
          productKey: "applied-nutrition-critical-whey-500g",
        }),
      ]),
    ]);
    expect(productKeysByListing).toEqual({
      "boost.com.mt/products/whey-vanilla": ["applied-nutrition-critical-whey-2kg"],
      "boost.com.mt/products/whey-cola": [
        "applied-nutrition-critical-whey-2kg",
        "applied-nutrition-critical-whey-500g",
      ],
    });
  });
});
