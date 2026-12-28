import type { Page } from "@playwright/test";

import { catalogue, expect, open, productWithMost, test } from "./site.ts";

const WIDTHS = {
  desktop: [768, 1024, 1100, 1280, 1440, 1856, 1920, 2199, 2200, 3000, 3840],
  phone: [320, 375, 430, 768, 1024],
};

const longest = productWithMost(({ name, brand }) => name.length + (brand?.length ?? 0));
const mostShops = productWithMost(({ shops, flavours }) => shops.length * 100 + flavours.length);
const bundle = catalogue.bundles.reduce((most, other) =>
  other.items.length > most.items.length ? other : most,
);

const PAGES = {
  protein: "./",
  "every category": "./?cat=all",
  accessories: "./?cat=accessories",
  "vitamins and health": "./?cat=vitamins",
  "bars and snacks": "./?cat=bars-snacks",
  grid: "./?view=grid",
  "search with bundles": "./?q=whey%20vanilla",
  "product with the longest name": `./p/${longest.key}`,
  "product at the most shops": `./p/${mostShops.key}`,
  bundles: "./b",
  "biggest bundle": `./b/${encodeURIComponent(bundle.id)}`,
  about: "./about",
  privacy: "./privacy",
  "unknown address": "./nothing/here",
  "product no shop lists": "./p/nothing-here",
  "bundle no shop lists": "./b/nothing-here",
};

/** The narrowest a name may get, and the share of names that may be cut short. */
const NAME_MIN_WIDTH = 110;
const NAMES_CUT = 0.2;

/**
 * What is wrong with the layout at the current width, in words. Text only a
 * screen reader gets is skipped. Bundle names may be cut, shops write them long.
 */
function layoutFaults(page: Page): Promise<string[]> {
  return page.evaluate(
    ({ minWidth, mayBeCut }) => {
      const faults: string[] = [];
      const root = document.documentElement;
      if (root.scrollWidth > root.clientWidth) {
        faults.push(`the page scrolls ${root.scrollWidth - root.clientWidth}px sideways`);
      }

      /** Also true for what is squashed to nothing, which is a fault to find. */
      const isRendered = (element: Element): boolean =>
        element.checkVisibility({ visibilityProperty: true });
      const isShown = (element: Element): boolean => {
        const { width, height } = element.getBoundingClientRect();
        return width > 1 && height > 1 && isRendered(element);
      };
      const isClipped = (element: Element, cell: Element): boolean => {
        for (let at: Element | null = element; at && at !== cell; at = at.parentElement) {
          if (getComputedStyle(at).overflowX !== "visible") return true;
        }
        return false;
      };
      for (const cell of [...document.querySelectorAll("main td, main th")].filter(isRendered)) {
        const box = cell.getBoundingClientRect();
        const texts = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          const { currentNode: node } = texts;
          const element = node.parentElement;
          const text = node.textContent?.trim();
          if (!text || !element || !isShown(element) || isClipped(element, cell)) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const { left, right } = range.getBoundingClientRect();
          if (left < box.left - 1 || right > box.right + 1) {
            faults.push(`"${text.slice(0, 40)}" runs out of its column`);
          }
        }
      }

      const names = [...document.querySelectorAll<HTMLElement>("main a[title]")].filter(isRendered);
      for (const name of names) {
        const { width } = name.closest("td, li")?.getBoundingClientRect() ?? { width: Infinity };
        if (width < minWidth) faults.push(`"${name.title}" has a column of ${Math.round(width)}px`);
      }
      const products = names.filter((name) => name.getAttribute("href")?.includes("/p/"));
      const cut = products.filter(
        (name) =>
          name.scrollWidth > name.clientWidth + 1 || name.scrollHeight > name.clientHeight + 4,
      );
      if (products.length > 5 && cut.length / products.length > mayBeCut) {
        faults.push(`${cut.length} of ${products.length} names are cut short`);
      }
      return [...new Set(faults)].slice(0, 6);
    },
    { minWidth: NAME_MIN_WIDTH, mayBeCut: NAMES_CUT },
  );
}

for (const [name, path] of Object.entries(PAGES)) {
  test(`${name} fits every width`, async ({ page }, { project }) => {
    const widths = project.name === "phone" ? WIDTHS.phone : WIDTHS.desktop;
    const height = page.viewportSize()?.height ?? 900;
    await page.setViewportSize({ width: widths[0], height });
    await open(page, path);
    for (const width of widths) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      expect.soft(await layoutFaults(page), `at ${width}px`).toEqual([]);
    }
  });
}
