import { describe, expect, it } from "vite-plus/test";

import { itemFormOf, parsePackSize } from "./pack-size.ts";
import type { Form, PackSizeFlag, UnitFamily } from "./units.ts";

type Expected = [family: UnitFamily, amount: number] | null;

function check(text: string, expected: Expected, form?: Form): void {
  const parsed = parsePackSize(text, form);
  expect(parsed ? [parsed.size.family, parsed.size.amount] : null, text).toEqual(expected);
}

function flagsOf(text: string, form?: Form): PackSizeFlag[] {
  return parsePackSize(text, form)?.flags ?? [];
}

describe("weights", () => {
  it.each<[string, Expected]>([
    ["Applied Nutrition Creatine Monohydrate 500g", ["weight", 500]],
    ["Creatine Monohydrate 250 g", ["weight", 250]],
    ["Gold Standard 100% Whey 2.27kg", ["weight", 2270]],
    ["Critical Whey 2,27 kg Chocolate", ["weight", 2270]],
    ["Impact Whey Protein 1 KG", ["weight", 1000]],
    ["Serious Mass 12lbs", ["weight", 5443]],
    ["ISO 100 Hydrolyzed 5 lb", ["weight", 2268]],
    ["ABE All Black Everything 375g Pre-Workout", ["weight", 375]],
    ["Whey 80 1kg / Vanilla", ["weight", 1000]],
    ["Pure Oats 1,000g", ["weight", 1000]],
    ["500gr Glutamine Powder", ["weight", 500]],
    ["100% Whey Protein Professional (1,815 KG)", ["weight", 1815]],
    ["Jumbo Hardcore! (5,355 kg)", ["weight", 5355]],
    ["Amino Express NO 440grms", ["weight", 440]],
  ])("%s", (text, expected) => check(text, expected));

  it("multiplies sachets given as a multipack", () => {
    check("Electrolyte Sachets 20 x 25g", ["weight", 500]);
    check("Whey sample 30g x 10", ["weight", 300]);
  });

  it("skips nutrient amounts next to the pack weight", () => {
    check("Diet Whey 1kg - 35g protein per serving", ["weight", 1000]);
    check("Mass Gainer 50g carbs 2.5kg", ["weight", 2500]);
    expect(flagsOf("Diet Whey 1kg - 35g protein per serving")).toEqual([]);
  });

  it("keeps a size that happens to precede a nutrient word", () => {
    check("Applied Nutrition 500g Creatine Monohydrate", ["weight", 500]);
  });
});

describe("a tub with extra in it", () => {
  it("adds the extra to the tub", () => {
    expect(parsePackSize("ISO HYDRO 900+100 gr")?.size.amount).toBe(1000);
    expect(parsePackSize("Creatine 500g + 250 g FREE")).toMatchObject({
      size: { amount: 750 },
      flags: [],
    });
  });

  it("leaves a gift of something else out", () => {
    expect(parsePackSize("Whey 900g + 300g creatine")?.size.amount).toBe(900);
  });
});

describe("counts", () => {
  it.each<[string, Expected]>([
    ["Creatine 3000 - 120 caps", ["count", 120]],
    ["Omega 3 1000mg 90 Softgels", ["count", 90]],
    ["OMEGA 3 (100 G.C.)", ["count", 100]],
    ["Dhea 100 Tabs X 50 Mg", ["count", 100]],
    ["AAKG Mega Caps x 120", ["count", 120]],
    ["Creatine Candy - 240 chewing tablets", ["count", 240]],
    ["Vitamin D3 5000IU 360 softgels", ["count", 360]],
    ["Vitamin B12 1000mcg 60 Tabs", ["count", 60]],
    ["ZMA 90 Veg Capsules", ["count", 90]],
    ["Ashwagandha 600mg 60 V-Caps", ["count", 60]],
    ["Multivitamin Gummies 60 gummies", ["count", 60]],
    ["Magnesium Citrate 200 mg, 100 Tablets", ["count", 100]],
    ["Bloat Aid x90 caps", ["count", 90]],
    ["Melatonin Tablets X30 tabs", ["count", 30]],
    ["Vitamin D3+K2 200tbl", ["count", 200]],
    ["Vitamin C+ Zinc (120 tbl)", ["count", 120]],
    ["Animal Pak 44 packs", null],
  ])("%s", (text, expected) => check(text, expected));

  it("reports the form named in the text", () => {
    expect(parsePackSize("Omega 3 90 softgels")?.detectedForm).toBe("softgels");
    expect(parsePackSize("Creatine 120 caps")?.detectedForm).toBe("capsules");
    expect(parsePackSize("BCAA 325 tablets")?.detectedForm).toBe("tablets");
    expect(parsePackSize("Creatine 500g")?.detectedForm).toBeUndefined();
  });

  it("prefers the weight when the form is known to be powder", () => {
    check("Creatine 300g (60 servings, replaces 120 caps)", ["weight", 300], "powder");
  });
});

describe("bars", () => {
  it.each<[string, Expected]>([
    ["Grenade Protein Bar 60g", ["bars", 1]],
    ["Grenade Protein Bar 12 x 60g", ["bars", 12]],
    ["Barebells Protein Bars Box of 12", ["bars", 12]],
    ["Snickers Hi Protein Bar 55g x 12", ["bars", 12]],
    ["Fulfil Bar 15 bars", ["bars", 15]],
  ])("%s", (text, expected) => check(text, expected));

  it("uses the form when the title does not say bar", () => {
    check("Carb Killa Cookie Dough 60g", ["bars", 1], "bar");
    check("Carb Killa Cookie Dough 60g", ["weight", 60]);
  });

  it("keeps the size of one bar", () => {
    expect(parsePackSize("Grenade Protein Bar 12 x 60g")?.size.each).toEqual({
      value: 60,
      unit: "g",
    });
  });
});

describe("drinks", () => {
  it.each<[string, Expected]>([
    ["Monster Energy 24 x 500ml", ["drinks", 24]],
    ["Protein Shake RTD 330ml", ["drinks", 1]],
    ["Nocco BCAA 330ml cans - 12 pack", ["drinks", 12]],
    ["Pre-Workout Shot 60ml x 12", ["drinks", 12]],
    ["Sparkling Protein Water 330ml Box of 12", ["drinks", 12]],
    ["Organic Kombucha Yuzu 330ml", ["drinks", 1]],
    ["Hi-Five Peach White Tea 250ml", ["drinks", 1]],
    ["Green Tea Extract 500mg 60 caps", ["count", 60]],
  ])("%s", (text, expected) => check(text, expected));

  it("does not guess a family for a lone volume", () => {
    check("Liquid L-Carnitine 3000 500ml", null);
    check("Liquid L-Carnitine 3000 500ml", ["drinks", 1], "drink");
  });

  it("leaves accessories unparsed", () => {
    check("Shaker Bottle 700ml", null, "other");
    check("Lifting Straps", null);
  });
});

describe("flags", () => {
  it("flags a bare multiplier and applies it", () => {
    check("PreWorkout Junkie - x2 ABE Pre-Workout 375g", ["weight", 750]);
    expect(flagsOf("PreWorkout Junkie - x2 ABE Pre-Workout 375g")).toContain("multiplier");
    check("3 x 60 caps Fat Burner", ["count", 180]);
    check("Creatine 500g Twin Pack of 2", ["weight", 1000]);
  });

  it("reads one size written in two units without a flag", () => {
    check("Diet Fuel Chocolate 2.2lbs (1kg)", ["weight", 1000]);
    expect(flagsOf("Diet Fuel Chocolate 2.2lbs (1kg)")).toEqual([]);
  });

  it("flags two different sizes in one title", () => {
    expect(flagsOf("Whey 1kg + Creatine 250g")).toContain("ambiguous");
    check("Whey 1kg + Creatine 250g", ["weight", 1000]);
  });

  it("flags sizes outside a plausible range", () => {
    expect(flagsOf("Sample sachet 5g")).toContain("out-of-range");
    expect(flagsOf("Bulk Whey 50kg")).toContain("out-of-range");
    expect(flagsOf("Trial 4 caps")).toContain("out-of-range");
    expect(flagsOf("Creatine 500g")).toEqual([]);
  });
});

describe("a count without a noun", () => {
  it.each<[string, Expected]>([
    ["USN CLA GREEN TEA 90s", ["count", 90]],
    ["USN Multi Vitamins for Women (90s)", ["count", 90]],
    ["USN Lipo X (80s)", ["count", 80]],
    ["Multivitamin for Women Over 50s (120s)", ["count", 120]],
  ])("%s", (text, expected) => check(text, expected));

  it("names no form, since the text does not say capsule or tablet", () => {
    expect(parsePackSize("USN CLA GREEN TEA 90s")?.detectedForm).toBeUndefined();
  });

  it.each<[string, Expected]>([
    ["80s Retro Shaker", null],
    ["Sounds of the 80s", null],
    ["Since the 1980s", null],
    ["Tabata Timer 30s rest", null],
    ["Omega Oil Cold Pressed - Over 40's", null],
    ["Multivitamin for Men over 50s", null],
    ["Pre Workout 30 servings", null],
  ])("leaves a decade, a time, an age or servings alone: %s", (text, expected) =>
    check(text, expected),
  );

  it("yields to any other size the text states", () => {
    check("Creatine 300g (90s)", ["weight", 300]);
    check("CLA 60 softgels (90s)", ["count", 60]);
    expect(parsePackSize("Omega Oil 250ml (90s)", null, true)?.size.family).toBe("volume");
  });

  it("is not read for a form that is not counted", () => {
    expect(parsePackSize("Interval Timer (30s)", "other")).toBeNull();
    expect(parsePackSize("Pre Workout (30s)", "powder")).toBeNull();
  });
});

describe("text that is not a pack size", () => {
  it.each<[string, Expected]>([
    ["Whey Protein Isolate", null],
    ["100% Whey Protein Professional (0,30G)", null],
    ["Caffeine 200mg", null],
    ["30 servings", null],
    ["5% Nutrition Kill It", null],
    ["Vitamin D3 K2", null],
    ["BCAA 2:1:1", null],
    ["Omega 3 Gold", null],
    ["2 L-Carnitine Shots", null],
  ])("%s", (text, expected) => check(text, expected));
});

describe("titles from the first crawl", () => {
  it.each<[string, Expected]>([
    ["Applied Nutrition Critical Mass OriginalVanilla6Kg", ["weight", 6000]],
    ["Applied Nutrition Diet Whey Chocolate 1.8kgs", ["weight", 1800]],
    ["7Nutrition Creatine Monohydrate 300gm", ["weight", 300]],
    ["Applied Nutrion ABE Slush PuppieTwisted Citrus375g", ["weight", 375]],
    ["Applied Nutrition Creatine Monohydrate 250g *4", ["weight", 1000]],
    ["Big Protein Flapjack (100g) x12", ["weight", 1200]],
    ["Angel Dust Pre-Workout (270 g)", ["weight", 270]],
    ["7Nutrition 5-HTP 120 vege caps", ["count", 120]],
    ["BioCare Magnesium Taurate 60 Vegetable Capsules", ["count", 60]],
    ["HealthAid 5-HTP 50mg Prolonged Release Tablets 60s", ["count", 60]],
    ["WeightWorld Vitamin K2 MK-7 Tablets 200µg 365 Tabs", ["count", 365]],
    ["Warrior Crunch Protein Bar 64g X 12", ["bars", 12]],
    ["Angel Dust Shots (120ml x 12)", ["drinks", 12]],
  ])("%s", (text, expected) => check(text, expected));

  it("does not read a dosage in the product name as a count", () => {
    check("NOW Foods Vitamin C-1000 Tablets", null);
    check("Nutrend Carnitine 3000 shot", null);
    expect(flagsOf("WeightWorld Vitamin K2 MK-7 Tablets 200µg 365 Tabs")).toEqual([]);
  });

  it("prefers a plausible count over a dosage, and doubts only two plausible counts", () => {
    check("Applied Nutrition Creatine 3000 Capsules 120 Caps", ["count", 120]);
    expect(flagsOf("Applied Nutrition Creatine 3000 Capsules 120 Caps")).toEqual([]);
    expect(flagsOf("Omega 3 90 Softgels or 180 Softgels")).toEqual(["ambiguous"]);
  });

  it("does not read a size out of a product name", () => {
    check("Applied Nutrition Pump 3G Pre Workout", null);
    check("Applied Nutrition Pump 3G Pre Workout 375g", ["weight", 375]);
  });

  it("multiplies tubes of tablets and flags it", () => {
    check("AN Collagen Effervescent Tablets 20tab X 6", ["count", 120]);
    expect(flagsOf("AN Collagen Effervescent Tablets 20tab X 6")).toEqual(["multiplier"]);
  });

  it("reads a bare multiplier as the number of bars or drinks", () => {
    check("NT Excellent 25% Protein Bar Chocolate Coconut x30", ["bars", 30], "bar");
    check("QNT Protein Wafer Box Of 12", ["bars", 12], "bar");
    check("ZAN Na11 Hydration Lime And Cucumber *12 330ml", ["drinks", 12], "drink");
    expect(flagsOf("NT Excellent 25% Protein Bar Chocolate Coconut x30", "bar")).toEqual([]);
  });

  it("uses the form the shop gives for a lone volume", () => {
    check("QNT Creatine Sparkling Water Raspberry330 ml", ["drinks", 1], "drink");
    check("PGP Shaker Bottle (700ml)", null, "other");
  });

  it("keeps the size of one item in a weight multipack", () => {
    expect(parsePackSize("AN Protein Wafer Chocolate Caramel 39g x12")?.size).toEqual({
      family: "weight",
      amount: 468,
      each: { value: 39, unit: "g" },
    });
  });
});

describe("parsePackSize with volumes allowed", () => {
  it.each([
    ["Nutrend Collagen Liquid 500 ml", 500],
    ["Original Silicium G7 Dynamised 1L", 1000],
    ["BetterYou Iron Daily Oral Spray 10mg – 25ml", 25],
  ])("reads %s as a liquid of that volume", (title, millilitres) => {
    expect(parsePackSize(title, null, true)).toEqual({
      size: { family: "volume", amount: millilitres },
      flags: [],
      detectedForm: undefined,
    });
  });

  it("reads nothing from a lone volume unless asked to", () => {
    expect(parsePackSize("Nutrend Collagen Liquid 500 ml")).toBeNull();
  });

  it("multiplies a box of sachets and keeps the size of one", () => {
    expect(parsePackSize("Energy Gel Orange 60ml Box of 20", null, true)).toMatchObject({
      size: { family: "volume", amount: 1200, each: { value: 60, unit: "ml" } },
      flags: ["multiplier"],
    });
  });

  it("still prefers a weight or a count the text states", () => {
    expect(parsePackSize("Creatine 500g makes 5L", null, true)?.size.family).toBe("weight");
    expect(parsePackSize("Omega 3 90 softgels 500ml", null, true)?.size.family).toBe("count");
  });

  it("takes a powder's volume for what it makes, not what it holds", () => {
    expect(parsePackSize("Isotonic Drink Mix makes 10L", "powder", true)).toBeNull();
  });
});

describe("itemFormOf", () => {
  it("reads a bar or a drink from a title, and takes a volume for a drink", () => {
    expect(itemFormOf("Nutrend Voltage Energy Bars")).toBe("bar");
    expect(itemFormOf("Nutrend N1 Pre-workout Shot")).toBe("drink");
    expect(itemFormOf("Nano Supps Collagen Vibe – 330ml")).toBe("drink");
  });

  it("leaves a gel and a product with neither word alone", () => {
    expect(itemFormOf("Applied Nutrition Endurance Elite Energy Gel Orange 60ml")).toBeNull();
    expect(itemFormOf("Nutrend MagnesLife")).toBeNull();
  });
});
