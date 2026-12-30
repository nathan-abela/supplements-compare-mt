import * as z from "zod";

import type { PacedBrowser } from "../browser.ts";
import type { Checkpoint } from "../raw-store.ts";

/**
 * The shop's top categories. Each lists the products of its subcategories too.
 * Brands are left out, since they list the same products again.
 */
const CATEGORIES = [
  "protein",
  "supplements",
  "vitamins_health",
  "weight_management",
  "drinks",
  "food",
  "accessories",
];
/** Far more pages than any category has, so a misread page count cannot run on. */
const MAX_PAGES_PER_CATEGORY = 20;
/**
 * Every reduced product, whether or not the shop filed it under a category.
 * New products often have none. Nearly everything in the shop is reduced.
 */
const SPECIALS = "index.php?route=product/special";
/**
 * Stops a misread listing from running on. The listing has about 90 pages,
 * most of them out of stock, and reading ends at the first product without
 * stock. The first crawl needed 30 pages, so this leaves room for half as much again.
 */
const MAX_SPECIALS_PAGES = 45;
/** Listings put what can be bought first, so the rest of a listing is out of stock too. */
export const OUT_OF_STOCK = /out of stock/i;

const PRODUCT_START = /<div class="product-layout[^"]*">/;
const HEADING = /<h4><a href="([^"]+)">([\s\S]*?)<\/a><\/h4>/;
const EXCERPT = /<\/h4>\s*<p>([\s\S]*?)<\/p>/;
const PRICE_BLOCK = /<p class="price">([\s\S]*?)<\/p>/;
const PICTURE = /<div class="image">[\s\S]*?<img src="([^"]+)"/;
const AVAILABILITY = /Availability:\s*([^<]*)/;
const PRODUCT_ID = /wishlist\.add\('(\d+)'/;
const TOTALS = /Showing \d+ to \d+ of (\d+) \((\d+) Pages?\)/;
const EURO = String.raw`(\d[\d,]*\.\d{2})\s*€`;

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&gt;": ">",
  "&lt;": "<",
  "&quot;": '"',
  "&#39;": "'",
  "&#039;": "'",
  "&nbsp;": " ",
};

const ListedProductSchema = z.object({
  /** OpenCart's own number for the product. */
  id: z.string().min(1),
  /**
   * The product's address without the category, as the shop writes it. It can
   * hold a slash or brackets. Null when the shop gave the product none.
   */
  handle: z.string().min(1).nullable(),
  /** As the shop writes it, ex. "Dymatize > Super Mass Gainer 2943g Vanilla". */
  name: z.string().min(1),
  /** The first hundred or so characters of the description. */
  excerpt: z.string(),
  /** What the customer pays in euro. Null when the listing shows no price. */
  price: z.number().nullable(),
  /** The crossed-out price in euro. */
  oldPrice: z.number().nullable(),
  /** The shop's wording, ex. "In Stock", "Only 1 Left!" or "Out of Stock". */
  availability: z.string().min(1),
  /** A copy the shop already resized to 228 by 228 pixels. */
  imageUrl: z.url().nullable(),
});

export const OpenCartProductSchema = ListedProductSchema.extend({
  /** Every top category that lists the product. Empty for one found among the reduced products only. */
  categories: z.array(z.string()),
});

const ListingPageSchema = z.object({
  /** How many products the category holds over all its pages. */
  total: z.number(),
  pages: z.int().positive(),
  products: z.array(ListedProductSchema).min(1),
});

type ListedProduct = z.infer<typeof ListedProductSchema>;
type ListingPage = z.infer<typeof ListingPageSchema>;
export type OpenCartProduct = z.infer<typeof OpenCartProductSchema>;

function decode(html: string): string {
  return html.replace(/&(?:amp|gt|lt|quot|nbsp|#0?39);/g, (entity) => ENTITIES[entity] ?? entity);
}

function textOf(html: string | undefined): string {
  return decode(html ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function euro(text: string, pattern: string): number | null {
  const amount = new RegExp(pattern + EURO).exec(text)?.[1];
  return amount ? Number(amount.replaceAll(",", "")) : null;
}

/** Null for an address that names the product by number, ex. "/drinks?product_id=4755". */
function handleOf(href: string, listing: string): string | null {
  const { pathname, searchParams } = new URL(decode(href));
  if (searchParams.has("product_id")) return null;
  const path = pathname.slice(1);
  return path.startsWith(`${listing}/`) ? path.slice(listing.length + 1) : path;
}

function readProduct(html: string, listing: string): unknown {
  const [, href = "", name] = HEADING.exec(html) ?? [];
  const price = PRICE_BLOCK.exec(html)?.[1]?.replace(/<!--[\s\S]*?-->/g, "") ?? "";
  const imageUrl = PICTURE.exec(html)?.[1];
  return {
    id: PRODUCT_ID.exec(html)?.[1],
    handle: href ? handleOf(href, listing) : "",
    name: textOf(name),
    excerpt: textOf(EXCERPT.exec(html)?.[1]),
    price: euro(price, 'class="price-new">(?:Price:)?\\s*') ?? euro(price, "</b>\\s*"),
    oldPrice: euro(price, 'class="price-old">'),
    availability: textOf(AVAILABILITY.exec(html)?.[1]),
    imageUrl: imageUrl ? decode(imageUrl) : null,
  };
}

/**
 * Reads one page of a listing. Throws when the page is not a listing, ex. a
 * challenge, so a crawl stops there instead of saving gaps.
 *
 * @param listing The listing's address, which its product links start with, ex. "protein".
 */
export function extractListingPage(html: string, listing: string): ListingPage {
  const totals = TOTALS.exec(html);
  const products = html.split(PRODUCT_START).slice(1);
  return ListingPageSchema.parse({
    total: Number(totals?.[1]),
    pages: Number(totals?.[2]),
    products: products.map((product) => readProduct(product, listing)),
  });
}

/**
 * Reads an OpenCart shop. It has no product feed, but its listings state
 * everything an offer needs, so no product page is loaded. It reads every
 * category in full, then the reduced products that are in stock. The first
 * page that fails or does not read as a listing stops the crawl.
 */
export async function fetchOpenCartFeed(
  browser: PacedBrowser,
  domain: string,
  checkpoint: Checkpoint,
): Promise<unknown[]> {
  const found = new Map<string, OpenCartProduct>();

  async function readPage(listing: string, page: number, pages?: number): Promise<ListingPage> {
    const separator = listing.includes("?") ? "&" : "?";
    const url = `https://www.${domain}/${listing}${page > 1 ? `${separator}page=${page}` : ""}`;
    const saved = checkpoint.get(url);
    if (saved !== undefined) return ListingPageSchema.parse(saved);
    const progress = `page ${page}${pages ? `/${pages}` : ""}`;
    const read = extractListingPage(await browser.getText(url, progress), listing);
    await checkpoint.set(url, read);
    return read;
  }

  function add(products: ListedProduct[], categories: string[]): void {
    for (const product of products) {
      const earlier = found.get(product.id);
      const merged = new Set([...(earlier?.categories ?? []), ...categories]);
      found.set(product.id, { ...(earlier ?? product), categories: [...merged] });
    }
  }

  for (const category of CATEGORIES) {
    const first = await readPage(category, 1);
    if (first.pages > MAX_PAGES_PER_CATEGORY) {
      throw new Error(`${domain} lists ${first.pages} pages in ${category}, more than expected`);
    }
    add(first.products, [category]);
    for (let page = 2; page <= first.pages; page++) {
      add((await readPage(category, page, first.pages)).products, [category]);
    }
  }

  for (let page = 1; page <= MAX_SPECIALS_PAGES; page++) {
    const { products, pages } = await readPage(SPECIALS, page);
    add(products, []);
    if (page >= pages || products.some((product) => OUT_OF_STOCK.test(product.availability))) {
      return [...found.values()];
    }
  }
  console.warn(
    `${domain} has more than ${MAX_SPECIALS_PAGES} pages in stock, the rest is not read`,
  );
  return [...found.values()];
}
