import * as z from "zod";

import type { PacedBrowser } from "../browser.ts";
import { countPages } from "../progress.ts";
import type { Checkpoint } from "../raw-store.ts";

const WARMUP_DATA =
  /<script type="application\/json" id="wix-warmup-data"[^>]*>([\s\S]*?)<\/script>/;
const SITEMAP_URL = /<loc>([^<]+)<\/loc>/g;
/** Several pages failing in a row means the shop is refusing us, so the crawl stops. */
const MAX_FAILURES_IN_A_ROW = 3;

const WixInventorySchema = z.object({ status: z.string() });

export const WixProductSchema = z.object({
  name: z.string(),
  /** The last part of the product page's address. */
  urlPart: z.string().min(1),
  brand: z.string().nullable(),
  /** Wix's rich text as a JSON string, a tree of nodes with text at the leaves. */
  description: z.string().nullish(),
  /** Wix's own label on the product photo, ex. "NEW BUNDLE". */
  ribbon: z.string().nullable(),
  /** The full price in euro, before any discount. */
  price: z.number(),
  /** What the customer pays in euro. Equal to `price` when nothing is reduced. */
  discountedPrice: z.number(),
  isInStock: z.boolean(),
  categories: z.array(z.object({ name: z.string() })),
  media: z.array(z.object({ fullUrl: z.url() })),
  options: z.array(
    z.object({
      title: z.string(),
      selections: z.array(
        z.object({
          id: z.number(),
          value: z.string(),
          /** The pictures the page switches to when this option is picked. */
          linkedMediaItems: z.array(z.object({ fullUrl: z.url() })).nullish(),
        }),
      ),
    }),
  ),
  /** One entry per combination of options that the shop tracks on its own. */
  productItems: z.array(
    z.object({
      price: z.number(),
      /** Despite the name, the reduced price. 0 when the item is not reduced. */
      comparePrice: z.number(),
      /** Ids of the option selections that make up this item. */
      optionsSelections: z.array(z.number()),
      inventory: WixInventorySchema,
    }),
  ),
});

export const WixPageSchema = z.object({
  url: z.url(),
  /** Null when the page carried no product, ex. one removed since the sitemap was built. */
  product: WixProductSchema.nullable(),
});

export type WixProduct = z.infer<typeof WixProductSchema>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Walks Wix's page data for the one object shaped like a store product. */
function findProduct(node: unknown): unknown {
  if (!isRecord(node)) return null;
  if (Array.isArray(node.productItems) && typeof node.urlPart === "string") return node;
  for (const child of Object.values(node)) {
    const found = findProduct(child);
    if (found) return found;
  }
  return null;
}

/**
 * Pulls the product record out of a Wix product page. Wix ships it inside the
 * page as JSON, with every option's price and stock, so no script has to run.
 */
export function extractWixProduct(html: string): unknown {
  const json = WARMUP_DATA.exec(html)?.[1];
  return json ? findProduct(JSON.parse(json)) : null;
}

/**
 * Reads a Wix shop. It has no product feed, so this takes the address of every
 * product from the store sitemap and loads each page, one request per product.
 */
export async function fetchWixFeed(
  browser: PacedBrowser,
  domain: string,
  checkpoint: Checkpoint,
): Promise<unknown[]> {
  const sitemap = await browser.getText(`https://www.${domain}/store-products-sitemap.xml`);
  const urls = [...sitemap.matchAll(SITEMAP_URL)].flatMap((match) => match[1] ?? []);
  if (urls.length === 0) throw new Error(`${domain} lists no products in its sitemap`);

  const saved = urls.filter((url) => checkpoint.get(url) !== undefined);
  const nextPage = countPages(urls.length, saved.length);
  const pages: unknown[] = [];
  let failuresInARow = 0;
  for (const url of urls) {
    const earlier = checkpoint.get(url);
    if (earlier !== undefined) {
      pages.push(earlier);
      continue;
    }
    const html = await browser.getText(url, nextPage()).catch(() => null);
    failuresInARow = html === null ? failuresInARow + 1 : 0;
    if (failuresInARow >= MAX_FAILURES_IN_A_ROW) {
      throw new Error(`${domain} failed ${failuresInARow} pages in a row, stopping`);
    }
    if (html === null) continue;
    const page = { url, product: extractWixProduct(html) };
    await checkpoint.set(url, page);
    pages.push(page);
  }
  return pages;
}
