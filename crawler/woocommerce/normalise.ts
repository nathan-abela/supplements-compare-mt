import { parsePackSize } from "../../src/lib/model/pack-size.ts";
import type { Shop } from "../../src/lib/model/shops.ts";
import { brandInText } from "../brand-in-text.ts";
import { assemble, tidyBrand } from "../offer-parts.ts";
import type { NormaliseResult, Sellable } from "../offer-parts.ts";
import { monodoseSize, specSizes } from "../size-hint.ts";
import { classifyWoo } from "./rules.ts";
import type { WooLabels } from "./rules.ts";
import { WooItemSchema } from "./feed.ts";
import type { WooItem } from "./feed.ts";

const NAMED_ENTITIES: Record<string, string> = { amp: "&", quot: '"', lt: "<", gt: ">", nbsp: " " };
const FLAVOUR_ATTRIBUTE = /flavou?r|taste|colou?r/i;
/** An option value that names a pack: anything with a number, or a single item. */
const PACK_VALUE = /\d|^(?:individual|single)/i;
/** Malta Elite Supps files each brand as a category under "brands". */
const BRAND_PATH = /^brands\/[^/]+$/;

/** The Store API returns names with HTML entities, ex. "&#8211;" for a dash. */
function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/g, (match, name: string) => NAMED_ENTITIES[name] ?? match);
}

/** "(Copy)" is what WooCommerce adds to a duplicated product the shop never renamed. */
function tidyTitle(name: string): string {
  return decodeEntities(name)
    .replace(/\s*\(copy\)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The nested path of a category taken from its link, ex. "protein/whey-protein-powders". */
function categoryPath(link: string): string {
  return new URL(link).pathname.replace(/^\/product-category\//, "").replace(/\/$/, "");
}

/** Woo prices come as integers in the currency's minor unit, which is cents for euro. */
function toCents(amount: string, minorUnit: number): number {
  return Math.round(Number(amount) * 10 ** (2 - minorUnit));
}

/**
 * The price a shopper sees, or null when none or a range is displayed. A
 * discount plugin changes this text and leaves the feed's price fields alone:
 * Malta Elite Supps takes 10% off nearly every product this way.
 */
function displayedCents(html: string): number | null {
  const current = /<ins\b[^>]*>(.*?)<\/ins>/s.exec(html)?.[1] ?? html;
  const text = current
    .replace(/<span class="screen-reader-text">.*?<\/span>/gs, " ")
    .replace(/<[^>]+>|&#?\w+;/g, " ");
  const amounts = text.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  const [amount] = amounts;
  return amounts.length === 1 && amount ? Math.round(Number(amount.replace(/,/g, "")) * 100) : null;
}

/** Splits "Flavour: Cola, Size: 500g" by the option names the product declares. */
function variationValues(variation: string, names: string[]): Map<string, string> {
  const found = names
    .map((name) => ({ name, at: variation.indexOf(`${name}: `) }))
    .filter((entry) => entry.at >= 0)
    .sort((a, b) => a.at - b.at);
  return new Map(
    found.map((entry, index) => {
      const end = found[index + 1]?.at ?? variation.length;
      const value = variation.slice(entry.at + entry.name.length + 2, end);
      return [entry.name, value.replace(/,\s*$/, "").trim()];
    }),
  );
}

/** Options whose values name a pack, ex. "Box of 12" or "500g", and not a flavour. */
function packOptions(options: Map<string, string>[]): Set<string> {
  const names = new Set<string>();
  for (const [name, value] of options.flatMap((values) => [...values])) {
    if (!FLAVOUR_ATTRIBUTE.test(name) && PACK_VALUE.test(value)) names.add(name);
  }
  return names;
}

/** The width an enlarged picture needs, and the widest file worth asking a shop's server for, in pixels. */
const LARGER_COPY = { wanted: 560, limit: 800 };

/**
 * The larger copy the shop made of a picture, as `images.ts` reads it: "#600x600"
 * from the name of the copy, "#500" for an original no wider than that, or
 * nothing when there is only the small copy or a full-size file.
 */
function largerCopy(thumbnail: string, srcset: string): string {
  const [size] = /-\d+x\d+\.\w+$/.exec(thumbnail) ?? [];
  if (!size) return "";
  const base = thumbnail.slice(0, -size.length);
  const extension = size.slice(size.lastIndexOf("."));
  const copies = srcset
    .split(", ")
    .map((entry) => entry.trim().split(" "))
    .map(([url = "", width = ""]) => ({ url, width: Number.parseInt(width, 10) }))
    .filter(({ url, width }) => {
      const isSamePicture = url.startsWith(base) && url.endsWith(extension);
      return isSamePicture && width > 300 && width <= LARGER_COPY.limit;
    })
    .map(({ url, width }) => ({ name: url.slice(base.length, -extension.length), width }))
    .filter(({ name }) => /^(?:-\d+x\d+)?$/.test(name))
    .sort((a, b) => a.width - b.width);
  const copy = copies.find(({ width }) => width >= LARGER_COPY.wanted) ?? copies.at(-1);
  return copy ? `#${copy.name.slice(1) || copy.width}` : "";
}

/**
 * The small copy of an item's first picture, with a note of the larger one, or
 * null without a picture. These files sit on the shop's own server, so the site
 * never asks it for the full-size one. A picture that was small to begin with
 * is its own small copy.
 */
function pictureOf(item: WooItem): string | null {
  const [image] = item.images;
  if (!image?.thumbnail) return null;
  return image.thumbnail + largerCopy(image.thumbnail, image.srcset ?? "");
}

/**
 * The regular price counts as an old price only when the shop reduced this
 * product. A discount on the whole shop is simply what everything costs there.
 */
function toSellable(item: WooItem, label = "", flavour = ""): Sellable {
  const { price, regular_price: regularPrice, currency_minor_unit: minorUnit } = item.prices;
  return {
    label,
    flavour,
    priceCents: displayedCents(item.price_html ?? "") ?? toCents(price, minorUnit),
    compareAtCents: price === regularPrice ? null : toCents(regularPrice, minorUnit),
    inStock: item.is_in_stock,
    imageUrl: pictureOf(item),
  };
}

/**
 * Pack options that hold one value for the whole product and state another
 * size than the title does. The title is trusted and these are left unread,
 * since a shop may leave a placeholder there, ex. "0,92 kg" on a tub the title
 * calls "60 caps".
 */
function placeholderOptions(
  options: Map<string, string>[],
  packNames: Set<string>,
  title: string,
): Set<string> {
  const stated = parsePackSize(title)?.size;
  if (!stated) return new Set();
  return new Set(
    [...packNames].filter((name) => {
      const values = new Set(options.map((option) => option.get(name)));
      const [value] = values;
      const size = value ? parsePackSize(value)?.size : undefined;
      return (
        values.size === 1 &&
        size !== undefined &&
        (size.family !== stated.family || size.amount !== stated.amount)
      );
    }),
  );
}

function toSellables(product: WooItem, variations: WooItem[]): Sellable[] {
  if (variations.length === 0) return [toSellable(product)];
  const names = product.attributes
    .filter((attribute) => attribute.has_variations)
    .map((attribute) => decodeEntities(attribute.name));
  const options = variations.map((item) => variationValues(decodeEntities(item.variation), names));
  const packNames = packOptions(options);
  const unread = placeholderOptions(options, packNames, tidyTitle(product.name));
  return variations.map((item, index) => {
    const values = [...(options[index] ?? [])].filter(([name]) => !unread.has(name));
    const pick = (isPack: boolean): string =>
      values
        .filter(([name]) => packNames.has(name) === isPack)
        .map(([, value]) => value)
        .join(" ");
    return toSellable(item, pick(true), pick(false));
  });
}

function labelsOf(product: WooItem): WooLabels {
  return {
    title: tidyTitle(product.name),
    names: product.categories.map((category) => decodeEntities(category.name).toLowerCase()),
    paths: product.categories.map((category) => categoryPath(category.link)),
  };
}

/**
 * The brand comes from Woo's own brand field, from a category filed under
 * "brands", or from the words of a shop that has neither. Its category names,
 * ex. "Scitec Essentials", are read last, since they hold other brands too.
 */
function brandOf(product: WooItem, shop: Shop): string | null {
  const category = product.categories.find((entry) => BRAND_PATH.test(categoryPath(entry.link)));
  const name = product.brands?.[0]?.name ?? category?.name;
  if (name) return tidyBrand(decodeEntities(name), shop.name);
  const description = `${product.short_description ?? ""} ${product.description ?? ""}`;
  const categories = product.categories.map((entry) => decodeEntities(entry.name)).join(" ");
  return brandInText(shop.id, [tidyTitle(product.name), description, categories]);
}

/** Turns one WooCommerce shop's raw product list into offers and bundles. */
export function normaliseWoo(shop: Shop, rawItems: unknown[], checkedAt: string): NormaliseResult {
  const items = rawItems.map((raw) => WooItemSchema.parse(raw));
  const variations = Map.groupBy(
    items.filter((item) => item.type === "variation"),
    (item) => item.parent,
  );
  const products = items
    .filter((item) => item.type !== "variation")
    .map((product) => ({
      listing: {
        key: product.slug,
        url: product.permalink,
        title: tidyTitle(product.name),
        brand: brandOf(product, shop),
        imageUrl: pictureOf(product),
        sizeHint: specSizes(product.description, tidyTitle(product.name)),
        itemHint: monodoseSize(product.description),
      },
      rule: classifyWoo(shop.id, labelsOf(product)),
      sellables: toSellables(product, variations.get(product.id) ?? []),
    }));
  return assemble(shop, checkedAt, products);
}
