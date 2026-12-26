import type { Shop } from "../../src/lib/model/shops.ts";
import { assemble, tidyBrand } from "../offer-parts.ts";
import type { NormaliseResult } from "../offer-parts.ts";
import { OpenCartProductSchema, OUT_OF_STOCK } from "./feed.ts";
import type { OpenCartProduct } from "./feed.ts";
import { brandName, classifyOpenCart, productName } from "./rules.ts";

/** Splits "Dymatize > Super Mass Gainer 2943g Vanilla" at the shop's own separator. */
function splitName(name: string): { brand: string | null; product: string } {
  const at = name.indexOf(">");
  if (at < 0) return { brand: null, product: name.trim() };
  return { brand: name.slice(0, at).trim() || null, product: name.slice(at + 1).trim() };
}

/** A size as the shop writes it, ex. "(2.17kg)", "330ml", "908 Grams" or "(30 servings)". */
const SIZE =
  /\(?(?<![\w.])\d+(?:[.,]\d+)?\s?(?:kg|g|gr|grams?|ml|l|lbs?|servings?|srv|caps(?:ules)?|v-?caps|tabs?|tablets|softgels|gummies|pcs)\b\)?/gi;
/** A remark in brackets after the flavour, ex. "(New Larger Size)". */
const REMARK = /\([^)]*\)/g;
/** What follows a size without being a flavour, ex. a dose, "Bag" or "Protein Shake RTD". */
const NOT_A_FLAVOUR = /\d|\b(?:bag|bottles?|proteino?|carbs|sachet|oil|bar)\b|goldnutrition/i;

/**
 * Splits a product from its flavour. The shop lists each flavour on its own
 * and writes it after the size, ex. "Elite 100% Whey (2.17kg) Rich Chocolate",
 * so no list of flavour words is needed to tell the two apart.
 */
function splitFlavour(product: string): { title: string; flavour: string } {
  const size = [...product.matchAll(SIZE)].at(-1);
  if (!size) return { title: product, flavour: "" };
  const end = size.index + size[0].length;
  const flavour = product
    .slice(end)
    .replace(REMARK, " ")
    .replace(/^[\s,–-]+|[\s,–-]+$/g, "")
    .replace(/\s+/g, " ");
  if (!flavour || NOT_A_FLAVOUR.test(flavour)) return { title: product, flavour: "" };
  return { title: product.slice(0, end), flavour };
}

function toCents(euro: number): number {
  return Math.round(euro * 100);
}

/** What the shop shows for a product without a picture. */
const PLACEHOLDER_PICTURE = /\/no-image-[^/]*$/;

/** Any wording but "Out of Stock" can be bought, ex. "Only 1 Left!". */
function isInStock({ availability }: OpenCartProduct): boolean {
  return !OUT_OF_STOCK.test(availability);
}

/** Handles the shop gave to two products by mistake, each with the lower product number. */
function sharedHandles(items: OpenCartProduct[]): Map<string, number> {
  const shared = new Map<string, number>();
  for (const [handle, group] of Map.groupBy(items, (item) => item.handle)) {
    if (handle && group.length > 1) shared.set(handle, Math.min(...group.map(({ id }) => +id)));
  }
  return shared;
}

/**
 * The key and link of a product. A shared handle stays with the older product,
 * and the link then names the product by number, since the address opens only
 * one of the two. So does the link of a product without a handle.
 */
function addressOf(
  { id, handle }: OpenCartProduct,
  shop: Shop,
  shared: Map<string, number>,
): { key: string; url: string } {
  const site = `https://www.${shop.domain}`;
  const byNumber = `${site}/index.php?route=product/product&product_id=${id}`;
  if (!handle) return { key: `product-${id}`, url: byNumber };
  const older = shared.get(handle);
  if (older === undefined) return { key: handle, url: `${site}/${handle}` };
  return { key: older === Number(id) ? handle : `${handle}-${id}`, url: byNumber };
}

/**
 * Turns the listings of an OpenCart shop into offers. Each flavour is its own
 * listing there, so each one becomes its own offer, titled without its flavour.
 */
export function normaliseOpenCart(
  shop: Shop,
  rawItems: unknown[],
  checkedAt: string,
): NormaliseResult {
  const items = rawItems.map((raw) => OpenCartProductSchema.parse(raw));
  const shared = sharedHandles(items);
  const products = items.map((item) => {
    const { brand: label, product: named } = splitName(item.name);
    const brand = label ? brandName(label) : null;
    const { title: product, flavour } = splitFlavour(productName(named));
    return {
      listing: {
        ...addressOf(item, shop, shared),
        title: brand ? `${brand} ${product}` : product,
        brand: brand ? tidyBrand(brand, shop.name) : null,
        imageUrl: PLACEHOLDER_PICTURE.test(item.imageUrl ?? "") ? null : item.imageUrl,
      },
      rule: classifyOpenCart(item.categories, item.name),
      sellables:
        item.price === null
          ? []
          : [
              {
                label: "",
                flavour,
                priceCents: toCents(item.price),
                compareAtCents: item.oldPrice === null ? null : toCents(item.oldPrice),
                inStock: isInStock(item),
                imageUrl: null,
              },
            ],
    };
  });
  return assemble(shop, checkedAt, products);
}
