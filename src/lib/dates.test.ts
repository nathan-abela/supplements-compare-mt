import { describe, expect, it } from "vite-plus/test";

import { formatDate } from "./dates.ts";

describe("formatDate", () => {
  it("writes the day, a short month and the year", () => {
    expect(formatDate("2026-12-23")).toBe("23 Dec 2026");
    expect(formatDate("2027-01-01")).toBe("1 Jan 2027");
  });
});
