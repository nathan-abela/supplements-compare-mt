import * as z from "zod";

import type { PacedBrowser } from "../browser.ts";

const PAGE_SIZE = 100;
const MAX_PAGES = 30;

const FeedPageSchema = z.array(z.unknown());
const TypedSchema = z.object({ type: z.string() });

export const WooItemSchema = z.object({
  id: z.number(),
  /** The product a variation belongs to, 0 for products. */
  parent: z.number(),
  type: z.string(),
  name: z.string(),
  slug: z.string().min(1),
  /** A variation's own options as text, ex. "Flavour: Cola, Size: 500g". */
  variation: z.string(),
  permalink: z.url(),
  /** As HTML, read only for a pack size the name leaves out. */
  description: z.string().nullish(),
  short_description: z.string().nullish(),
  prices: z.object({
    price: z.string(),
    regular_price: z.string(),
    currency_minor_unit: z.number(),
  }),
  /** The price as the shop's pages display it, with the old one struck through. */
  price_html: z.string().nullish(),
  is_in_stock: z.boolean(),
  /**
   * `thumbnail` is the shop's own small copy, 300px in a standard WooCommerce
   * setup. `srcset` lists every copy with its width, the full-size file included.
   */
  images: z.array(
    z.object({ src: z.url(), thumbnail: z.url().optional(), srcset: z.string().optional() }),
  ),
  categories: z.array(z.object({ name: z.string(), link: z.string() })),
  brands: z.array(z.object({ name: z.string() })).optional(),
  attributes: z.array(z.object({ name: z.string(), has_variations: z.boolean() })),
});

export type WooItem = z.infer<typeof WooItemSchema>;

/** Reads every page of one Store API product listing, one page per request. */
export async function fetchWooListing(
  browser: PacedBrowser,
  domain: string,
  filter = "",
): Promise<unknown[]> {
  const items: unknown[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `https://${domain}/wp-json/wc/store/v1/products?${filter}per_page=${PAGE_SIZE}&page=${page}`;
    const feedPage = FeedPageSchema.parse(await browser.getJson(url));
    items.push(...feedPage);
    if (feedPage.length < PAGE_SIZE) return items;
  }
  throw new Error(`${domain} has more than ${MAX_PAGES} feed pages`);
}

/**
 * Reads a WooCommerce shop's public product list. Variations carry their own
 * price and stock and are listed apart, so they are fetched only when needed.
 */
export async function fetchWooFeed(browser: PacedBrowser, domain: string): Promise<unknown[]> {
  const products = await fetchWooListing(browser, domain);
  const hasVariable = products.some((item) => TypedSchema.parse(item).type === "variable");
  if (!hasVariable) return products;
  return [...products, ...(await fetchWooListing(browser, domain, "type=variation&"))];
}
