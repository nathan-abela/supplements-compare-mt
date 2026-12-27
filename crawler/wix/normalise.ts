import type { Shop } from "../../src/lib/model/shops.ts";
import { brandInText } from "../brand-in-text.ts";
import { assemble, tidyBrand } from "../offer-parts.ts";
import { specSizes } from "../size-hint.ts";
import type { NormaliseResult, Sellable } from "../offer-parts.ts";
import { brandCategory, classifyWix } from "./rules.ts";
import { WixPageSchema } from "./feed.ts";
import type { WixProduct } from "./feed.ts";

type WixOption = WixProduct["options"][number];
type WixSelection = WixOption["selections"][number];
type WixItem = WixProduct["productItems"][number];

const FLAVOUR_OPTION = /flavou?r|taste/i;
/** Matches "Size", "Protein Size" and "Product Size". */
const PACK_OPTION = /\bsize$|quantity/i;
/**
 * An upsell that changes the pack, asked as a question with Yes and No, ex.
 * "Supersize to 500g Creatine?". A question without a number offers a free gift.
 */
const SIZE_QUESTION = /\d.*\?$/;
const IN_STOCK = "in_stock";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function textOf(node: unknown): string {
  if (!isRecord(node)) return "";
  if (isRecord(node.textData) && typeof node.textData.text === "string") return node.textData.text;
  return Array.isArray(node.nodes) ? node.nodes.map(textOf).join("") : "";
}

/**
 * The first line of a Wix description. J Supps repeats the product name there
 * and often adds the size its title leaves out, ex. "Ghost Whey Protein (900g - 26 Servings)".
 */
export function firstLine(description: string | null | undefined): string | null {
  if (!description) return null;
  let content: unknown;
  try {
    content = JSON.parse(description);
  } catch {
    return null;
  }
  if (!isRecord(content) || !Array.isArray(content.nodes)) return null;
  return content.nodes.map((node) => textOf(node).trim()).find(Boolean) ?? null;
}

function toCents(euro: number): number {
  return Math.round(euro * 100);
}

/**
 * The part of a pack label one selection adds. A "Yes" to an upsell question is
 * named after the question, since that is where the shop wrote the size.
 */
function packPart(option: WixOption, value: string): string {
  if (FLAVOUR_OPTION.test(option.title)) return "";
  if (PACK_OPTION.test(option.title)) return value;
  if (!SIZE_QUESTION.test(option.title)) return "";
  return /^yes/i.test(value) ? option.title.replace(/\?$/, "") : "";
}

function flavourPart(option: WixOption, value: string): string {
  return FLAVOUR_OPTION.test(option.title) ? value : "";
}

/** The selections an item stands for, each with the option it belongs to. */
function selectionsOf(
  product: WixProduct,
  item: WixItem,
): [option: WixOption, selection: WixSelection][] {
  return product.options.flatMap((option) =>
    option.selections
      .filter((selection) => item.optionsSelections.includes(selection.id))
      .map((selection): [WixOption, WixSelection] => [option, selection]),
  );
}

function join(parts: string[], separator: string): string {
  return parts.filter(Boolean).join(separator);
}

/** The picture linked to the flavour among these selections, if the shop linked one. */
function linkedPicture(selections: [option: WixOption, selection: WixSelection][]): string | null {
  const flavour = selections.find(([option]) => FLAVOUR_OPTION.test(option.title));
  return flavour?.[1].linkedMediaItems?.[0]?.fullUrl ?? null;
}

function itemSellable(
  item: WixItem,
  label: string,
  flavour: string,
  imageUrl: string | null,
): Sellable {
  const isReduced = item.comparePrice > 0 && item.comparePrice < item.price;
  return {
    label,
    flavour,
    priceCents: toCents(isReduced ? item.comparePrice : item.price),
    compareAtCents: isReduced ? toCents(item.price) : null,
    inStock: item.inventory.status === IN_STOCK,
    imageUrl,
  };
}

/**
 * A product whose options the shop does not track one by one has a single
 * item, and its flavours are choices made at the till that share its stock.
 */
function untrackedSellables(product: WixProduct, item: WixItem): Sellable[] {
  const flavours = product.options
    .filter((option) => FLAVOUR_OPTION.test(option.title))
    .flatMap((option) =>
      option.selections.map((selection) =>
        itemSellable(item, "", selection.value, linkedPicture([[option, selection]])),
      ),
    );
  return flavours.length > 0 ? flavours : [itemSellable(item, "", "", null)];
}

/** Items that differ only in a free gift or sample are the same thing to buy. */
function mergeDuplicates(sellables: Sellable[]): Sellable[] {
  const merged = new Map<string, Sellable>();
  for (const sellable of sellables) {
    const key = `${sellable.label}|${sellable.flavour}`;
    const earlier = merged.get(key);
    if (!earlier) {
      merged.set(key, sellable);
    } else if (sellable.inStock && (!earlier.inStock || sellable.priceCents < earlier.priceCents)) {
      merged.set(key, sellable);
    }
  }
  return [...merged.values()];
}

function toSellables(product: WixProduct): Sellable[] {
  const [first] = product.productItems;
  if (!first) return [];
  if (product.productItems.length === 1 && first.optionsSelections.length === 0) {
    return untrackedSellables(product, first);
  }
  return mergeDuplicates(
    product.productItems.map((item) => {
      const selections = selectionsOf(product, item);
      const label = join(
        selections.map(([option, { value }]) => packPart(option, value)),
        " ",
      );
      const flavour = join(
        selections.map(([option, { value }]) => flavourPart(option, value)),
        " / ",
      );
      return itemSellable(item, label, flavour, linkedPicture(selections));
    }),
  );
}

/** Turns the product pages of a Wix shop into offers and bundles. */
export function normaliseWix(shop: Shop, rawPages: unknown[], checkedAt: string): NormaliseResult {
  const products = rawPages.flatMap((raw) => {
    const { url, product } = WixPageSchema.parse(raw);
    if (!product) return [];
    const categories = product.categories.map((category) => category.name);
    const title = product.name.replace(/\s+/g, " ").trim();
    const brand = product.brand ?? brandCategory(categories);
    return {
      listing: {
        key: product.urlPart,
        url,
        title,
        brand: (brand ? tidyBrand(brand, shop.name) : null) ?? brandInText(shop.id, [title]),
        imageUrl: product.media[0]?.fullUrl ?? null,
        sizeHint: firstLine(product.description) ?? specSizes(product.description, title),
      },
      rule: classifyWix(shop.id, title, categories),
      sellables: toSellables(product),
    };
  });
  return assemble(shop, checkedAt, products);
}
