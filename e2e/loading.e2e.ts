import type { Page } from "@playwright/test";

import { catalogue, expect, expectLoaded, open, productCount, productLinks, test } from "./site.ts";
import { buildFrontList } from "../src/lib/products/prerendered.ts";

const FRONT_NAMES = buildFrontList(catalogue).rows.map(({ product }) => product.name);

/** Holds back every request the pattern matches until the returned function is called. */
async function hold(page: Page, pattern: RegExp): Promise<() => void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route(pattern, async (route) => {
    await promise;
    await route.continue();
  });
  return resolve;
}

const SCRIPTS = /localhost.*(?:\.[jt]sx?|@id|@vite|@react-refresh|virtual:)/;
const CATALOGUE = /virtual:catalogue/;

/** Opens a page as its HTML shows it. No script has run until the returned function is called. */
async function openBeforeReact(page: Page, path = "./"): Promise<() => void> {
  const release = await hold(page, SCRIPTS);
  await page.goto(path, { waitUntil: "commit" });
  return release;
}

/** Opens a list with React running and the catalogue on its way until the returned function is called. */
async function openBeforeCatalogue(page: Page, path = "./"): Promise<() => void> {
  const release = await hold(page, CATALOGUE);
  await page.goto(path, { waitUntil: "commit" });
  await expect(page.getByRole("searchbox", { name: "Search products" })).toBeEditable();
  return release;
}

/** Scrolls the prerendered rows once they have their final height. */
async function scrollTo(page: Page, top: number): Promise<void> {
  await expect(productLinks(page).last()).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate((to) => window.scrollTo(0, to), top);
}

function scrollTop(page: Page): Promise<number> {
  return page.evaluate(() => window.scrollY);
}

async function expectScrolledTo(page: Page, top: number): Promise<void> {
  await expect.poll(async () => Math.abs((await scrollTop(page)) - top)).toBeLessThan(3);
}

function tapFilters(page: Page): Promise<void> {
  return page
    .getByRole("button", { name: /^Filters/ })
    .last()
    .click();
}

/** The products on screen and where the first one sits. The loaded list leaves out rows further away. */
function rowsOnScreen(page: Page): Promise<{ names: string[]; top: number }> {
  return productLinks(page).evaluateAll((links) => {
    const shown = links.filter((link) => {
      const { top, bottom } = link.getBoundingClientRect();
      return link.checkVisibility() && bottom > 0 && top < window.innerHeight;
    });
    return {
      names: shown.map((link) => link.textContent ?? ""),
      top: shown[0]?.getBoundingClientRect().top ?? NaN,
    };
  });
}

test("the first products show before any script and stay when the list loads", async ({ page }) => {
  const release = await openBeforeReact(page);
  await expect(productLinks(page).first()).toBeVisible();
  expect(await productLinks(page).allInnerTexts()).toEqual(FRONT_NAMES);
  const count = await productCount(page);
  const before = await rowsOnScreen(page);
  release();
  await expectLoaded(page);
  expect(await productCount(page)).toBe(count);
  const after = await rowsOnScreen(page);
  expect(after.names).toEqual(before.names);
  expect(Math.abs(after.top - before.top)).toBeLessThan(2);
});

/** Follows a product's link and waits until its page has taken the list's place. */
async function openProduct(page: Page, index: number): Promise<void> {
  const heading = page.getByRole("heading", { level: 1 });
  const list = await heading.innerText();
  await productLinks(page)
    .nth(index)
    .evaluate((link: HTMLElement) => link.click());
  await expect(heading).not.toHaveText(list);
  await expect(page).toHaveURL(/\/p\//);
}

for (const width of [320, 1180, 1440]) {
  test(`a list scrolled before it loads stays where it is at ${width}px`, async ({ page }, {
    project,
  }) => {
    test.skip(project.name === "phone", "The width is set here");
    await page.setViewportSize({ width, height: 800 });
    const release = await openBeforeReact(page);
    // To the end, where the most rows are above the screen.
    await scrollTo(page, 10_000);
    const before = await rowsOnScreen(page);
    release();
    await expectLoaded(page);
    const after = await rowsOnScreen(page);
    expect(after.names.slice(0, before.names.length)).toEqual(before.names);
    expect(Math.abs(after.top - before.top)).toBeLessThan(3);
  });
}

test("a page opened from a list that is still loading starts at the top", async ({ page }) => {
  const release = await openBeforeCatalogue(page);
  await scrollTo(page, 500);
  await page
    .locator('a[href*="cat=creatine"]')
    .last()
    .evaluate((link: HTMLElement) => link.click());
  await expect(page).toHaveURL(/cat=creatine/);
  release();
  await expect(page.getByRole("heading", { level: 1, name: "Creatine" })).toBeVisible();
  await expectScrolledTo(page, 0);
});

test("going back from a product returns to a place scrolled to before the list loaded", async ({
  page,
}) => {
  const release = await openBeforeReact(page);
  await scrollTo(page, 500);
  release();
  await expectLoaded(page);
  await openProduct(page, 8);
  await page.goBack();
  await expectLoaded(page);
  await expectScrolledTo(page, 500);
});

test("going back from a product tapped before React runs returns to the same place", async ({
  page,
}) => {
  const release = await openBeforeReact(page);
  await scrollTo(page, 500);
  await productLinks(page)
    .nth(8)
    .evaluate((link: HTMLElement) => link.click());
  await expect(page).toHaveURL(/\/p\//);
  release();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goBack();
  await expectLoaded(page);
  await expectScrolledTo(page, 500);
});

test("a link with a tracking parameter shows the first products all the way", async ({ page }) => {
  const releaseScripts = await hold(page, SCRIPTS);
  const releaseCatalogue = await hold(page, CATALOGUE);
  const firstProduct = productLinks(page).filter({ visible: true }).first();
  await page.goto("./?utm_source=x&fbclid=y", { waitUntil: "commit" });
  await expect(firstProduct).toHaveText(FRONT_NAMES[0]);
  releaseScripts();
  await expect(page.getByRole("searchbox", { name: "Search products" })).toBeEditable();
  await expect(firstProduct).toHaveText(FRONT_NAMES[0]);
  releaseCatalogue();
  await expectLoaded(page);
  await expect(firstProduct).toHaveText(FRONT_NAMES[0]);
});

test("going back to a list searched while it loaded does not take the cursor", async ({ page }) => {
  const release = await openBeforeCatalogue(page);
  const box = page.getByRole("searchbox", { name: "Search products" });
  await box.pressSequentially("isolate");
  release();
  await expectLoaded(page);
  await openProduct(page, 0);
  await page.goBack();
  await expectLoaded(page);
  await expect(box).toHaveValue("isolate");
  await expect(box).not.toBeFocused();
});

test("a scrolled list goes to the top for another category and back to its place after a product", async ({
  page,
}) => {
  await open(page, "./");
  await page.evaluate(() => window.scrollTo(0, 3000));
  const names = async (): Promise<string[]> => (await rowsOnScreen(page)).names;
  await expect.poll(names).not.toEqual([]);
  const before = await names();
  await openProduct(page, 10);
  await expectScrolledTo(page, 0);
  await page.goBack();
  await expect.poll(names).toEqual(before);
  await page
    .locator('a[href*="cat=creatine"]')
    .first()
    .evaluate((link: HTMLElement) => link.click());
  await expect(page).toHaveURL(/cat=creatine/);
  await expectScrolledTo(page, 0);
});

for (const search of ["?cat=creatine", "?q=whey", "?cat=all&brand=applied-nutrition"]) {
  test(`${search} never shows the front page's products`, async ({ page }) => {
    await page.addInitScript(() => {
      const seen = { front: false };
      Object.assign(window, { seen });
      const look = (): void => {
        const heading = document.querySelector("main h1");
        if (heading?.textContent === "Protein" && heading.checkVisibility()) seen.front = true;
        requestAnimationFrame(look);
      };
      look();
    });
    const releaseScripts = await hold(page, SCRIPTS);
    // The route added last answers first, so the catalogue stays held once the scripts go.
    const releaseCatalogue = await hold(page, CATALOGUE);
    await page.goto(`./${search}`, { waitUntil: "commit" });
    await expect(
      page.locator('main [aria-hidden] > .h-20 [data-slot="skeleton"]').first(),
    ).toBeVisible();
    releaseScripts();
    await expect(page.getByRole("searchbox", { name: "Search products" })).toBeEditable();
    const wasSeen = await page.evaluate(
      () => (window as unknown as { seen: { front: boolean } }).seen.front,
    );
    expect(wasSeen).toBe(false);
    releaseCatalogue();
    await expect(productLinks(page).filter({ visible: true }).first()).toBeVisible();
  });
}

test("a search typed while the list loads is kept", async ({ page }) => {
  const release = await openBeforeCatalogue(page);
  const box = page.getByRole("searchbox", { name: "Search products" });
  await box.pressSequentially("isolate");
  release();
  await expectLoaded(page);
  await expect(box).toHaveValue("isolate");
  await expect(box).toBeFocused();
  await expect(page).toHaveURL(/q=isolate/);
});

test("an amount picked while the list loads is kept", async ({ page }) => {
  const release = await openBeforeCatalogue(page);
  const amounts = page.getByRole("group", { name: "Amount" });
  await amounts.getByRole("button", { name: "2kg", exact: true }).click();
  release();
  await expect(amounts.getByRole("button", { name: "2kg", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(productLinks(page).first()).toBeVisible();
});

test("filters tapped while the list loads open with it", async ({ page }, { project }) => {
  test.skip(project.name === "desktop", "The filters are always on screen there");
  const release = await openBeforeCatalogue(page);
  await tapFilters(page);
  release();
  await expect(page.getByRole("dialog").locator("fieldset").first()).toBeVisible();
});

test("filters tapped on a list that is left before it loads stay shut on the next", async ({
  page,
}, { project }) => {
  test.skip(project.name === "desktop", "The filters are always on screen there");
  const release = await openBeforeCatalogue(page);
  await tapFilters(page);
  await page.locator('a[href$="/b"]:visible').first().click();
  await expect(page).toHaveURL(/\/b/);
  release();
  await expectLoaded(page);
  await page.locator('a[href*="cat=creatine"]:visible').first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Creatine" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const { control, result } of [
  { control: "2kg", result: /amount=2000/ },
  { control: "Search products", result: null },
]) {
  test(`a tap on ${control} before React runs still counts`, async ({ page }) => {
    const release = await openBeforeReact(page);
    await page
      .locator(`main button:text-is("${control}"), input[aria-label="${control}"]`)
      .first()
      .click();
    release();
    await expectLoaded(page);
    if (result) await expect(page).toHaveURL(result);
    else await expect(page.getByRole("searchbox", { name: control })).toBeFocused();
  });
}

test("a tap on Filters before React runs opens them", async ({ page }, { project }) => {
  test.skip(project.name === "desktop", "The filters are always on screen there");
  const release = await openBeforeReact(page);
  await tapFilters(page);
  release();
  await expect(page.getByRole("dialog").locator("fieldset").first()).toBeVisible();
});

test("a wide dark screen looks the same before React runs", async ({ page }, { project }) => {
  test.skip(project.name === "phone", "The filters are in a drawer there");
  await page.setViewportSize({ width: 2560, height: 1000 });
  await page.emulateMedia({ colorScheme: "dark" });
  const look = async (): Promise<unknown> => ({
    // Not its width, which changes when the font arrives.
    filtersAt: (await page.getByRole("heading", { name: "Filters" }).boundingBox())?.x,
    menu: await page.locator('[data-slot="sidebar-menu"]:visible').innerText(),
    current: await page
      .locator('[data-slot="sidebar-menu-button"][data-active]:visible')
      .innerText(),
    icon: await page.locator("header button svg:visible").getAttribute("class"),
  });
  const release = await openBeforeReact(page);
  await expect(page.getByRole("heading", { name: "Filters" })).toBeVisible();
  const early = await look();
  release();
  await expectLoaded(page);
  expect(await look()).toEqual(early);
});

for (const path of ["./", "./?cat=creatine", "./b"]) {
  test(`the filter skeleton of ${path} is as tall as the filters`, async ({ page }, {
    project,
  }) => {
    test.skip(project.name === "phone", "The filters are in a drawer there");
    const release = await hold(page, CATALOGUE);
    await page.goto(path, { waitUntil: "commit" });
    const tops = (): Promise<number[]> =>
      page
        .locator("fieldset")
        .filter({ visible: true })
        .evaluateAll((groups) =>
          groups.map((group) => Math.round(group.getBoundingClientRect().top)),
        );
    await expect(page.locator("[data-skeleton]:visible")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const early = await tops();
    release();
    await expect(page.locator("[data-skeleton]")).toHaveCount(0);
    expect(early.length).toBeGreaterThan(0);
    expect(await tops()).toEqual(early);
  });
}

test("the first pictures show without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.route("**/*", (route) =>
    new URL(route.request().url()).hostname === "localhost" ? route.continue() : route.abort(),
  );
  await page.goto("./");
  await expect(page.locator("main img").first()).toHaveCSS("visibility", "visible");
  await context.close();
});

test("a tap on the sort menu before React runs opens it", async ({ page }) => {
  const releaseScripts = await hold(page, SCRIPTS);
  const releaseCatalogue = await hold(page, CATALOGUE);
  await page.goto("./", { waitUntil: "commit" });
  await page.getByRole("combobox").click();
  releaseScripts();
  await page.getByRole("option", { name: "Name, A to Z" }).click({ timeout: 20_000 });
  releaseCatalogue();
  await expect(page).toHaveURL(/sort=name/);
  await expect(productLinks(page).filter({ visible: true }).first()).toBeVisible();
});
