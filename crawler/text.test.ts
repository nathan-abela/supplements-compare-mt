import { describe, expect, it } from "vite-plus/test";

import { editDistance, squash } from "./text.ts";

describe("squash", () => {
  it("drops case, spaces and punctuation", () => {
    expect(squash("Be Keto")).toBe(squash("BeKeto"));
    expect(squash("Bett'r")).toBe("bettr");
  });
});

describe("editDistance", () => {
  it("counts a missing, a wrong and a swapped letter as one edit each", () => {
    expect(editDistance("nutrition", "nutrition")).toBe(0);
    expect(editDistance("nutriton", "nutrition")).toBe(1);
    expect(editDistance("essensial", "essential")).toBe(1);
    expect(editDistance("nutirtion", "nutrition")).toBe(1);
    expect(editDistance("whey", "mass")).toBe(4);
  });
});
