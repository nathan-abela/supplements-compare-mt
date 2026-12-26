import { describe, expect, it } from "vite-plus/test";

import { proteinTypeOf } from "./protein-types.ts";

describe("proteinTypeOf", () => {
  it.each([
    ["Critical Whey", "whey"],
    ["Shake Awhey", "whey"],
    ["Pure WPC 82 Instant", "whey"],
    ["Diet Whey", "whey"],
    ["ISO XP", "isolate"],
    ["Hydro Whey Isolate", "isolate"],
    ["Clear Whey Isolate", "clear"],
    ["Soy protein Isolate", "plant"],
    ["Vegan Meal Replacement Smoothie", "plant"],
    ["Hydrolysed Beef Isolate Peptides", "other"],
    ["Micellar Casein", "casein"],
    ["Syntha 6", "other"],
  ])("reads %s as %s", (name, type) => {
    expect(proteinTypeOf(name, [])).toBe(type);
  });

  it("asks the titles only when the name does not say", () => {
    const titles = ["QNT Metapure Whey Protein Isolate 2kg", "QNT Metapure Banana 2kg"];
    expect(proteinTypeOf("Metapure", titles)).toBe("isolate");
    expect(proteinTypeOf("Beef XP", ["Beef-XP Clear Beef Protein Isolate"])).toBe("other");
  });
});
