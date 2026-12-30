/**
 * Captures the site's screens for the video, from the built site served by `serve.mjs`. Each screen is taken whole
 * and `-bare`, with the prices left out that cards land on. Where everything sits goes in `src/data/screens.json`.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const SITE = "http://127.0.0.1:4391/supplements-compare-mt/";
const WIDTH = 417;
/** How far down the full list the last scene passes by, from its start to its end, and how many products at each place. */
const STRETCHES = [0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1];
const STRETCH = 15;
/** The product the last scene stops on, just above the end of the list. */
const LANDS_ON = "Zingg Shaker";
const out = join(import.meta.dirname, "../public/screens");
const pile = JSON.parse(readFileSync(join(import.meta.dirname, "../src/data/pile.json"), "utf8"));
mkdirSync(out, { recursive: true });

/** Shops' promo posters, so the site's drawn pack takes their place. */
const POSTERS = /files(%2F|\/)(13\d\d\.jpg|qfzzctdz1c4\.webp)|23c6d3_7715a1d0/;
const NETWORKS =
  /^(http:\/\/127\.0\.0\.1:4391|data:|https:\/\/(cdn\.shopify\.com|static\.wixstatic\.com))/;

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 432, height: 1700 },
  deviceScaleFactor: 3,
});
await context.route("**/*", (route) =>
  NETWORKS.test(route.request().url()) && !POSTERS.test(route.request().url())
    ? route.continue()
    : route.abort(),
);
await context.addInitScript(() => {
  const dom = {
    box: (e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      return { x, y, width, height };
    },
    leaves: (root, test) =>
      [...root.querySelectorAll("*")].filter(
        (e) =>
          !e.children.length &&
          e.getBoundingClientRect().width > 1 &&
          test(e.textContent.trim(), e),
      ),
    text: (e) => {
      const { fontSize, fontWeight, fontStretch, color } = getComputedStyle(e);
      return {
        text: e.textContent.trim(),
        ...dom.box(e),
        size: parseFloat(fontSize),
        weight: Number(fontWeight),
        stretch: parseFloat(fontStretch),
        color,
      };
    },
    /** A price cards land on, and the packs written under it. Both are marked to be left out of the bare capture. */
    target: (row, price) => {
      const packs = dom.leaves(row, (t) => /^\d+ × [\d.]+k?g$/.test(t)).at(-1);
      for (const e of [price, packs]) if (e) e.dataset.price = "";
      return { price: dom.text(price), packs: packs ? dom.text(packs) : null };
    },
    big: (text, e) => /^€[\d.]+$/.test(text) && parseFloat(getComputedStyle(e).fontSize) >= 18,
    rows: () =>
      [...document.querySelectorAll("main tr")].filter((e) => e.getBoundingClientRect().height > 1),
    /** Leaves out rows with a drawn pack in place of a photo, Titan Fuel's photos, which have a grey ground, and posters. */
    prune: () => {
      for (const e of dom.rows()) {
        const photo = e.querySelector("img");
        if (
          !photo?.naturalWidth ||
          photo.src.includes("/0940/3911/4077/") ||
          /^(Creatine HCL|Bluberry Donut)|^Glutamine\s+MyProtein/.test(e.innerText.trim())
        )
          e.style.display = "none";
      }
    },
    measure: (rows) =>
      rows.map((e) => ({
        y: dom.box(e).y,
        height: dom.box(e).height,
        name: e.innerText
          .split("\n")
          .filter((line) => line.trim())
          .slice(0, 2)
          .join(", "),
      })),
  };
  window.dom = dom;
});

/** The amounts to pick from, and the rows under them by product. */
const listed = () => {
  const { dom } = window;
  const tabs = dom
    .leaves(document.body, (t, e) => /^(250g|500g|1kg|2kg)$/.test(t) && e.closest("button"))
    .slice(0, 4)
    .map((e) => ({ text: e.textContent.trim(), ...dom.box(e.closest("button")) }));
  return {
    tabs,
    rows: dom
      .rows()
      .slice(0, 9)
      .map((e) => ({
        key: e.querySelector("a").getAttribute("href").split("?")[0],
        y: dom.box(e).y,
        height: dom.box(e).height,
      })),
  };
};
const landed = (prices) => {
  const { dom } = window;
  const rows = dom.rows();
  return {
    from: dom.box(rows[0]).y,
    targets: prices.map((price) => {
      const row = rows.find((e) => dom.leaves(e, dom.big)[0]?.textContent.trim() === `€${price}`);
      return dom.target(row, dom.leaves(row, dom.big)[0]);
    }),
  };
};

/** Where the rows are, and the row of categories, which scrolls sideways on its own. */
const category = () => {
  const { dom } = window;
  const row = [...document.querySelectorAll("*")].find(
    (e) =>
      e.scrollWidth > e.clientWidth + 200 &&
      dom.box(e).y < 130 &&
      dom.box(e).width > 300 &&
      /Vitamins and health/.test(e.textContent),
  );
  row.dataset.chips = "";
  // The counts change with every crawl.
  for (const e of dom.leaves(row, (text) => /^[\d,]+$/.test(text))) e.style.display = "none";
  dom.prune();
  // One product per brand, in the site's own order, so no brand fills a category. Rows that name no brand go too.
  const brands = new Set();
  for (const e of location.search.includes("cat=all") ? [] : dom.rows()) {
    const brand = e.innerText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)[1]
      .split("·")[0]
      .trim();
    if (/^\d/.test(brand) || brands.has(brand)) e.style.display = "none";
    brands.add(brand);
  }
  row.style.scrollBehavior = "auto";
  const active = [...row.querySelectorAll("a")].find(
    (e) =>
      getComputedStyle(e).backgroundColor === "rgb(11, 92, 255)" ||
      e.getAttribute("aria-current") ||
      e.dataset.active !== undefined,
  );
  return {
    rows: dom.measure(dom.rows().slice(0, 12)),
    chips: {
      ...dom.box(row),
      full: row.scrollWidth,
      active: dom.box(active).x + dom.box(active).width / 2 + row.scrollLeft - dom.box(row).x,
    },
  };
};

const SCREENS = {
  "list-1kg": { path: "?cat=creatine&stock=1", height: 1200, read: [landed, listed] },
  "list-250g": { path: "?cat=creatine&stock=1&amount=250", height: 1200, read: [listed] },
  shops: {
    path: "p/applied-nutrition-critical-whey-2kg?amount=2000&flavour=chocolate-hazelnut",
    height: 1500,
    read: [
      () => {
        const { dom } = window;
        const rows = dom
          .rows()
          .filter((e) => /In stock/.test(e.textContent) && dom.leaves(e, dom.big).length);
        if (rows.length !== 5)
          throw new Error(`the words say five shops, the page has ${rows.length} in stock`);
        const photo = [...document.querySelectorAll("main img")].find(
          (e) => e.getBoundingClientRect().width > 100,
        );
        return {
          from: dom.box(photo).y - 14,
          photo: dom.box(photo),
          table: dom.box(rows[0]).y,
          names: rows.map((row) => dom.leaves(row, (t) => t.length > 0)[0].textContent.trim()),
          targets: rows.map((row) => dom.target(row, dom.leaves(row, dom.big)[0])),
        };
      },
    ],
  },
  "pre-workout": { path: "?cat=pre-workout&stock=1", height: 2600, read: [category] },
  vitamins: { path: "?cat=vitamins&stock=1", height: 2600, read: [category] },
  snacks: { path: "?cat=bars-snacks&stock=1", height: 2600, read: [category] },
  drinks: { path: "?cat=drinks&stock=1", height: 2600, read: [category] },
  all: { path: "?cat=all&stock=1", height: 2600, read: [category] },
};

const screens = {};

/** A photo that is still loading would cost its row. */
const loaded = (page) =>
  page.waitForFunction(
    () =>
      [...document.querySelectorAll("main tr img")].every((e) => {
        const { top, bottom, height } = e.getBoundingClientRect();
        return e.complete || !height || bottom < 0 || top > innerHeight;
      }),
    null,
    { timeout: 15000 },
  );

/** Opens the full list at one place and picks the rows to capture there. */
const stretch = async (url, place) => {
  const at = await context.newPage();
  await at.setViewportSize({ width: 432, height: 2600 });
  await at.goto(url);
  await at.waitForTimeout(3000);
  // The page changes height as the site measures new rows, so the first scroll falls short.
  for (let go = 0; go < 3; go++) {
    await at.evaluate((share) => {
      scrollTo(0, share * (document.documentElement.scrollHeight - innerHeight));
    }, place);
    await at.waitForTimeout(1000);
  }
  await loaded(at);
  // A still copy of the list, since the live one measures itself again and jumps when rows are hidden.
  await at.evaluate(() => {
    const { scrollY } = window;
    const list = document.querySelector("main");
    list.replaceWith(list.cloneNode(true));
    scrollTo(0, scrollY);
  });
  await at.waitForTimeout(500);
  await loaded(at);
  const rows = await at.evaluate(() => {
    const { dom } = window;
    dom.prune();
    return dom.measure(
      dom.rows().filter((e) => dom.box(e).y > 300 && dom.box(e).y < innerHeight - 100),
    );
  });
  return { at, rows: place === 1 ? rows.slice(-STRETCH) : rows.slice(0, STRETCH) };
};

/** Captures rows that sit together, and puts them under the ones the screen already has. */
const addSheet = async (page, name, rows) => {
  const { sheets } = screens[name];
  const last = sheets.at(-1);
  const top = last ? last.y + last.height : rows[0].y;
  const height = rows.at(-1).y + rows.at(-1).height - rows[0].y;
  await page.screenshot({
    path: join(out, `${name}-rows${sheets.length}.png`),
    clip: { x: 0, y: rows[0].y, width: WIDTH, height },
  });
  const placed = rows.map((row) => ({ ...row, y: row.y - rows[0].y + top, sheet: sheets.length }));
  screens[name].rows = last ? [...screens[name].rows, ...placed] : placed;
  sheets.push({ y: top, height });
};

await Promise.all(
  Object.entries(SCREENS).map(async ([name, { path, height, read }]) => {
    const page = await context.newPage();
    if (height > 1700) await page.setViewportSize({ width: 432, height });
    await page.goto(SITE + path);
    await page.waitForTimeout(3500);
    await loaded(page);
    // The video shows no date, since its prices are only right for a while. The post says when they were checked.
    await page.evaluate(() => {
      for (const e of window.dom.leaves(
        document.body,
        (t) => /checked \d/.test(t) && t.length < 60,
      ))
        e.style.visibility = "hidden";
    });
    // Titan Fuel's pictures have a grey ground, which stands out in a row of white ones.
    await page.evaluate(() => {
      for (const e of document.querySelectorAll('main button img[src*="/0940/3911/4077/"]'))
        e.closest("button").style.display = "none";
    });
    const clip = { x: 0, y: 0, width: WIDTH, height };
    const prices = pile.filter(({ lands }) => lands).map(({ price }) => price);
    screens[name] = Object.assign(
      { width: WIDTH, height },
      ...(await Promise.all(read.map((part) => page.evaluate(part, prices)))),
    );
    if (screens[name].chips) {
      const { rows } = screens[name];
      screens[name].sheets = [];
      await addSheet(page, name, rows);
    } else await page.screenshot({ path: join(out, `${name}.png`), clip });
    if (screens[name].chips) {
      const { x, y, width, height: tall, full } = screens[name].chips;
      screens[name].tiles = [];
      for (let at = 0; at < full; at += Math.floor(width) - 20) {
        // The overlap hides the seams.
        screens[name].tiles.push(
          await page.evaluate((left) => {
            const row = document.querySelector("[data-chips]");
            row.scrollLeft = left;
            return row.scrollLeft;
          }, at),
        );
        await page.screenshot({
          path: join(out, `${name}-chips${screens[name].tiles.length - 1}.png`),
          clip: { x, y, width, height: tall },
        });
      }
    }
    if (name === "all") {
      // Each has a page of its own, since hiding rows makes the site's list lose its place.
      const stretches = await Promise.all(STRETCHES.map((place) => stretch(SITE + path, place)));
      for (const { at, rows } of stretches) await addSheet(at, name, rows);
      screens.all.landing = screens.all.rows.findIndex((row) => row.name.startsWith(LANDS_ON));
      if (screens.all.landing < 0)
        throw new Error(
          `no ${LANDS_ON} among ${screens.all.rows
            .slice(-STRETCH)
            .map((row) => row.name)
            .join(" | ")}`,
        );
    }
    if (screens[name].photo) {
      const { photo } = screens[name];
      await page.evaluate(
        ({ x, y, width }) =>
          document
            .elementFromPoint(x + width - 32, y + 28)
            .closest("button")
            .style.setProperty("visibility", "hidden"),
        photo,
      );
      await page.waitForTimeout(400);
      await page.screenshot({ path: join(out, "photo.png"), clip: photo });
    }
    await page.addStyleTag({ content: "[data-price]{visibility:hidden!important}" });
    if (screens[name].targets) await page.screenshot({ path: join(out, `${name}-bare.png`), clip });
  }),
);
await browser.close();
writeFileSync(
  join(import.meta.dirname, "../src/data/screens.json"),
  JSON.stringify(screens, null, 1),
);
for (const [name, { from, targets, rows, tabs }] of Object.entries(screens))
  console.log(
    name,
    "from",
    from,
    targets
      ?.map(
        ({ price, packs }) =>
          `${price.text} (${price.size}px ${price.weight} ${price.stretch}%, ${packs?.text})`,
      )
      .join(", ") ?? "",
    tabs?.map(({ text }) => text).join(" ") ?? "",
    rows
      ?.map(({ key, name: product }) => product ?? key.split("/").at(-1))
      .join(", ")
      .slice(-900) ?? "",
  );
