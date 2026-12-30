import { describe, expect, it } from "vite-plus/test";

import { countPages } from "./progress.ts";

describe("countPages", () => {
  it("counts up and tells the time left at the pace so far", () => {
    let time = 0;
    const next = countPages(121, 0, () => time);
    expect(next()).toBe("1/121");
    time = 10_000;
    expect(next()).toBe("2/121, 20 min left");
  });

  it("carries on from the pages an earlier run saved", () => {
    let time = 0;
    const next = countPages(100, 90, () => time);
    expect(next()).toBe("91/100");
    time = 20_000;
    expect(next()).toBe("92/100, 3 min left");
  });

  it("never says no time is left while a page is", () => {
    let time = 0;
    const next = countPages(2, 0, () => time);
    next();
    time = 10_000;
    expect(next()).toBe("2/2, 1 min left");
  });
});
