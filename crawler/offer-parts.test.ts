import { describe, expect, it } from "vite-plus/test";

import { readPackSize } from "./offer-parts.ts";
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

  it("reads no size for a gel, an accessory or a product without a pack label", () => {
    expect(readPackSize("Individual", "Endurance Elite Energy Gel Orange 60ml", rule())).toBeNull();
    const shaker = rule({ category: "accessories" });
    expect(readPackSize("Individual", "Leap Nutrition Shaker Blue 500mL", shaker)).toBeNull();
    expect(readPackSize("", "Nutrend Collagen Liquid 500 ml", rule())).toBeNull();
  });
});
