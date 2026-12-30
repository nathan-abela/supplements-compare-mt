import { describe, expect, it } from "vite-plus/test";

import type { PackSize } from "../../src/lib/model/units.ts";
import { identifyProduct } from "./product-key.ts";
import type { ProductSource } from "./product-key.ts";

const grams = (amount: number): PackSize => ({ family: "weight", amount });
const capsules = (amount: number): PackSize => ({ family: "count", amount });

function source(title: string, patch: Partial<ProductSource> = {}): ProductSource {
  return {
    title,
    brand: "Applied Nutrition",
    category: "protein",
    form: "powder",
    packSize: grams(2000),
    ...patch,
  };
}

function keyOf(title: string, patch: Partial<ProductSource> = {}): string | undefined {
  return identifyProduct(source(title, patch))?.key;
}

describe("identifyProduct", () => {
  it("gives one key to one product, however the shop writes brand, flavour and size", () => {
    const titles = [
      "AN Critical Whey White Chocolate Hazelnut 2Kg",
      "Applied Nutrition Critical Whey – 2KG – Funky Flavours + FREE Critical Whey 132g",
      "Applied Nutriton Critical whey Strawberry Milkshake 2kg",
      "Applied Nutrition Critical Whey Protein Cookies 'N' Cream 2kg",
    ];
    expect(new Set(titles.map((title) => keyOf(title)))).toEqual(
      new Set(["applied-nutrition-critical-whey-2kg"]),
    );
  });

  it("drops a count written without a noun, and keeps an age", () => {
    const usn = { brand: "USN", category: "vitamins", form: null, packSize: capsules(90) } as const;
    expect(keyOf("USN Multi Vitamins for Women (90s)", usn)).toBe(
      keyOf("USN Multi Vitamins for Women 90 caps", usn),
    );
    expect(keyOf("USN Multi Vitamins Over 50s", usn)).toBe("usn-multivitamin-over-50s-90-count");
  });

  it("names the flavour it took out of the title", () => {
    expect(identifyProduct(source("AN Critical Whey White Choc Pistachio 2Kg"))).toEqual({
      key: "applied-nutrition-critical-whey-2kg",
      brand: "Applied Nutrition",
      name: "critical whey",
      flavour: "White Chocolate Pistachio",
    });
    expect(identifyProduct(source("AN Critical Whey Strawbery Ripple 2Kg"))?.flavour).toBe(
      "Strawbery Ripple",
    );
  });

  it("keeps pack sizes and lookalike products apart", () => {
    expect(keyOf("AN Critical Whey Vanilla 825g", { packSize: grams(825) })).toBe(
      "applied-nutrition-critical-whey-825g",
    );
    expect(keyOf("AN Critical Mass Original Vanilla 6Kg", { packSize: grams(6000) })).toBe(
      "applied-nutrition-critical-mass-original-6kg",
    );
    expect(keyOf("AN Critical Mass Professional Vanilla 6Kg", { packSize: grams(6000) })).toBe(
      "applied-nutrition-critical-mass-professional-6kg",
    );
  });

  it("keeps flavour words that are the product", () => {
    const tub = { brand: "Trained by JP", packSize: grams(2000) };
    expect(keyOf("TBJP - Cream of Rice 2Kg", tub)).toBe("trained-by-jp-cream-of-rice-2kg");
    expect(keyOf("Trained by JP Nutrition Cream of Rice Chocolate Hazelnut 2kg", tub)).toBe(
      "trained-by-jp-cream-of-rice-2kg",
    );
    expect(keyOf("Protein Brownie Chocolate Brownie 60g", { packSize: grams(60) })).toBe(
      "applied-nutrition-protein-brownie-60g",
    );
    expect(
      identifyProduct(
        source("Leap Nutrition Peanut Butter Smooth 1kg", {
          brand: "Leap Nutrition",
          packSize: grams(1000),
        }),
      ),
    ).toMatchObject({ key: "leap-nutrition-peanut-butter-1kg", flavour: "Smooth" });
  });

  it("reads no flavours into capsules, and keeps strengths", () => {
    const pills: Partial<ProductSource> = {
      brand: "Now Foods",
      category: "vitamins",
      form: "capsules",
      packSize: capsules(100),
    };
    expect(keyOf("NOW Foods Cranberry Caps 100 Veg Capsules", pills)).toBe(
      "now-foods-cranberry-100-count",
    );
    expect(keyOf("Now Foods Vitamin C 1,000 mg - 100 Tablets", pills)).toBe(
      "now-foods-vitamin-c-1000mg-100-count",
    );
    expect(keyOf("Now Foods Vit C 500mg 100 tabs", pills)).toBe(
      "now-foods-vitamin-c-500mg-100-count",
    );
  });

  it("keeps the size in the name when no pack size was read", () => {
    const loose: Partial<ProductSource> = {
      category: "accessories",
      form: "other",
      packSize: null,
    };
    expect(keyOf("Applied Nutrition ABE Shaker Black 400ml", loose)).toBe(
      "applied-nutrition-abe-shaker-400ml",
    );
    expect(keyOf("Applied Nutrition ABE Shaker 700 ml", loose)).toBe(
      "applied-nutrition-abe-shaker-700ml",
    );
    expect(keyOf("Applied Nutrition Sparkling Protein Water - Box of 12", loose)).toBe(
      "applied-nutrition-sparkling-protein-water-box-of-12",
    );
    expect(keyOf("Applied Nutrition Sparkling Protein Water - Individual", loose)).toBe(
      "applied-nutrition-sparkling-protein-water",
    );
  });

  it("brings brand spellings and sub-brands together", () => {
    const tub = { packSize: grams(300) };
    expect(identifyProduct(source("7N MSM 300G", { ...tub, brand: "7 Nutrition" }))).toMatchObject({
      key: "7nutrition-msm-300g",
      brand: "7Nutrition",
    });
    expect(
      keyOf("QNT – Care By QNT – Sugar Stop 90caps", {
        brand: "QNT",
        form: "capsules",
        packSize: capsules(90),
      }),
    ).toBe("qnt-sugar-stop-90-count");
    expect(keyOf("ABE Pre-Workout Fruit Punch 375g", { brand: "ABE", packSize: grams(375) })).toBe(
      "applied-nutrition-abe-preworkout-375g",
    );
    expect(
      keyOf("OstroVit Creatine Monohydrate 500g", { brand: "OstroVit", packSize: grams(500) }),
    ).toBe("ostrovit-creatine-monohydrate-500g");
  });

  it("reads the flavour of counted gummies that are no vitamin", () => {
    const gummies = { category: "creatine", form: "gummies", packSize: capsules(80) } as const;
    expect(keyOf("AN Creatine Gummies Blue Raspberry 300mg", gummies)).toBe(
      "applied-nutrition-creatine-gummies-300mg-80-count",
    );
  });

  it("reads one name as two products when an alias is tied to the pack", () => {
    const can: PackSize = { family: "drinks", amount: 1, each: { value: 330, unit: "ml" } };
    expect(keyOf("Applied Nutrition ABE Cherry Cola 375g", { packSize: grams(375) })).toBe(
      "applied-nutrition-abe-preworkout-375g",
    );
    expect(
      keyOf("Applied Nutrition ABE Can Cherry Cola 330mL", { form: "drink", packSize: can }),
    ).toBe("applied-nutrition-abe-energy-drink-1-drink-330ml");
  });

  it("keeps cans of different volumes apart", () => {
    const shake = (ml: number): Partial<ProductSource> => ({
      form: "drink",
      packSize: { family: "drinks", amount: 1, each: { value: ml, unit: "ml" } },
    });
    expect(keyOf("AN High Protein Shake Banana 330ml", shake(330))).not.toBe(
      keyOf("AN High Protein Shake Banana 500ml", shake(500)),
    );
  });

  it("drops a price written into the title", () => {
    const box: Partial<ProductSource> = {
      brand: "Grenade",
      form: "bar",
      packSize: { family: "bars", amount: 12 },
    };
    expect(keyOf("Grenade Protein Bar - 12 Bars (€2.50 Each)", box)).toBe(
      keyOf("Grenade Protein Bar - Box of 12", box),
    );
  });

  it("finds a listed brand in the title when the shop names none", () => {
    expect(
      keyOf("Per4m KSM-66 Ashwagandha – 60 caps", {
        brand: null,
        form: "capsules",
        packSize: capsules(60),
      }),
    ).toBe("per4m-ksm-66-ashwagandha-60-count");
    expect(
      identifyProduct(source("Extra Large Ice Bath", { brand: null, packSize: null })),
    ).toBeNull();
  });

  it("reads CNP as a brand and custard cream as a flavour", () => {
    expect(
      identifyProduct(
        source("CNP Creatine Monohydrate – 250 g", { brand: null, packSize: grams(250) }),
      ),
    ).toMatchObject({ key: "cnp-creatine-monohydrate-250g", brand: "CNP" });
    expect(
      identifyProduct(source("CNP Cream of Rice – 2KG – Custard Cream", { brand: null })),
    ).toMatchObject({ key: "cnp-cream-of-rice-2kg", flavour: "Custard Cream" });
  });

  it("keeps brands apart that differ by a digit, and still forgives a wrong letter", () => {
    const tub: Partial<ProductSource> = { brand: null, packSize: null };
    expect(identifyProduct(source("5% Nutrition 5150 Pre-Workout", tub))).toMatchObject({
      key: "5-nutrition-5150-preworkout",
      brand: "5% Nutrition",
    });
    expect(identifyProduct(source("3Nutrition Creatine", tub))).toBeNull();
    expect(identifyProduct(source("7Nutriton Creatine", tub))?.brand).toBe("7Nutrition");
  });

  it("applies the aliases for names that shops write differently", () => {
    const leap = { brand: "Leap Nutrition", category: "creatine" as const };
    expect(keyOf("Leap Nutrition CreAhead 300g", { ...leap, packSize: grams(300) })).toBe(
      "leap-nutrition-creahead-creatine-monohydrate-300g",
    );
    expect(
      keyOf("Leap Nutrition Cre Ahead 300g (Creatine)", { ...leap, packSize: grams(300) }),
    ).toBe("leap-nutrition-creahead-creatine-monohydrate-300g");
    expect(
      keyOf("Leap Nutrition Creahead CREATINE Monohydrate 1kg", { ...leap, packSize: grams(1000) }),
    ).toBe("leap-nutrition-creahead-creatine-monohydrate-1kg");
  });

  it("reads the flavour out of a name that an alias stands for", () => {
    const read = (title: string, over: Partial<ProductSource>): object | null =>
      identifyProduct(source(title, over));
    const tablets = { form: "tablets" as const, packSize: capsules(20) };
    expect(read("AN Hydration Tablets Berry 20Tabs", tablets)).toMatchObject({
      key: "applied-nutrition-hydration-electrolyte-tablets-20-count",
      flavour: "Berry",
    });
    const cups = { brand: "Nano Supps", category: "bars-snacks" as const, packSize: grams(42) };
    expect(read("Nano Supps Protein Cups Peanut Butter 42g", cups)).toMatchObject({
      name: "protein cups",
      flavour: "Peanut Butter",
    });
    expect(read("Nano Supps Protein Cups Salted Caramel 42g", cups)).toMatchObject({
      name: "protein cups",
      flavour: "Salted Caramel",
    });
  });

  it("brings together names that shops write differently", () => {
    const pills = (brand: string): Partial<ProductSource> => ({
      brand,
      category: "vitamins",
      form: "capsules",
      packSize: capsules(90),
    });
    const loose: Partial<ProductSource> = { form: null, packSize: null };
    const pairs: [string, string, Partial<ProductSource>][] = [
      [
        "AN Green Multi Vitamin Complex",
        "Applied Nutrition Greens Multivitamin",
        pills("Applied Nutrition"),
      ],
      ["QNT Skinny Lipitek 90 Caps", "QNT Easy Body Lipitek 90 Caps", pills("QNT")],
      [
        "QNT Skinny Waterless (Anti-Water Retention)90 caps",
        "Easy Body Skinny Waterless 90 Capsules (QNT)",
        pills("QNT"),
      ],
      [
        "WeightWorld Vitamin K2 Tablets 200µg 90 Tabs",
        "WeightWorld Vitamin K2 Tablets 200mcg 90 Tabs",
        pills("WeightWorld"),
      ],
      [
        "QNT Metapure Mass Vanilla 1815g",
        "QNT Metapure Whey Isolate Gainer – 1815g",
        { brand: "QNT", packSize: grams(1815) },
      ],
      [
        "Myprotein Impact Creatine Unflavoured Powder 500g",
        "MyProtein Creatine Monohydrate 500g",
        { brand: "MyProtein", packSize: grams(500) },
      ],
      ["Marine Collagen Gel Citrus", "Applied Nutrition Liquid Marine Collagen", loose],
      ["AN Pump Original Fruit Burst", "Applied Nutrition Pump 3G Pre Workout", loose],
      ["Olimp DAA Xtreme", "Olimp DAA Extreme", { ...loose, brand: "Olimp" }],
      [
        "TBJP - Prepare Pro Pre-Workout",
        "Trained by JP Nutrition – PrePare Pro",
        { ...loose, brand: "Trained by JP" },
      ],
    ];
    for (const [a, b, patch] of pairs) expect(keyOf(a, patch), a).toBe(keyOf(b, patch));
  });

  it("keeps a stim-free, vegan or differently dosed product apart from its lookalike", () => {
    const unsized = { form: null, packSize: null };
    const pairs: [string, string, Partial<ProductSource>][] = [
      [
        "TBJP Pumpage",
        "TBJP Pumpage Stim Free Pre-Workout",
        { ...unsized, brand: "Trained by JP" },
      ],
      [
        "QNT Protein Wafer 35g",
        "QNT Vegan Protein Wafer 35g",
        { brand: "QNT", packSize: grams(35) },
      ],
      ["Nutrend MagnesLife", "Nutrend Magneslife Strong", { ...unsized, brand: "Nutrend" }],
      ["AN Velocity Fuel Breathe Gel", "AN Velocity Fuel Energy Gel", unsized],
      ["AN Pump 3G Pre Workout", "AN Pump 3G Zero Stim – Caffeine Free Pre-Workout", unsized],
      ["AN Sex Bomb Male Libido Enhancer", "AN Sex Bomb Female Libido Enhancer", unsized],
    ];
    for (const [a, b, patch] of pairs) expect(keyOf(a, patch), a).not.toBe(keyOf(b, patch));
  });

  it("drops the list of sizes a product comes in, and keeps a strength in brackets", () => {
    const myProtein = { brand: "MyProtein", category: "creatine" as const };
    expect(
      identifyProduct(
        source("MyProtein Creatine Monohydrate (250g, 500g or 1000Kg) - 250g (83 Servings)", {
          ...myProtein,
          packSize: grams(250),
        }),
      ),
    ).toMatchObject({ key: "myprotein-creatine-monohydrate-250g", name: "creatine monohydrate" });
    expect(
      keyOf("Now Foods Vitamin D3 & K2 (1,000 IU / 45mcg)", {
        brand: "Now Foods",
        category: "vitamins",
        form: "capsules",
        packSize: capsules(120),
      }),
    ).toContain("1000iu");
  });

  it("drops a joining word left at the end of a name by its flavour", () => {
    expect(
      identifyProduct(
        source("Lestello Rice cakes in dark chocolate 72 g", {
          brand: "Lestello",
          category: "bars-snacks",
          form: null,
          packSize: grams(72),
        }),
      ),
    ).toMatchObject({ key: "lestello-rice-cakes-72g", name: "rice cakes" });
  });

  it("drops a joining word left at the end of a flavour", () => {
    expect(
      identifyProduct(
        source("Nano Supps Protein cups with Salted Caramel with peanut butter 42g", {
          brand: "Nano Supps",
          category: "bars-snacks",
          form: null,
          packSize: grams(42),
        }),
      ),
    ).toMatchObject({ flavour: "Salted Caramel" });
  });
});
