import { describe, expect, it } from "vite-plus/test";

import {
  AMOUNT_PRESETS,
  presetsFrom,
  presetsIn,
  compareByCost,
  formatAmount,
  makeUp,
  planFor,
  unitPriceCents,
} from "./amount.ts";
import type { PackSize } from "../model/units.ts";

const grams = (amount: number): PackSize => ({ family: "weight", amount });

describe("planFor", () => {
  it("buys whole packs to reach the target", () => {
    expect(planFor(500, 1799, 1000)).toEqual({ packs: 2, got: 1000, over: 0, costCents: 3598 });
    expect(planFor(300, 1399, 1000)).toEqual({ packs: 4, got: 1200, over: 200, costCents: 5596 });
  });

  it("buys one pack when it already covers the target", () => {
    expect(planFor(550, 2650, 500)).toEqual({ packs: 1, got: 550, over: 50, costCents: 2650 });
    expect(planFor(2270, 6999, 250)).toMatchObject({ packs: 1, over: 2020 });
  });

  it("keeps cents exact across many packs", () => {
    expect(planFor(1, 199, 24).costCents).toBe(4776);
  });
});

describe("compareByCost", () => {
  it("ranks the cheaper plan first", () => {
    const cheap = planFor(500, 1799, 1000);
    const dear = planFor(1000, 3999, 1000);
    expect(compareByCost(cheap, dear)).toBeLessThan(0);
  });

  it("breaks a tie on what gives the most", () => {
    const exact = planFor(500, 2000, 1000);
    const over = planFor(600, 2000, 1000);
    expect(compareByCost(over, exact)).toBeLessThan(0);
    expect(compareByCost(exact, over)).toBeGreaterThan(0);
  });

  it("sorts offers without a plan last", () => {
    const plan = planFor(500, 1799, 1000);
    expect([null, plan, null].sort(compareByCost)).toEqual([plan, null, null]);
  });
});

describe("unitPriceCents", () => {
  it("prices weight per 100g", () => {
    expect(unitPriceCents(3600, grams(1000))).toBe(360);
    expect(unitPriceCents(2625, grams(250))).toBe(1050);
  });

  it("prices the other families per item", () => {
    expect(unitPriceCents(1499, { family: "count", amount: 120 })).toBeCloseTo(12.49, 2);
    expect(unitPriceCents(2988, { family: "bars", amount: 12 })).toBe(249);
  });
});

describe("formatAmount", () => {
  it.each([
    [250, "250g"],
    [1000, "1kg"],
    [1200, "1.2kg"],
    [2270, "2.27kg"],
  ])("writes %d grams as %s", (amount, label) => {
    expect(formatAmount(amount, "weight")).toBe(label);
  });

  it("names count items after the form", () => {
    expect(formatAmount(120, "count")).toBe("120 capsules");
    expect(formatAmount(90, "count", "softgels")).toBe("90 softgels");
    expect(formatAmount(60, "count", "tablets")).toBe("60 tablets");
  });

  it("handles one and many bars and drinks", () => {
    expect(formatAmount(1, "bars")).toBe("1 bar");
    expect(formatAmount(12, "bars")).toBe("12 bars");
    expect(formatAmount(1, "drinks")).toBe("1 drink");
    expect(formatAmount(24, "drinks")).toBe("24 drinks");
  });

  it.each([
    [60, "60ml"],
    [1000, "1L"],
    [1200, "1.2L"],
  ])("writes %d millilitres as %s", (amount, label) => {
    expect(formatAmount(amount, "volume")).toBe(label);
  });
});

describe("makeUp", () => {
  it("shows only the packs when they land on the target", () => {
    expect(makeUp(planFor(500, 1799, 1000), grams(500))).toBe("2 × 500g");
  });

  it("adds the total when several packs overshoot", () => {
    expect(makeUp(planFor(300, 1399, 1000), grams(300))).toBe("4 × 300g = 1.2kg");
  });

  it("does not repeat the amount for a single pack", () => {
    expect(makeUp(planFor(550, 2650, 500), grams(550))).toBe("1 × 550g");
  });

  it("works for counted families", () => {
    const box: PackSize = { family: "bars", amount: 12 };
    expect(makeUp(planFor(12, 2988, 24), box)).toBe("2 × 12 bars");
    const tub: PackSize = { family: "count", amount: 90 };
    expect(makeUp(planFor(90, 1299, 120), tub, "softgels")).toBe("2 × 90 = 180 softgels");
  });
});

describe("presetsFrom", () => {
  it("drops the amounts below the smallest pack, but for the nearest", () => {
    expect(presetsFrom(AMOUNT_PRESETS.weight.presets, 1000)).toEqual([1000, 2000]);
    expect(presetsFrom(AMOUNT_PRESETS.weight.presets, 900)).toEqual([500, 1000, 2000]);
    expect(presetsFrom(AMOUNT_PRESETS.weight.presets, 2270)).toEqual([2000]);
  });

  it("keeps every amount for a pack smaller than all of them", () => {
    expect(presetsFrom(AMOUNT_PRESETS.weight.presets, 150)).toEqual([250, 500, 1000, 2000]);
  });
});

describe("presetsIn", () => {
  it("offers more than 2kg in protein only", () => {
    expect(presetsIn("weight", "protein")).toEqual([250, 500, 1000, 2000, 4000, 6000]);
    expect(presetsIn("weight", "creatine")).toEqual([250, 500, 1000, 2000]);
    expect(presetsIn("weight", "mass-gainers")).toEqual([250, 500, 1000, 2000, 4000, 6000]);
    expect(presetsIn("bars", "protein")).toEqual([1, 12, 24]);
  });
});

describe("AMOUNT_PRESETS", () => {
  it("offers whole months of capsules from the pack up", () => {
    expect(presetsFrom(AMOUNT_PRESETS.count.presets, 90)).toEqual([90, 120, 180, 240]);
  });

  it("has a default that is one of the presets", () => {
    for (const { presets, default: fallback } of Object.values(AMOUNT_PRESETS)) {
      expect(presets).toContain(fallback);
    }
  });
});
