/**
 * Writes `public/og.png`, the picture shown when a link to the site is shared.
 *
 *     node brand/og-image.ts
 *
 * Needs Google Chrome and `pnpm install`, because the text is set in the site's own Archivo file.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { chromium } from "playwright-core";

import { formatEuro } from "../src/lib/money.ts";
import { OG_IMAGE } from "../src/lib/site.ts";
import { PACKS } from "./packs.ts";

const ROOT = join(import.meta.dirname, "..");
const FONT = join(
  ROOT,
  "node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
);

/**
 * What 1kg cost on 23 Dec 2026, in cents: the cheapest protein in stock, then well-known products of other types. In
 * order: XXL Perfect Milk Protein, Scitec Radical Whey, Leap Pea Protein and Applied Nutrition Diet Whey. Each pack
 * is drawn in the shape and colours of the real one.
 */
const ROWS = [
  { name: "Milk protein", pack: PACKS.milkProtein, cents: 2699 },
  { name: "Whey protein", pack: PACKS.whey, cents: 2850 },
  { name: "Pea protein", pack: PACKS.peaProtein, cents: 2975 },
  { name: "Diet whey", pack: PACKS.dietWhey, cents: 3600 },
];
const PACK_HEIGHT = 102;

const LIST = ROWS.map(
  ({ name, pack, cents }, index) => `
    <li>
      <div class="pack">${pack(PACK_HEIGHT)}</div>
      <div>
        <p class="name">${name}</p>
        <p class="size">1kg${index === 0 ? '<span class="lowest">Lowest for 1kg</span>' : ""}</p>
      </div>
      <span class="cost">${formatEuro(cents)}</span>
    </li>`,
).join("");

const AMOUNTS = ["250g", "500g", "1kg", "2kg"]
  .map((amount) => `<span${amount === "1kg" ? ' class="chosen"' : ""}>${amount}</span>`)
  .join("");

const HTML = `<!doctype html>
<style>
  @font-face {
    font-family: Archivo;
    src: url(data:font/woff2;base64,${readFileSync(FONT, "base64")});
    font-weight: 100 900;
    font-stretch: 62% 125%;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    position: relative;
    width: ${OG_IMAGE.width}px;
    height: ${OG_IMAGE.height}px;
    overflow: hidden;
    background: #0b5cff;
    color: #fff;
    font-family: Archivo;
  }
  .wordmark { position: absolute; top: 52px; left: 60px; font-size: 32px; font-weight: 700; font-stretch: 88%; }
  .wordmark span { font-weight: 400; }
  h1 {
    position: absolute; bottom: 52px; left: 60px;
    font-size: 66px; line-height: 68px; font-weight: 700; font-stretch: 90%;
  }
  .card {
    position: absolute; top: 64px; left: 540px; width: 760px; height: 640px; padding: 26px 0 0 28px;
    border-radius: 20px; background: #fff; color: #0f1115; box-shadow: 0 24px 60px rgb(0 15 80 / 0.45);
  }
  header { display: flex; align-items: center; justify-content: space-between; padding: 0 128px 20px 0; border-bottom: 2px solid #e5e7eb; }
  h2 { font-size: 34px; font-weight: 700; font-stretch: 90%; }
  .amounts { display: flex; padding: 5px; border-radius: 10px; background: #f3f4f6; color: #5b616e; font-size: 23px; }
  .amounts span { padding: 7px 18px; }
  .amounts .chosen { border-radius: 7px; background: #fff; color: #0f1115; font-weight: 700; }
  ul { list-style: none; }
  li { display: flex; align-items: center; gap: 22px; height: 122px; padding-right: 128px; border-bottom: 2px solid #e5e7eb; }
  .pack { display: flex; justify-content: center; width: 84px; }
  .name { font-size: 29px; font-weight: 600; }
  .size { display: flex; align-items: center; gap: 10px; color: #5b616e; font-size: 22px; }
  .lowest { padding: 2px 9px; border-radius: 5px; background: #e3f6ea; color: #0a7a3d; font-size: 20px; font-weight: 600; }
  .cost {
    display: flex; align-items: center; justify-content: center; width: 200px; height: 84px; margin-left: auto;
    border-radius: 10px; background: #f3f4f6; font-size: 46px; font-weight: 800; font-stretch: 80%;
  }
</style>
<p class="wordmark">Supplement Prices <span>Malta</span></p>
<h1>Compare<br />supplement<br />prices across<br />Maltese shops</h1>
<section class="card">
  <header><h2>Protein</h2><div class="amounts">${AMOUNTS}</div></header>
  <ul>${LIST}</ul>
</section>`;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({
  viewport: { width: OG_IMAGE.width, height: OG_IMAGE.height },
});
await page.setContent(HTML);
await page.evaluate(() => document.fonts.ready.then(() => undefined));
await page.screenshot({ path: join(ROOT, "public", OG_IMAGE.file) });
await browser.close();
