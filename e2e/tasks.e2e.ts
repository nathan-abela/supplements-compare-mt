import type { Locator } from "@playwright/test";

import { formatEuro } from "../src/lib/money.ts";
import { formatPackSize } from "../src/lib/products/amount.ts";
import { flavourOptions, inFlavours } from "../src/lib/products/flavour-prices.ts";
import { cheaperSize, sizeRows } from "../src/lib/products/product-page.ts";
import {
  catalogue,
  expect,
  flavourPictures,
  open,
  openFilters,
  productCount,
  productLinks,
  productWithMost,
  test,
} from "./site.ts";

/** Each filter group, with a category that has more than one option in it. */
const FILTER_GROUPS = {
  Type: "protein",
  Form: "creatine",
  Shop: "protein",
  Brand: "protein",
  "Pack size": "protein",
};

/** A tub whose flavours differ most between shops. */
const tub = productWithMost(({ category, packSize, shops, flavours }) =>
  category === "protein" && packSize && flavours.length > 1
    ? new Set(shops.map((shop) => shop.flavours?.length)).size * 100 + shops.length
    : 0,
);

/** A 1kg tub that also comes as one of 500g, for less. */
const pairOfSizes = catalogue.products
  .filter(({ packSize }) => packSize?.family === "weight" && packSize.amount === 1000)
  .map((large) => ({
    large,
    small: cheaperSize(sizeRows(catalogue.products, large, 500), large.key)?.product,
  }))
  .find(({ small }) => small?.packSize?.amount === 500)!;

for (const [group, category] of Object.entries(FILTER_GROUPS)) {
  test(`${group} narrows the list and can be taken off again`, async ({ page }) => {
    await open(page, `./?cat=${category}`);
    const all = await productCount(page);
    const filters = await openFilters(page);
    const options = filters.locator("fieldset").filter({ hasText: new RegExp(`^${group}`) });
    await options.locator('button:not([aria-label]), [role="checkbox"]').first().click();
    await expect.poll(() => productCount(page)).toBeLessThan(all);
    expect(await productCount(page)).toBeGreaterThan(0);

    const narrowed = await productCount(page);
    await page.reload();
    await expect.poll(() => productCount(page)).toBe(narrowed);
    await page.getByRole("list", { name: "Filters in use" }).getByRole("button").first().click();
    await expect.poll(() => productCount(page)).toBe(all);
  });
}

test("a price range is for the amount and goes when the amount changes", async ({ page }) => {
  await open(page, "./");
  const all = await productCount(page);
  const filters = await openFilters(page);
  await expect(filters.getByText("Price for 1kg")).toBeVisible();
  await filters.getByLabel("Highest price").press("ArrowLeft");
  await expect.poll(() => productCount(page)).toBeLessThan(all);
  // A phone's drawer cannot be closed in its first moments, see `DOUBLE_TAP_MS`.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 500 });
  }).toPass();
  const inUse = page.getByRole("list", { name: "Filters in use" });
  await expect(inUse).toContainText("for 1kg");

  await page
    .getByRole("group", { name: "Amount" })
    .getByRole("button", { name: "2kg", exact: true })
    .click();
  await expect.poll(() => productCount(page)).toBe(all);
  await expect(inUse).toHaveCount(0);
});

for (const category of ["protein", "accessories"]) {
  test(`${category} sorts by every order in the menu`, async ({ page }) => {
    await open(page, `./?cat=${category}`);
    const menu = page.getByRole("combobox", { name: "Sort" });
    await menu.click();
    const orders = await page.getByRole("option").allInnerTexts();
    await page.keyboard.press("Escape");
    for (const order of orders.filter((label) => label.startsWith("Lowest"))) {
      expect(orders).toContain(order.replace("Lowest", "Highest"));
    }
    const firsts: (string | null)[] = [];
    for (const order of orders) {
      await menu.click();
      await page.getByRole("option", { name: order, exact: true }).click();
      await expect(menu).toContainText(order);
      firsts.push(await productLinks(page).first().getAttribute("href"));
    }
    for (let index = 0; index < orders.length; index += 2) {
      expect(firsts[index], `${orders[index]} against ${orders[index + 1]}`).not.toBe(
        firsts[index + 1],
      );
    }
  });
}

test("the grid lists the same products as the list", async ({ page }) => {
  await open(page, "./");
  const listed = await productLinks(page).first().getAttribute("title");
  const count = await productCount(page);
  await page.goto("./?view=grid");
  await expect(productLinks(page).first()).toHaveAttribute("title", listed ?? "");
  expect(await productCount(page)).toBe(count);
});

test("a flavour searched for keeps its price on the product page", async ({ page }) => {
  const [option] = flavourOptions(tub);
  const amount = tub.packSize ? `&amount=${tub.packSize.amount}` : "";
  await open(
    page,
    `./?q=${encodeURIComponent(`${tub.brand} ${tub.name} ${option.name}`)}${amount}`,
  );
  const row = page.locator(`main tr:has(a[href*="/p/${tub.key}?"])`);
  await expect(row).toContainText(option.name);
  await expect(row).toContainText(formatEuro(option.priceCents));
  await row.locator("a[title]").click();
  await expect(page.getByRole("combobox", { name: "Flavour" })).toContainText(option.name);
  await expect(page.locator("main").getByText(formatEuro(option.priceCents)).first()).toBeVisible();
});

test("picking a flavour lists only the shops that sell it", async ({ page }) => {
  await open(page, `./p/${tub.key}`);
  const fewest = flavourOptions(tub).toSorted(
    (a, b) => inFlavours(tub, [a.name]).shops.length - inFlavours(tub, [b.name]).shops.length,
  )[0];
  const { shops } = inFlavours(tub, [fewest.name]);
  await page.getByRole("combobox", { name: "Flavour" }).click();
  await page.getByRole("option", { name: fewest.name }).first().click();
  await expect(page.getByRole("heading", { name: `with ${fewest.name}` })).toHaveText(
    `${shops.length} of ${tub.shops.length} shops with ${fewest.name}`,
  );
  await expect(page.locator("main table").first().locator('a[target="_blank"]')).toHaveCount(
    shops.length,
  );
});

test("an amount picked on a product page changes what it costs", async ({ page }) => {
  await open(page, `./p/${tub.key}`);
  const amounts = page.getByRole("group", { name: "Amount" }).getByRole("button");
  const price = page.locator("main .type-verdict");
  const first = await amounts
    .first()
    .click()
    .then(() => price.innerText());
  await amounts.last().click();
  await expect(price).not.toHaveText(first);
});

test("an amount another size reaches for less opens that size", async ({ page }) => {
  const { large } = pairOfSizes;
  const small = pairOfSizes.small!;
  await open(page, `./p/${large.key}`);
  const amount = page
    .getByRole("group", { name: "Amount" })
    .getByRole("button", { name: formatPackSize(small.packSize!), exact: true });
  await amount.click();
  await expect(page).toHaveURL(new RegExp(`/p/${small.key}\\?`));
  await expect(page.locator("main .type-verdict")).toHaveText(
    formatEuro(small.shops[0].priceCents),
  );
  await expect(amount, "the control keeps the keyboard's place").toBeFocused();
});

test("picking an amount or a flavour on a product page keeps the scroll position", async ({
  page,
}) => {
  await open(page, `./p/${tub.key}`);
  const scrolled = (): Promise<number> => page.evaluate(() => scrollY);
  // Far enough to notice a jump, with both controls still on screen.
  await page.evaluate(() => scrollTo(0, 100));
  await expect.poll(scrolled).toBe(100);
  await page
    .getByRole("group", { name: "Amount" })
    .locator('button[aria-pressed="false"]')
    .last()
    .click();
  await expect(page).toHaveURL(/amount=/);
  await page.waitForTimeout(500);
  expect(await scrolled()).toBe(100);

  await page.getByRole("combobox", { name: "Flavour" }).click();
  // Playwright scrolls the page to reach an option while the menu is still opening.
  await page.waitForTimeout(500);
  await page.getByRole("option").nth(1).click();
  await expect(page).toHaveURL(/flavour=/);
  await page.waitForTimeout(500);
  expect(await scrolled()).toBe(100);
});

for (const view of ["list", "grid"]) {
  test(`going back returns to the same place in the ${view}`, async ({ page }) => {
    await open(page, `./?cat=vitamins&view=${view}`);
    const scrolled = (): Promise<number> => page.evaluate(() => scrollY);
    await page.evaluate(() => scrollTo(0, 4000));
    await page.waitForTimeout(500);
    const before = await scrolled();
    expect(Math.abs(before - 4000), "the page stays where it was scrolled to").toBeLessThan(400);

    const href = await page.evaluate(() => {
      const links = [...document.querySelectorAll('main a[href*="/p/"][title]')];
      const seen = links.find((link) => {
        const { top } = link.getBoundingClientRect();
        return top > innerHeight / 3 && top < innerHeight;
      });
      return seen?.getAttribute("href");
    });
    const link = page.locator(`main a[title][href="${href}"]`);
    await link.click();
    await expect(page).toHaveURL(/\/p\//);
    await page.getByRole("link", { name: "Back to list" }).click();
    await expect(link).toBeInViewport();
    await page.waitForTimeout(500);
    expect(Math.abs((await scrolled()) - before)).toBeLessThan(100);
  });
}

test("a search stays when the category changes and says where else it matches", async ({
  page,
}) => {
  await open(page, "./");
  await page.getByRole("searchbox").first().fill("creatine");
  await expect(page.getByRole("button", { name: /in all categories/ })).toBeVisible();
  await page
    .getByRole("link", { name: /^Creatine/ })
    .first()
    .click();
  await expect(page).toHaveURL(/q=creatine/);
  await expect(page.getByRole("searchbox").first()).toHaveValue("creatine");
  expect(await productCount(page)).toBeGreaterThan(0);
});

test("a search on the front page opens the category its results are in", async ({ page }) => {
  await open(page, "./");
  const box = page.getByRole("searchbox").first();
  const title = page.getByRole("heading", { level: 1 });
  await box.pressSequentially("Creatine Monohydrate");
  await expect(title).toHaveText("Creatine");
  expect(await productCount(page)).toBeGreaterThan(0);
  const entry = (name: RegExp): Locator =>
    page.getByRole("link", { name }).filter({ visible: true }).first();
  await expect(entry(/^Creatine/)).toHaveAttribute("aria-current", "page");
  await expect(entry(/^Protein/)).not.toHaveAttribute("aria-current");
  await page.reload();
  await expect(title).toHaveText("Creatine");

  await box.fill("");
  await expect(title).toHaveText("Protein");
  expect(await productCount(page)).toBeGreaterThan(0);
});

test("a category picked during a search stays", async ({ page }) => {
  await open(page, "./");
  await page.getByRole("searchbox").first().fill("creatine");
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Creatine");
  await page
    .getByRole("link", { name: /^Protein/ })
    .first()
    .click();
  await expect(title).toHaveText("Protein");
  await expect(page.getByText("No products match")).toBeVisible();
  await page.getByRole("button", { name: /in Creatine/ }).click();
  await expect(title).toHaveText("Creatine");
});

test("the bundles list filters and opens a bundle", async ({ page }) => {
  await open(page, "./b?contains=creatine");
  const links = page.locator('main a[href*="/b/"]');
  await expect(links.first()).toBeVisible();
  await links.first().click();
  await expect(page).toHaveURL(/\/b\/.+/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(catalogue.bundles.length).toBeGreaterThan(0);
});

test("a favourite is kept, listed and marked until it is taken out", async ({ page }) => {
  const favourites = page.getByRole("link", { name: /^Favourites/ }).filter({ visible: true });
  await open(page, `./p/${tub.key}`);
  await expect(favourites).toHaveCount(0);
  await page.getByRole("button", { name: "Favourite" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Favourite", pressed: true })).toBeVisible();

  await favourites.click();
  await expect(page.getByRole("heading", { level: 1, name: "Favourites" })).toBeVisible();
  expect(await productCount(page)).toBe(1);
  const mark = page.locator("main").getByText("Favourite", { exact: true }).locator("..");
  await expect(mark).toHaveCount(1);
  const [markBox, pictureBox] = await Promise.all([
    mark.boundingBox(),
    mark.locator("xpath=preceding-sibling::*").boundingBox(),
  ]);
  const rightOf = (box: typeof markBox) => (box ? box.x + box.width : NaN);
  expect(Math.abs(rightOf(markBox) - rightOf(pictureBox))).toBeLessThan(10);

  await productLinks(page).first().click();
  await page.getByRole("button", { name: "Favourite" }).click();
  await expect(favourites).toHaveCount(0);
  await open(page, "./?cat=favourites");
  await expect(page.getByText("No favourites yet")).toBeVisible();
});

/** A flavour with a picture of its own, on a product that leads with another flavour's. */
const pictured = catalogue.products
  .flatMap(({ key, imageUrl }) =>
    Object.entries(flavourPictures[key] ?? {}).map(([flavour, picture]) => ({
      key,
      flavour,
      picture,
      isMain: picture === imageUrl,
    })),
  )
  .find(({ picture, isMain }) => !isMain && picture.startsWith("https://cdn.shopify.com/"));

test("picking a flavour shows its picture", async ({ page }) => {
  if (!pictured) throw new Error("No product has flavour pictures");
  await open(page, `./p/${pictured.key}`);
  const { pathname } = new URL(pictured.picture);
  const small = page.getByRole("button", { name: pictured.flavour, exact: true });
  // Pictures are blocked here, so what counts is that the page asks for the large one.
  const asked = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === pathname && Number(url.searchParams.get("width")) > 200;
  });
  await small.click();
  await asked;
});

for (const path of ["./nothing/here", "./p/nothing-here", "./b/nothing-here"]) {
  test(`a dead link to ${path} says so and leads home`, async ({ page }) => {
    await open(page, path);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await page.getByRole("link", { name: "Back home" }).click();
    await expect(productLinks(page).first()).toBeVisible();
  });
}
