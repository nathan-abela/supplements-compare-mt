import type { Shop } from "../../src/lib/model/shops.ts";
import { brandInText } from "../brand-in-text.ts";
import { assemble, tidyBrand } from "../offer-parts.ts";
import type { NormaliseResult, Sellable } from "../offer-parts.ts";
import { specSizes } from "../size-hint.ts";
import { classify } from "./rules.ts";
import { ShopifyProductSchema } from "./feed.ts";
import type { ShopifyProduct, ShopifyVariant } from "./feed.ts";

/**
 * Option names that pick a flavour or a look and not a pack. "Title" is Shopify's
 * name for a product without options.
 */
const FLAVOUR_OPTION = /flavou?r|taste|colou?r|character|scent|^title$/i;
const NO_OPTION = "Default Title";

function toCents(price: string): number {
  return Math.round(Number(price) * 100);
}

function optionValues(variant: ShopifyVariant): (string | null)[] {
  return [variant.option1, variant.option2, variant.option3];
}

/**
 * True for the option at this position when its name says it picks a flavour,
 * or when the shop named it after one of its own values, ex. "cola".
 */
function isFlavourOption(product: ShopifyProduct, index: number): boolean {
  const name = product.options[index]?.name ?? "";
  if (FLAVOUR_OPTION.test(name)) return true;
  return product.variants.some(
    (variant) => optionValues(variant)[index]?.toLowerCase() === name.toLowerCase(),
  );
}

/** The option values that tell one variant's pack apart, ex. "100 Veg Capsules". */
function packLabel(product: ShopifyProduct, variant: ShopifyVariant): string {
  return optionValues(variant)
    .filter((value, index) => value && !isFlavourOption(product, index))
    .join(" ");
}

function flavourName(product: ShopifyProduct, variant: ShopifyVariant): string {
  return optionValues(variant)
    .filter((value, index) => value && isFlavourOption(product, index))
    .filter((value) => value !== NO_OPTION)
    .join(" / ");
}

/** The pack every variant shares, ex. "2500 Grams", which a product with one pack keeps out of its title. */
function lonePackLabel(product: ShopifyProduct): string | null {
  const labels = new Set(product.variants.map((variant) => packLabel(product, variant)));
  const [label] = labels;
  return labels.size === 1 && label ? label : null;
}

/**
 * A pack label is only used when the product has more than one, so a lone
 * option such as Protein Malta's "GS" stays out of ids and titles.
 */
function toSellables(product: ShopifyProduct): Sellable[] {
  const labels = new Set(product.variants.map((variant) => packLabel(product, variant)));
  return product.variants.map((variant) => ({
    label: labels.size > 1 ? packLabel(product, variant) : "",
    flavour: flavourName(product, variant),
    priceCents: toCents(variant.price),
    compareAtCents: variant.compare_at_price ? toCents(variant.compare_at_price) : null,
    inStock: variant.available,
    imageUrl: variant.featured_image?.src ?? null,
  }));
}

/** Turns one Shopify shop's raw product feed into offers and bundles. */
export function normaliseShopify(
  shop: Shop,
  rawProducts: unknown[],
  checkedAt: string,
): NormaliseResult {
  const products = rawProducts.map((raw) => {
    const product = ShopifyProductSchema.parse(raw);
    return {
      listing: {
        key: product.handle,
        url: `https://${shop.domain}/products/${product.handle}`,
        title: product.title,
        brand:
          tidyBrand(product.vendor, shop.name) ??
          brandInText(shop.id, [product.title, product.body_html ?? ""]),
        imageUrl: product.images[0]?.src ?? null,
        sizeHint: specSizes(product.body_html, product.title) ?? lonePackLabel(product),
      },
      rule: classify(shop.id, product),
      sellables: toSellables(product),
    };
  });
  return assemble(shop, checkedAt, products);
}
