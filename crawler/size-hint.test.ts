import { describe, expect, it } from "vite-plus/test";

import { monodoseSize, specSizes } from "./size-hint.ts";

describe("monodoseSize", () => {
  const table = "<table><tr><td></td><td>100 ml</td><td>25 ml</td></tr></table>";

  it("reads the volume of a vial from its nutrition table", () => {
    expect(monodoseSize(`<p>Maximum daily dose: 1 monodose.</p>${table}`)).toBe("25 ml");
  });

  it("reads nothing when the serving may not be the whole item", () => {
    expect(monodoseSize(`<p>Take one serving a day.</p>${table}`)).toBeNull();
    expect(monodoseSize("<p>Practical monodose</p>")).toBeNull();
  });
});

describe("specSizes", () => {
  it("takes the sizes out of a spec line and leaves servings and nutrients", () => {
    expect(
      specSizes("<h2>Vitamin D3</h2><p>90 TABLETS | 97G | 90 SERVINGS</p>", "AN Vitamin D3"),
    ).toBe("90 TABLETS 97G");
    expect(
      specSizes(
        "<p>Creatine Chews</p><p>3g Creatine | 30 Servings | 0g Sugar</p>",
        "Creatine Chews",
      ),
    ).toBeNull();
  });

  it("takes a size labelled as the pack's, and no serving size", () => {
    const labelled = "<p>Supports bones.</p><p>Packaging: 90 capsules Net Weight: 62 g</p>";
    expect(specSizes(labelled, "Amix Vitamin D 4000 I.U.")).toBe("90 capsules");
    expect(specSizes("<p>SERVING SIZE: 2 capsules</p>", "ASL ZMA")).toBeNull();
  });

  it("reads a heading that repeats the title with a size", () => {
    expect(
      specSizes(
        "<h1>BOUNTY PROTEIN POWDER 455G</h1><p>Helps enrich diets.</p>",
        "Bounty Protein Powder",
      ),
    ).toBe("455G");
    expect(specSizes("<p>Premium powder</p><p>120g tub</p>", "7Nutrition D-Mannose")).toBe("120g");
  });

  it("ignores doses, serving sizes and mixing instructions", () => {
    const description = [
      "<p>A powerful antioxidant.</p>",
      "<p>Mix 1 level scoop (5g) with 250ml of cold water.</p>",
      "<p>Each 50g serving provides 48g of carbohydrates.</p>",
    ].join("");
    expect(specSizes(description, "Applied Nutrition Critical Greens")).toBeNull();
  });

  it("takes the one size a description gives its tub or bottle", () => {
    const filler = "<p>Supports recovery.</p>".repeat(10);
    expect(
      specSizes(`${filler}<p>One 390g tub gives you 30 workouts. Mix 13g with water.</p>`, "Pre"),
    ).toBe("390g");
    expect(specSizes(`${filler}<p>With 120 capsules per bottle.</p>`, "Tribulus")).toBe(
      "120 capsules",
    );
    expect(specSizes(`${filler}<p>Each pack contains 60 capsules.</p>`, "Omega 3")).toBe(
      "60 capsules",
    );
    expect(specSizes(`${filler}<p>A 450g tub, or the 1000g tub.</p>`, "Whey")).toBeNull();
  });

  it("stops reading spec lines after the top of the description", () => {
    const filler = "<p>Supports recovery.</p>".repeat(10);
    expect(specSizes(`${filler}<p>300g | 30 Servings</p>`, "Joint Complex")).toBeNull();
  });
});
