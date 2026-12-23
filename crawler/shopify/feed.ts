import * as z from "zod";

import type { PacedBrowser } from "../browser.ts";

const PAGE_SIZE = 250;
const MAX_PAGES = 20;

const FeedPageSchema = z.object({ products: z.array(z.unknown()) });

const ShopifyVariantSchema = z.object({
  /** The variant's value for the product's first option, ex. a flavour. */
  option1: z.string().nullable(),
  option2: z.string().nullable(),
  option3: z.string().nullable(),
  /** In euro with decimals, ex. "24.99". */
  price: z.string(),
  /** The "was" price. Some shops leave "0.00" here. */
  compare_at_price: z.string().nullable(),
  available: z.boolean(),
  featured_image: z.object({ src: z.url() }).nullable(),
});

/** The fields of a `/products.json` product that the crawler reads. */
export const ShopifyProductSchema = z.object({
  title: z.string(),
  handle: z.string().min(1),
  vendor: z.string(),
  product_type: z.string(),
  /** The description, read only for a pack size the title leaves out. */
  body_html: z.string().nullish(),
  tags: z.array(z.string()),
  variants: z.array(ShopifyVariantSchema).min(1),
  images: z.array(z.object({ src: z.url() })),
  options: z.array(z.object({ name: z.string() })),
});

export type ShopifyVariant = z.infer<typeof ShopifyVariantSchema>;
export type ShopifyProduct = z.infer<typeof ShopifyProductSchema>;

/** Reads a Shopify shop's whole public product feed, one page per request. */
export async function fetchShopifyFeed(browser: PacedBrowser, domain: string): Promise<unknown[]> {
  const products: unknown[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `https://${domain}/products.json?limit=${PAGE_SIZE}&page=${page}`;
    const feedPage = FeedPageSchema.parse(await browser.getJson(url));
    products.push(...feedPage.products);
    if (feedPage.products.length < PAGE_SIZE) return products;
  }
  throw new Error(`${domain} has more than ${MAX_PAGES} feed pages`);
}
