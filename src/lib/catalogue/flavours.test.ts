import { describe, expect, it } from "vite-plus/test";

import { flavourKey, flavourName } from "./flavours.ts";

const DIET_WHEY = "applied-nutrition-diet-whey-1kg";
const CRITICAL_MASS = "applied-nutrition-critical-mass-original-6kg";

function isSame(one: string, other: string, productKey = CRITICAL_MASS): boolean {
  return flavourKey(one, productKey) === flavourKey(other, productKey);
}

describe("flavourKey", () => {
  it.each([
    ["White Choco Bueno", "White Chocolate Bueno"],
    ["Cookies & Cream", "Cookies \u2018n Creme"],
    ["Pick n Mix", "Pick'N'Mix"],
    ["Cola Millions", "Millions Cola"],
    ["Vanilla IceCream", "Vanilla Ice-Cream"],
    ["Banana Milk Shake", "Banana Milkshake"],
    ["Bubble Gum", "Bubblegum"],
    ["Chocolate Hazulnut", "Chocolate Hazelnut"],
    ["Sour Gummy Bears", "Sour Gummy Bear"],
    ["White (New)", "White"],
  ])("reads %s and %s as one flavour", (one, other) => {
    expect(isSame(one, other)).toBe(true);
  });

  it.each([
    ["Chocolate", "White Chocolate"],
    ["Chocolate", "Chocolate Dessert"],
    ["Orange", "Orange (Caffeine Free)"],
    ["Slush Puppie", "Slush Puppie Twisted Citrus"],
  ])("keeps %s and %s apart", (one, other) => {
    expect(isSame(one, other)).toBe(false);
  });

  it("goes by the pack where it names a flavour in more words than the shop", () => {
    expect(isSame("Chocolate", "Choco Dessert", DIET_WHEY)).toBe(true);
    expect(isSame("Chocolate", "Vanilla", DIET_WHEY)).toBe(false);
  });

  it("reads the Bubble Gum and Slush Puppie of ABE as their tubs do", () => {
    const abe = "applied-nutrition-abe-preworkout-375g";
    expect(isSame("Bubble Gum", "Bubblegum Crush", abe)).toBe(true);
    expect(isSame("Slush Puppie", "Slush Puppie Red & Blue Mix", abe)).toBe(true);
    expect(isSame("Slush Puppie", "Slush Puppie Twisted Citrus", abe)).toBe(false);
  });

  it("knows a product in any pack size, but not another one whose name starts alike", () => {
    const [one, other] = ["Slush", "Slush Puppie Blue Raspberry"];
    expect(isSame(one, other, "applied-nutrition-liquid-l-carnitine-3000-480ml")).toBe(true);
    expect(isSame("Tropical", "Tropical Vibes", "applied-nutrition-abe-preworkout-gel")).toBe(true);
    expect(isSame("Tropical", "Tropical Vibes", "applied-nutrition-abe-preworkout-375g")).toBe(
      false,
    );
  });
});

describe("flavourName", () => {
  it("writes a flavour as the pack does", () => {
    expect(flavourName(["Chocolate", "Chocolate", "chocolate dessert"], DIET_WHEY)).toBe(
      "Chocolate Dessert",
    );
  });

  it("picks a name written in full over one more shops use", () => {
    const written = ["White Choco Bueno", "White Choco Bueno", "White Chocolate Bueno"];
    expect(flavourName(written, CRITICAL_MASS)).toBe("White Chocolate Bueno");
  });

  it("picks the name with an ampersand", () => {
    expect(flavourName(["Cookies Cream", "Cookies & Cream", "Cookies Cream"], CRITICAL_MASS)).toBe(
      "Cookies & Cream",
    );
  });
});
