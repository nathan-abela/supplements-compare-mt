import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

import { buildFrontList } from "./prerendered.ts";
import { FIRST_ROWS } from "./product-list.ts";
import { buildCatalogue } from "../catalogue/catalogue.ts";
import type { ShopSnapshot } from "../model/offer-schema.ts";
import { DEFAULT_CATEGORY } from "../search/list-search.ts";

const SNAPSHOTS = new URL("../../../data/snapshots/", import.meta.url);

describe("buildFrontList", () => {
  const catalogue = buildCatalogue(
    readdirSync(SNAPSHOTS).map(
      (name) => JSON.parse(readFileSync(new URL(name, SNAPSHOTS), "utf8")) as ShopSnapshot,
    ),
  );
  const list = buildFrontList(catalogue);

  it("holds the default category's cheapest rows, cheapest first", () => {
    expect(list.rows).toHaveLength(FIRST_ROWS);
    expect(list.rows.every(({ product }) => product.category === DEFAULT_CATEGORY)).toBe(true);
    const costs = list.rows.map(({ plan }) => plan?.costCents ?? Infinity);
    expect(costs).toEqual(costs.toSorted((a, b) => a - b));
  });

  it("counts the whole list, not just its rows", () => {
    const listed = catalogue.products.filter(({ category }) => category === DEFAULT_CATEGORY);
    expect(list.rowCount).toBeGreaterThan(FIRST_ROWS);
    expect(list.rowCount).toBeLessThanOrEqual(listed.length);
    expect(list.offerCount).toBeGreaterThanOrEqual(listed.length);
  });
});
