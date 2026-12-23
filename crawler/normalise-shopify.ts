import type { Shop } from "../src/lib/shops.ts";
import { assemble, tidyBrand } from "./offer-parts.ts";
import type { NormaliseResult, Sellable } from "./offer-parts.ts";
import { classify } from "./shop-rules.ts";
import { ShopifyProductSchema } from "./shopify.ts";
import type { ShopifyProduct, ShopifyVariant } from "./shopify.ts";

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

/** The option values that tell one variant's pack apart, ex. "100 Veg Capsules". */
function packLabel(product: ShopifyProduct, variant: ShopifyVariant): string {
  return optionValues(variant)
    .filter((value, index) => value && !FLAVOUR_OPTION.test(product.options[index]?.name ?? ""))
    .join(" ");
}

function flavourName(product: ShopifyProduct, variant: ShopifyVariant): string {
  return optionValues(variant)
    .filter((value, index) => value && FLAVOUR_OPTION.test(product.options[index]?.name ?? ""))
    .filter((value) => value !== NO_OPTION)
    .join(" / ");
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
        brand: tidyBrand(product.vendor, shop.name),
        imageUrl: product.images[0]?.src ?? null,
      },
      rule: classify(shop.id, product),
      sellables: toSellables(product),
    };
  });
  return assemble(shop, checkedAt, products);
}
