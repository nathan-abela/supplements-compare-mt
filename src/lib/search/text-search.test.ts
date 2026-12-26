import { describe, expect, it } from "vite-plus/test";

import type { Product } from "../catalogue/catalogue.ts";
import { isTypo, mainCategory, searchProducts, titleWordsOf } from "./text-search.ts";

function product(key: string, patch: Partial<Product> = {}): Product {
  return {
    key,
    brand: "Applied Nutrition",
    name: key,
    category: "vitamins",
    form: null,
    packSize: null,
    flavours: [],
    imageUrl: null,
    shops: [],
    offerCount: 1,
    ...patch,
  };
}

const WHEY = product("Critical Whey", {
  category: "protein",
  form: "powder",
  packSize: { family: "weight", amount: 2000 },
  flavours: ["Vanilla Ice Cream", "Cookies & Cream"],
});
const ISO = product("ISO 100", {
  brand: "Dymatize",
  category: "protein",
  packSize: { family: "weight", amount: 2264 },
  titleWords: "hydrolysed isolate",
});
const ABE = product("ABE Preworkout", { category: "pre-workout" });
const PRODUCTS = [
  WHEY,
  ISO,
  ABE,
  product("Vitamin C"),
  product("Vitamin D3 & K-2", { form: "softgels", packSize: { family: "count", amount: 120 } }),
  product("Neurobalance Vitamin Complex"),
  product("Womens Multivitamin"),
  product("Lion's Mane"),
  product("Ashwagandha"),
  product("Gold Standard", { brand: "Optimum Nutrition" }),
  product("Protein Shake RTD"),
];
const find = (text: string): string[] =>
  searchProducts(PRODUCTS, text).products.map(({ name }) => name);

describe("searchProducts", () => {
  it.each([
    ["critical whey 2 kg", "Critical Whey"],
    ["critical whey 2000g", "Critical Whey"],
    ["critical whey cookies and cream", "Critical Whey"],
    ["CRITICAL-WHEY vanilla", "Critical Whey"],
    ["iso100", "ISO 100"],
    ["iso-100 5lb", "ISO 100"],
    ["isolate", "ISO 100"],
    ["abe pre-workout", "ABE Preworkout"],
    ["lions mane", "Lion's Mane"],
    ["d3+k2", "Vitamin D3 & K-2"],
    ["vitamin d 120 capsules", "Vitamin D3 & K-2"],
    ["on gold standard", "Gold Standard"],
    ["multivitamins", "Womens Multivitamin"],
  ])("finds %s", (text, name) => {
    expect(find(text)).toEqual([name]);
  });

  it("takes one or two letters as a word of their own", () => {
    expect(find("vitamin c")).toEqual(["Vitamin C"]);
    expect(find("vitamin d")).toEqual(["Vitamin D3 & K-2"]);
  });

  it("does not find a word that only ends or crosses other words", () => {
    expect(find("mens")).toEqual([]);
    expect(searchProducts(PRODUCTS, "shaker").isExact).toBe(false);
  });

  it("wants the pack size and one flavour, not parts of two", () => {
    expect(searchProducts(PRODUCTS, "critical whey 1kg").isExact).toBe(false);
    expect(searchProducts(PRODUCTS, "critical whey vanilla cookies").isExact).toBe(false);
  });

  it("knows what a name leaves out", () => {
    expect(find("whey protein powder")).toEqual(["Critical Whey"]);
  });

  it("does not lose the results while the last word is being typed", () => {
    expect(find("critical wh")).toEqual(["Critical Whey"]);
    expect(find("lions x7")).toEqual(["Lion's Mane"]);
  });

  it("falls back to the closest products and says so", () => {
    expect(searchProducts(PRODUCTS, "ashwaganda")).toMatchObject({
      products: [{ name: "Ashwagandha" }],
      isExact: false,
    });
    expect(searchProducts(PRODUCTS, "critical whey banana")).toMatchObject({
      products: [{ name: "Critical Whey" }],
      isExact: false,
    });
    expect(find("rowing machine")).toEqual([]);
  });
});

describe("isTypo", () => {
  it("allows one letter added, missing, changed or swapped", () => {
    expect(isTypo("dymatise", "dymatize")).toBe(true);
    expect(isTypo("ashwaganda", "ashwagandha")).toBe(true);
    expect(isTypo("cretaine", "creatine")).toBe(true);
    expect(isTypo("creatine", "carnitine")).toBe(false);
  });
});

describe("mainCategory", () => {
  it("is the category most products are in", () => {
    expect(mainCategory([WHEY, ISO, WHEY, ABE])).toBe("protein");
    expect(mainCategory([WHEY, ABE])).toBeNull();
    expect(mainCategory([])).toBeNull();
  });
});

describe("titleWordsOf", () => {
  it("keeps the words of the titles that are shown nowhere", () => {
    expect(
      titleWordsOf(["AN ISO-XP Whey Protein Isolate 1.8kg", "Iso XP Isolate"], ["AN", "ISO XP"]),
    ).toBe("whey protein isolate");
  });
});
