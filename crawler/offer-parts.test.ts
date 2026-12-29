import { describe, expect, it } from "vite-plus/test";

import { assemble, flagsOf, readPackSize } from "./offer-parts.ts";
import type { Sellable } from "./offer-parts.ts";
import type { CategoryId } from "../src/lib/model/categories.ts";
import { SHOPS } from "../src/lib/model/shops.ts";
import type { OfferClassification } from "./offer-parts.ts";

function rule(patch: Partial<OfferClassification> = {}): OfferClassification {
  return { kind: "offer", category: "vitamins", form: null, containers: null, ...patch };
}

describe("readPackSize on a product sold singly or by the box", () => {
  it("reads a title with a volume as a drink when the shop names no form", () => {
    const title = "Nano Supps Collagen Vibe – 330ml";
    expect(readPackSize("Individual", title, rule())?.size).toEqual({
      family: "drinks",
      amount: 1,
      each: { value: 330, unit: "ml" },
    });
    expect(readPackSize("Box of 12", title, rule())?.size).toEqual({
      family: "drinks",
      amount: 12,
      each: { value: 330, unit: "ml" },
    });
  });

  it("counts one item when the title only names what it is", () => {
    expect(readPackSize("Individual", "Nutrend N1 Pre-workout Shot", rule())?.size).toEqual({
      family: "drinks",
      amount: 1,
    });
    expect(readPackSize("Individual", "Nutrend Voltage Energy Bars", rule())?.size).toEqual({
      family: "bars",
      amount: 1,
    });
  });

  it("reads a gel as a liquid, not as a drink, and an accessory as nothing", () => {
    const gel = readPackSize("Individual", "Endurance Elite Energy Gel Orange 60ml", rule());
    expect(gel?.size).toEqual({ family: "volume", amount: 60 });
    const shaker = rule({ category: "accessories" });
    expect(readPackSize("Individual", "Leap Nutrition Shaker Blue 500mL", shaker)).toBeNull();
  });
});

describe("readPackSize on a liquid", () => {
  it("sizes a bottle by its volume when nothing else is stated", () => {
    expect(readPackSize("", "7Nutrition MCT OIL 400 ML", rule())?.size).toEqual({
      family: "volume",
      amount: 400,
    });
  });

  it("leaves a shaker unsized, since its volume is what it holds", () => {
    const shaker = rule({ category: "accessories", form: "other" });
    expect(readPackSize("", "Applied Nutrition ABE Shaker Black 700ml", shaker)).toBeNull();
  });

  it("still counts a can as a drink", () => {
    const can = rule({ category: "drinks", form: "drink" });
    expect(readPackSize("", "ABE Energy Drink 330ml", can)?.size.family).toBe("drinks");
  });
});

describe("readPackSize", () => {
  it("keeps the size of one item on a box counted from its label", () => {
    const bar = rule({ category: "bars-snacks", form: "bar" });
    expect(readPackSize("Box of 28", "Nutrend Delicious Bar – 50g", bar)?.size).toEqual({
      family: "bars",
      amount: 28,
      each: { value: 50, unit: "g" },
    });
    expect(readPackSize("Box of 12", "Grenade Protein Bar", bar)?.size).toEqual({
      family: "bars",
      amount: 12,
    });
  });

  it("ignores the free gift a title names", () => {
    const whey = rule({ category: "protein", form: "powder" });
    const title =
      "Applied Nutrition Critical Whey – 2KG – Funky Flavours + FREE Critical Whey 132g";
    expect(readPackSize("", title, whey)).toEqual({
      size: { family: "weight", amount: 2000 },
      flags: [],
      detectedForm: undefined,
    });
  });
});

describe("assemble", () => {
  const [shop] = SHOPS;
  const sellable: Sellable = {
    label: "",
    flavour: "",
    priceCents: 6135,
    compareAtCents: null,
    inStock: true,
    imageUrl: null,
  };
  const product = (title: string, category: CategoryId | null = null) => ({
    listing: {
      key: title.toLowerCase().replaceAll(" ", "-"),
      url: "https://example.com",
      title,
      brand: null,
      imageUrl: null,
    },
    rule: rule({ category }),
    sellables: [sellable],
  });

  it("takes the category from the title when the shop files a product under none", () => {
    const { snapshot, skipped } = assemble(shop, "2026-12-24", [
      product("Applied Nutrition Iso XP Vanilla 850g"),
      product("Mother Earth Manuka Honey UMF10+ 250g"),
      product("Trained by JP In-Sure"),
      product("Honey Vitamin Blend 60 caps", "vitamins"),
    ]);
    expect(skipped).toBe(1);
    expect(snapshot.offers.map((offer) => [offer.category, offer.form])).toEqual([
      ["protein", "powder"],
      ["vitamins", "capsules"],
      [null, null],
    ]);
  });

  it("moves gainers, recovery drinks and ready drinks out of the proteins", () => {
    const { snapshot } = assemble(shop, "2026-12-24", [
      product("AN Critical Mass Original Banana 6Kg", "protein"),
      product("JUMBO HARDCORE! 3.06kg", "protein"),
      product("Advanced Post Workout - 1050 gram", "protein"),
      product("Muscle Grow Post-Workout - 1000 gram", "protein"),
      product("Powerbar RECOVERY ACTIVE 1210g", "protein"),
      product("Alpro Drink Protein Chocolate 1L", "protein"),
      product("AN Critical Whey Banana 2Kg", "protein"),
      product("Super Mass Gainer Protein Bar", "bars-snacks"),
    ]);
    const categories = Object.fromEntries(
      snapshot.offers.map((offer) => [offer.title, offer.category]),
    );
    expect(categories).toEqual({
      "AN Critical Mass Original Banana 6Kg": "mass-gainers",
      "JUMBO HARDCORE! 3.06kg": "mass-gainers",
      "Advanced Post Workout - 1050 gram": "mass-gainers",
      "Muscle Grow Post-Workout - 1000 gram": "mass-gainers",
      "Powerbar RECOVERY ACTIVE 1210g": "endurance",
      "Alpro Drink Protein Chocolate 1L": "drinks",
      "AN Critical Whey Banana 2Kg": "protein",
      "Super Mass Gainer Protein Bar": "bars-snacks",
    });
  });

  it("takes the form from the title when the shop gives the category alone", () => {
    const { snapshot } = assemble(shop, "2026-12-24", [
      product("Marine Collagen Gel Citrus", "vitamins"),
      product("Creatine Gummies", "vitamins"),
    ]);
    expect(snapshot.offers.map((offer) => offer.form)).toEqual([null, "liquid"]);
  });
});

describe("assemble on a title that overrules the shop", () => {
  const [shop] = SHOPS;
  const categoriesOf = (
    ...products: [title: string, category: OfferClassification["category"]][]
  ): unknown[] =>
    assemble(
      shop,
      "2026-12-24",
      products.map(([title, category], index) => ({
        listing: {
          key: `${index}`,
          url: "https://example.com",
          title,
          brand: null,
          imageUrl: null,
        },
        rule: rule({ category, form: category === "bars-snacks" ? "other" : null }),
        sellables: [
          {
            label: "",
            flavour: "",
            priceCents: 500,
            compareAtCents: null,
            inStock: true,
            imageUrl: null,
          },
        ],
      })),
    ).snapshot.offers.map((offer) => [offer.title, offer.category]);

  it("skips jam, and keeps food and powder that taste of it", () => {
    expect(
      categoriesOf(
        ["BeKeto Keto Jam Cherry 200g", "bars-snacks"],
        ["Rabeko Light Jams – 230g – Apricot", null],
        ["Peanut Butter & Jam Protein Flapjack", "bars-snacks"],
        ["Creatine Strawberry Jam 300g", "creatine"],
      ),
    ).toEqual([
      ["Peanut Butter & Jam Protein Flapjack", "bars-snacks"],
      ["Creatine Strawberry Jam 300g", "creatine"],
    ]);
  });

  it("files advent calendars under nothing and cream of rice under snacks", () => {
    expect(
      categoriesOf(
        ["Advent Calendar with Nut Butter Cups", "bars-snacks"],
        ["TBJP - Cream of Rice 2Kg", "vitamins"],
      ),
    ).toEqual([
      ["Advent Calendar with Nut Butter Cups", null],
      ["TBJP - Cream of Rice 2Kg", "bars-snacks"],
    ]);
  });

  it("writes a title without look-alike letters", () => {
    expect(categoriesOf(["VPLAB L-\u0421arnitine 500ml", "vitamins"])).toEqual([
      ["VPLAB L-Carnitine 500ml", "vitamins"],
    ]);
  });
});

describe("flagsOf on a multiplied size", () => {
  const regener = readPackSize("", "Nutrend Regener Fresh Apple 450 g ( box of 6)", rule());
  const tablets = readPackSize("", "AN Collagen Effervescent Tablets 20tab X 6", rule());

  it("doubts a case named in the title at the price of one item", () => {
    expect(flagsOf(regener, 1769)).toContain("suspect-multipack");
    expect(flagsOf(tablets, 899)).toContain("suspect-multipack");
  });

  it("trusts it at a price a whole box could cost", () => {
    expect(flagsOf(regener, 9900)).toEqual(["multiplier"]);
    expect(flagsOf(tablets, 4500)).toEqual(["multiplier"]);
  });
});
