import { readdirSync, readFileSync } from "node:fs";
import { test as base, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { buildCatalogue, buildFlavourPictures } from "../src/lib/catalogue/catalogue.ts";
import type { Product } from "../src/lib/catalogue/catalogue.ts";
import type { ShopSnapshot } from "../src/lib/model/offer-schema.ts";

const SNAPSHOTS = new URL("../data/snapshots/", import.meta.url);

const snapshots = readdirSync(SNAPSHOTS).map(
  (name) => JSON.parse(readFileSync(new URL(name, SNAPSHOTS), "utf8")) as ShopSnapshot,
);

/** The catalogue the site shows, so a check picks products that exist after any crawl. */
export const catalogue = buildCatalogue(snapshots);
export const flavourPictures = buildFlavourPictures(snapshots);

/** The product with the most of something. */
export function productWithMost(count: (product: Product) => number): Product {
  return catalogue.products.reduce((most, product) =>
    count(product) > count(most) ? product : most,
  );
}

/**
 * A page that loads nothing but the site itself, so no check ever reaches a
 * shop, and that fails the test when the site logs an error. Chrome logs one
 * for an address that does not exist, which is right.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    await page.route("**/*", (route) =>
      new URL(route.request().url()).hostname === "localhost" ? route.continue() : route.abort(),
    );
    page.on("pageerror", ({ message }) => errors.push(message));
    page.on("console", (message) => {
      const isBlockedPicture = message.text().includes("net::ERR_FAILED");
      const isMissingAddress =
        message.text().includes("status of 404") && message.location().url === page.url();
      if (message.type() === "error" && !isBlockedPicture && !isMissingAddress) {
        errors.push(message.text());
      }
    });
    await use(page);
    expect(errors).toEqual([]);
  },
});

export { expect };

/** Waits until the catalogue is in and only the loaded page is left. */
export async function expectLoaded(page: Page): Promise<void> {
  await expect(page.getByRole("contentinfo")).toBeAttached();
  // React keeps the prerendered copy for a moment, hidden, once its own shows.
  await expect(page.locator("main")).toHaveCount(1);
}

/** Opens a page of the site and waits until it shows its content. */
export async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectLoaded(page);
}

/** How many products the list says it shows. */
export async function productCount(page: Page): Promise<number> {
  const summary = await page.getByText(/^[\d,]+ products? · /).innerText();
  return Number(summary.split(" ")[0].replace(",", ""));
}

/** The links to the products listed, in order. */
export function productLinks(page: Page): Locator {
  return page.locator('main a[href*="/p/"][title]');
}

/** The filters, which a phone keeps in a drawer. */
export async function openFilters(page: Page): Promise<Locator> {
  // The hidden one of the toolbar's two spots has no role, so at most one is found.
  const button = page.getByRole("button", { name: /^Filters/ });
  if (!(await button.last().isVisible())) return page.locator("body");
  await button.last().click();
  return page.getByRole("dialog");
}
