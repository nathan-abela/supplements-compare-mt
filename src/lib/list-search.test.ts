import { describe, expect, it } from "vite-plus/test";

import { ListSearchSchema, resolveAmount, resolveSort, sortValue } from "./list-search.ts";

describe("ListSearchSchema", () => {
  it("falls back to defaults for values it does not know", () => {
    expect(
      ListSearchSchema.parse({ cat: "sauces", sort: "cheapest", amount: -5, view: "table" }),
    ).toEqual({
      cat: "protein",
    });
  });

  it("keeps a full, valid state", () => {
    const search = { cat: "creatine", q: "leap", amount: 500, sort: "-pack", view: "grid" };
    expect(ListSearchSchema.parse(search)).toEqual(search);
  });
});

describe("resolveSort", () => {
  it("defaults to cost for a ranked list and to name without a family", () => {
    expect(resolveSort(undefined, "weight")).toEqual({ key: "cost", descending: false });
    expect(resolveSort(undefined, null)).toEqual({ key: "name", descending: false });
  });

  it("reads the direction, and drops a sort the list cannot do", () => {
    expect(resolveSort("-unit", "weight")).toEqual({ key: "unit", descending: true });
    expect(resolveSort("-unit", null)).toEqual({ key: "name", descending: false });
  });
});

describe("sortValue", () => {
  it("leaves the default out of the URL", () => {
    expect(sortValue({ key: "cost", descending: false }, "weight")).toBeUndefined();
    expect(sortValue({ key: "cost", descending: true }, "weight")).toBe("-cost");
    expect(sortValue({ key: "pack", descending: false }, null)).toBe("pack");
  });
});

describe("resolveAmount", () => {
  it("accepts only a preset of the family", () => {
    expect(resolveAmount(500, "weight")).toBe(500);
    expect(resolveAmount(1000, "count")).toBe(120);
    expect(resolveAmount(undefined, "bars")).toBe(12);
  });
});
