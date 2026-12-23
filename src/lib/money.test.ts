import { expect, it } from "vite-plus/test";

import { formatEuro, formatEuroChange } from "./money.ts";

it("writes cents as euro with two decimals and no space", () => {
  expect(formatEuro(1799)).toBe("€17.99");
  expect(formatEuro(3600)).toBe("€36.00");
  expect(formatEuro(5)).toBe("€0.05");
});

it("rounds fractional cents, as unit prices have them", () => {
  expect(formatEuro(12.49)).toBe("€0.12");
  expect(formatEuro(359.8)).toBe("€3.60");
});

it("puts a sign on every change", () => {
  expect(formatEuroChange(200)).toBe("+€2.00");
  expect(formatEuroChange(-400)).toBe("-€4.00");
  expect(formatEuroChange(0)).toBe("+€0.00");
});
