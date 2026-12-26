import { describe, expect, it } from "vite-plus/test";

import { borrowSizes } from "./borrow-sizes.ts";
import type { Offer } from "../model/offer-schema.ts";
import type { ShopId } from "../model/shops.ts";

const CAPSULES_60: Offer["packSize"] = { family: "count", amount: 60 };

function offer(shop: ShopId, priceCents: number, patch: Partial<Offer> = {}): Offer {
  return {
    id: `${shop}:vitality-d3-k2:${priceCents}`,
    shop,
    url: "https://example.com/product",
    title: "Applied Nutrition Vitality Vitamin D3 & Vitamin K2",
    brand: "Applied Nutrition",
    category: "vitamins",
    form: null,
    packSize: null,
    packSizeFlags: [],
    flavours: [],
    priceCents,
    compareAtCents: null,
    inStock: true,
    imageUrl: null,
    productKey: "applied-nutrition-vitality-vitamin-d3-vitamin-k2",
    ...patch,
  };
}

function sized(shop: ShopId, priceCents: number, patch: Partial<Offer> = {}): Offer {
  return offer(shop, priceCents, {
    form: "capsules",
    packSize: CAPSULES_60,
    productKey: "applied-nutrition-vitality-vitamin-d3-vitamin-k2-60-count",
    ...patch,
  });
}

function borrowed(offers: Offer[]): Offer | undefined {
  return borrowSizes(offers).find((entry) => entry.packSizeFlags.includes("borrowed"));
}

describe("borrowSizes", () => {
  it("copies the size and key of the same product at another shop", () => {
    expect(
      borrowed([sized("malta-elite-supps", 1750), offer("protein-malta", 1750)]),
    ).toMatchObject({
      shop: "protein-malta",
      packSize: CAPSULES_60,
      packSizeFlags: ["borrowed"],
      productKey: "applied-nutrition-vitality-vitamin-d3-vitamin-k2-60-count",
    });
  });

  it("accepts a close price for a shop's only unsized listing, and no more than close", () => {
    expect(borrowed([sized("malta-elite-supps", 1750), offer("j-supps", 1399)])).toBeDefined();
    expect(borrowed([sized("malta-elite-supps", 1750), offer("j-supps", 899)])).toBeUndefined();
  });

  it("wants an equal price when the shop lists the name twice without a size", () => {
    const result = borrowSizes([
      sized("malta-elite-supps", 1750),
      offer("protein-malta", 1750),
      offer("protein-malta", 1599),
    ]);
    expect(result.map((entry) => entry.packSize)).toEqual([CAPSULES_60, CAPSULES_60, null]);
  });

  it("wants an equal price next to a sized listing in the same shop", () => {
    expect(borrowed([sized("protein-malta", 1750), offer("protein-malta", 1750)])).toBeDefined();
    expect(borrowed([sized("protein-malta", 1750), offer("protein-malta", 1699)])).toBeUndefined();
  });

  it("borrows nothing when the sized listings disagree", () => {
    const tub = sized("prime-health", 1750, {
      packSize: { family: "count", amount: 120 },
      productKey: "applied-nutrition-vitality-vitamin-d3-vitamin-k2-120-count",
    });
    expect(
      borrowed([sized("malta-elite-supps", 1750), tub, offer("protein-malta", 1750)]),
    ).toBeUndefined();
  });

  it("picks the size sold at the listing's exact price when the sized listings disagree", () => {
    const tub = sized("malta-elite-supps", 2999, {
      packSize: { family: "count", amount: 120 },
      productKey: "applied-nutrition-vitality-vitamin-d3-vitamin-k2-120-count",
    });
    const listed = [sized("malta-elite-supps", 1750), tub];
    expect(borrowed([...listed, offer("protein-malta", 1750)])).toMatchObject({
      packSize: CAPSULES_60,
    });
    expect(borrowed([...listed, offer("protein-malta", 1899)])).toBeUndefined();
  });

  it("borrows nothing that does not fit the form, or from a flagged size", () => {
    const powder = offer("protein-malta", 1750, { form: "powder" });
    expect(borrowed([sized("malta-elite-supps", 1750), powder])).toBeUndefined();
    const doubtful = sized("malta-elite-supps", 1750, { packSizeFlags: ["ambiguous"] });
    expect(borrowed([doubtful, offer("protein-malta", 1750)])).toBeUndefined();
  });

  it("leaves offers that have a size as they are", () => {
    const offers = [sized("malta-elite-supps", 1750), sized("protein-malta", 1750)];
    expect(borrowSizes(offers)).toEqual(offers);
  });
});

describe("borrowSizes on bars counted without a weight", () => {
  const bar = (shop: ShopId, priceCents: number, amount: number, grams?: number): Offer =>
    offer(shop, priceCents, {
      form: "bar",
      packSize: {
        family: "bars",
        amount,
        ...(grams && { each: { value: grams, unit: "g" as const } }),
      },
      productKey: `nutrend-protein-bar-${amount === 1 ? "1-bar" : `${amount}-bars`}${grams ? `-${grams}g` : ""}`,
    });

  it("gives a single bar and a box the weight other listings state", () => {
    const [, single, box] = borrowSizes([
      bar("protein-malta", 185, 1, 55),
      bar("malta-elite-supps", 185, 1),
      bar("malta-elite-supps", 4440, 24),
    ]);
    expect(single).toMatchObject({
      packSize: { family: "bars", amount: 1, each: { value: 55, unit: "g" } },
      packSizeFlags: ["borrowed"],
      productKey: "nutrend-protein-bar-1-bar-55g",
    });
    expect(box.productKey).toBe("nutrend-protein-bar-24-bars-55g");
  });

  it("borrows no weight when the listings state two, or none sells a bar near this price", () => {
    const twoWeights = [
      bar("protein-malta", 185, 1, 55),
      bar("protein-malta", 185, 1, 65),
      bar("malta-elite-supps", 185, 1),
    ];
    expect(borrowSizes(twoWeights)).toEqual(twoWeights);
    const farInPrice = [bar("protein-malta", 285, 1, 85), bar("malta-elite-supps", 175, 1)];
    expect(borrowSizes(farInPrice)).toEqual(farInPrice);
  });
});

describe("borrowSizes on a snack one shop weighs and another counts", () => {
  const counted = (grams: number): Offer =>
    offer("malta-elite-supps", 315, {
      form: "bar",
      packSize: { family: "bars", amount: 1, each: { value: grams, unit: "g" } },
      productKey: `beketo-low-carb-croissant-1-bar-${grams}g`,
    });
  const weighed = (priceCents: number): Offer =>
    offer("protein-malta", priceCents, {
      form: "other",
      packSize: { family: "weight", amount: 55 },
      productKey: "beketo-low-carb-croissant-55g",
    });

  it("counts the weighed listing as one item of that weight, at any price", () => {
    const [, joined] = borrowSizes([counted(55), weighed(197)]);
    expect(joined).toMatchObject({
      packSize: { family: "bars", amount: 1, each: { value: 55, unit: "g" } },
      packSizeFlags: ["borrowed"],
      productKey: "beketo-low-carb-croissant-1-bar-55g",
    });
  });

  it("leaves the weight alone when no single item weighs the same", () => {
    const offers = [counted(50), weighed(315)];
    expect(borrowSizes(offers)).toEqual(offers);
  });
});

describe("borrowSizes on a bar one shop weighs and another only counts", () => {
  const weighed = (priceCents: number, patch: Partial<Offer> = {}): Offer =>
    offer("protein-malta", priceCents, {
      id: `protein-malta:cookie:${priceCents}`,
      form: "other",
      packSize: { family: "weight", amount: 60 },
      productKey: "qnt-protein-cookie-60g",
      ...patch,
    });
  const counted = (priceCents: number, amount: number): Offer =>
    offer("malta-elite-supps", priceCents, {
      id: `malta-elite-supps:cookie:${amount}`,
      form: "bar",
      packSize: { family: "bars", amount },
      productKey: `qnt-protein-cookie-${amount === 1 ? "1-bar" : `${amount}-bars`}`,
    });
  const ONE_BAR_OF_60G = { family: "bars", amount: 1, each: { value: 60, unit: "g" } };

  it("reads both as one bar of that weight when the prices are close", () => {
    const [bar, single, box] = borrowSizes([weighed(265), counted(265, 1), counted(3180, 12)]);
    expect(bar).toMatchObject({
      packSize: ONE_BAR_OF_60G,
      packSizeFlags: ["borrowed"],
      productKey: "qnt-protein-cookie-1-bar-60g",
    });
    expect(single).toMatchObject({
      packSize: ONE_BAR_OF_60G,
      productKey: "qnt-protein-cookie-1-bar-60g",
    });
    expect(box.productKey).toBe("qnt-protein-cookie-12-bars-60g");
  });

  it("lends the weight to a listing of the bar that states no size", () => {
    const unsized = weighed(265, {
      id: "protein-malta:cookie:unsized",
      packSize: null,
      productKey: "qnt-protein-cookie",
    });
    const [, , joined] = borrowSizes([weighed(265), counted(265, 1), unsized]);
    expect(joined).toMatchObject({
      packSize: ONE_BAR_OF_60G,
      productKey: "qnt-protein-cookie-1-bar-60g",
    });
  });

  it("leaves both alone when the weighed listing costs far more than one bar", () => {
    const offers = [weighed(1899), counted(265, 1)];
    expect(borrowSizes(offers)).toEqual(offers);
  });
});

describe("borrowSizes on a shot one shop measures and another counts", () => {
  const counted: Offer = offer("malta-elite-supps", 265, {
    form: "drink",
    packSize: { family: "drinks", amount: 1, each: { value: 60, unit: "ml" } },
    productKey: "applied-nutrition-abe-shot-1-drink-60ml",
  });
  const measured = (millilitres: number): Offer =>
    offer("protein-malta", 265, {
      form: "liquid",
      packSize: { family: "volume", amount: millilitres },
      productKey: `applied-nutrition-abe-shot-${millilitres}ml`,
    });

  it("counts the volume as one drink of that size", () => {
    const [, shot] = borrowSizes([counted, measured(60)]);
    expect(shot).toMatchObject({
      packSize: counted.packSize,
      packSizeFlags: ["borrowed"],
      productKey: counted.productKey,
    });
  });

  it("leaves the volume alone when no single drink holds the same", () => {
    const offers = [counted, measured(480)];
    expect(borrowSizes(offers)).toEqual(offers);
  });
});
