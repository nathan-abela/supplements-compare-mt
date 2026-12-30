import { describe, expect, it } from "vite-plus/test";

import type { Product } from "../catalogue/catalogue.ts";
import type { CategoryId } from "../model/categories.ts";
import { ListSearchSchema } from "./list-search.ts";
import { searchCategory } from "./search-category.ts";

describe("searchCategory", () => {
  const found = (counts: Partial<Record<CategoryId, number>>): Product[] =>
    Object.entries(counts).flatMap(([category, count]) =>
      Array.from({ length: count }, () => ({ category }) as Product),
    );
  const shownIn = (search: object, counts: Partial<Record<CategoryId, number>>): string =>
    searchCategory(ListSearchSchema.parse(search), found(counts));

  it("opens the category the results are in, or all when they are spread out", () => {
    expect(shownIn({ q: "creatine" }, { creatine: 9 })).toBe("creatine");
    expect(shownIn({ q: "caffeine" }, { endurance: 5, "pre-workout": 4 })).toBe("all");
    expect(shownIn({ q: "creatine", cat: "bars-snacks" }, { creatine: 9 })).toBe("creatine");
  });

  it("leaves the opening category as soon as another has more", () => {
    expect(shownIn({ q: "bcaa" }, { protein: 1, "amino-acids": 9 })).toBe("amino-acids");
    expect(shownIn({ q: "whey" }, { protein: 9, "bars-snacks": 1 })).toBe("protein");
  });

  it("stays in a chosen category that has any of the results", () => {
    expect(shownIn({ q: "whey", cat: "bars-snacks" }, { protein: 9, "bars-snacks": 1 })).toBe(
      "bars-snacks",
    );
  });

  it("stays without results, in favourites and in a filtered list", () => {
    expect(shownIn({ q: "xyz" }, {})).toBe("protein");
    expect(shownIn({ q: "creatine", cat: "favourites" }, { creatine: 9 })).toBe("favourites");
    expect(shownIn({ q: "creatine", type: "whey" }, { creatine: 9 })).toBe("protein");
  });
});
