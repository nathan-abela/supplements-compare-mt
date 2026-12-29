import type { CategoryId } from "../src/lib/model/categories.ts";
import type { Bundle, Flavour, Offer, ShopSnapshot } from "../src/lib/model/offer-schema.ts";
import { itemFormOf, parsePackSize } from "../src/lib/model/pack-size.ts";
import type { ParsedPackSize } from "../src/lib/model/pack-size.ts";
import type { Shop } from "../src/lib/model/shops.ts";
import type { Form, PackSize, PackSizeFlag, UnitFamily } from "../src/lib/model/units.ts";
import { identifyProduct } from "./match/product-key.ts";
import { slugify } from "../src/lib/slug.ts";
import { foldLookalikes, FREE_GIFT } from "./text.ts";
import { categoryBesideProtein, ruleFromTitle, ruleOverLabel } from "./title-category.ts";

/** What a shop's own labels say a product is. */
export type Classification =
  | { kind: "skip" }
  | { kind: "bundle" }
  | {
      kind: "offer";
      category: CategoryId | null;
      /** What the shop's own labels say the form is, when they say it. */
      form: Form | null;
      /** Number of cans or bottles, when the shop states it outside the title. */
      containers: number | null;
    };

export type OfferClassification = Extract<Classification, { kind: "offer" }>;
/** One line of a shop's mapping: the category and form its label stands for, or skip. */
export type Rule = [category: CategoryId | null, form: Form | null] | "skip";

export interface NormaliseResult {
  snapshot: ShopSnapshot;
  skipped: number;
}

/** What both platforms know about a product, whatever they call it. */
export interface Listing {
  /** The shop's own handle or slug, the stable part of the offer id. */
  key: string;
  url: string;
  title: string;
  brand: string | null;
  imageUrl: string | null;
  /**
   * Text that may state the pack size when the title does not, ex. the first
   * line of the shop's description. Only read for an offer without a pack
   * label, and only believed when the parser has no doubt about it.
   */
  sizeHint?: string | null;
  /**
   * The size of one item, ex. "25 ml", when only the description states it.
   * Read for an offer sold singly or by the box that has no size otherwise.
   */
  itemHint?: string | null;
}

/** One thing that can be put in the basket: a variant, a variation or the product itself. */
export interface Sellable {
  /** What tells this pack apart from the product's other packs, ex. "Box of 12". */
  label: string;
  flavour: string;
  priceCents: number;
  compareAtCents: number | null;
  inStock: boolean;
  imageUrl: string | null;
}

export const SKIP: Classification = { kind: "skip" };
export const BUNDLE: Classification = { kind: "bundle" };

/** Shorthand for an offer classification. */
export function offer(
  category: CategoryId | null,
  form: Form | null = null,
  containers: number | null = null,
): Classification {
  return { kind: "offer", category, form, containers };
}

/** Categories where a product sold by weight is a powder. */
const POWDER_CATEGORIES: ReadonlySet<CategoryId> = new Set([
  "protein",
  "mass-gainers",
  "creatine",
  "pre-workout",
  "amino-acids",
  "endurance",
]);
const FAMILY_FORMS: Partial<Record<UnitFamily, Form>> = {
  bars: "bar",
  drinks: "drink",
  volume: "liquid",
};
/** No bar, can or sachet in these shops sells for less than this. */
const MIN_ITEM_CENTS = 40;
/**
 * The least a multiplied size costs per gram or per capsule when the price
 * really is for the whole box, in cents. Below it the title names a case, ex.
 * "450 g ( box of 6)" at the price of one tub.
 */
const MIN_MULTIPLIED_UNIT_CENTS: Partial<Record<UnitFamily, number>> = { weight: 1, count: 10 };
/** Pack labels that mean one item, as against a box. */
const SINGLE_ITEM = /^(?:individual|single(?: (?:tub|unit|bar|can))?|1 unit)$/i;
/** Pack labels that mean a box of single items. */
const BOX_OF_ITEMS = /^(?:box|pack|case|tray) of \d+$/i;
/** A pack label for a box that does not say how many items it holds. */
const UNCOUNTED_BOX = /^(?:box|pack|case|tray)$/i;

/** What Shopify fills in as the vendor until a shop sets its own name. */
const PLACEHOLDER_VENDOR = /^my store$/i;

/**
 * Cleans a vendor name into a brand. Names in capitals are title-cased, and the
 * shop's own name is not a brand.
 */
export function tidyBrand(vendor: string, shopName: string): string | null {
  const name = vendor.trim().replace(/\s+/g, " ");
  if (!name || PLACEHOLDER_VENDOR.test(name)) return null;
  if (name.toLowerCase().startsWith(shopName.toLowerCase())) return null;
  const isShouting = name === name.toUpperCase() && name.replace(/[^A-Z]/g, "").length > 4;
  if (!isShouting) return name;
  return name.toLowerCase().replace(/(^|[\s-])[a-z]/g, (letter) => letter.toUpperCase());
}

/**
 * The form of a product sold singly or by the box when the shop's labels name
 * none, read from its title. Accessories are left out: a shaker's volume does
 * not make it a drink.
 */
function itemForm(label: string, title: string, rule: OfferClassification): Form | null {
  if (rule.form || rule.category === "accessories") return rule.form;
  return SINGLE_ITEM.test(label) || BOX_OF_ITEMS.test(label) ? itemFormOf(title) : null;
}

/**
 * A box counted from its label alone, with the size of one item when the
 * title states it, ex. "Delicious Bar 50g" in a "Box of 28".
 */
function withStatedItemSize(
  fromLabel: ParsedPackSize | null,
  whole: string,
  form: Form | null,
): ParsedPackSize | null {
  const counted = fromLabel?.size;
  const isItems = counted?.family === "bars" || counted?.family === "drinks";
  if (!fromLabel || !counted || !isItems || counted.each) return fromLabel;
  const full = parsePackSize(whole, form)?.size;
  const isSamePack = full?.family === counted.family && full.amount === counted.amount;
  return isSamePack && full.each ? { ...fromLabel, size: full } : fromLabel;
}

/**
 * The volume a liquid states, ex. "Collagen Liquid 500 ml", for a listing no
 * other reading gave a size. Accessories are left out: a shaker's volume is
 * what it holds, not what is sold.
 */
function liquidSize(whole: string, rule: OfferClassification): ParsedPackSize | null {
  return rule.category === "accessories" ? null : parsePackSize(whole, rule.form, true);
}

/**
 * Reads the size from the pack's own label first, then from the product title
 * without the free gift it may name. A product sold by the item whose labels
 * name no form is read once more as the bar or drink its title says it is, and
 * last of all as a liquid sold by its volume. A box that does not say how many
 * items it holds has no size, since the title's size is that of one item.
 */
export function readPackSize(
  label: string,
  title: string,
  rule: OfferClassification,
): ParsedPackSize | null {
  if (UNCOUNTED_BOX.test(label)) return null;
  const stated = title.replace(FREE_GIFT, "");
  const whole = label ? `${stated} ${label}` : stated;
  const form = itemForm(label, stated, rule);
  const parsed =
    withStatedItemSize(label ? parsePackSize(label, rule.form) : null, whole, rule.form) ??
    parsePackSize(whole, rule.form) ??
    (form !== rule.form ? parsePackSize(whole, form) : null) ??
    singleItem(label, form) ??
    liquidSize(whole, rule);
  if (!rule.containers) return parsed;
  if (!parsed && rule.form === "drink") {
    return { size: { family: "drinks", amount: rule.containers }, flags: [] };
  }
  if (parsed?.size.family !== "drinks") return parsed;
  return { ...parsed, size: { ...parsed.size, amount: rule.containers }, flags: [] };
}

function singleItem(label: string, form: Form | null): ParsedPackSize | null {
  if (!SINGLE_ITEM.test(label)) return null;
  if (form === "bar") return { size: { family: "bars", amount: 1 }, flags: [] };
  if (form === "drink") return { size: { family: "drinks", amount: 1 }, flags: [] };
  return null;
}

/**
 * The size a description states, for an offer whose title and label state
 * none. A flagged reading is dropped, since no size is better than a wrong
 * one. Accessories are skipped: a shaker's volume is not a pack size.
 */
function hintedSize(
  listing: Listing,
  label: string,
  rule: OfferClassification,
): ParsedPackSize | null {
  if (!listing.sizeHint || label || rule.category === "accessories") return null;
  const parsed = parsePackSize(listing.sizeHint, rule.form);
  return parsed && parsed.flags.length === 0 ? parsed : null;
}

/** The size of an item sold singly or by the box, from the hint about one item. */
function hintedItemSize(
  listing: Listing,
  label: string,
  rule: OfferClassification,
): ParsedPackSize | null {
  const isByItem = SINGLE_ITEM.test(label) || BOX_OF_ITEMS.test(label);
  if (!listing.itemHint || !isByItem) return null;
  return readPackSize(label, `${listing.title} ${listing.itemHint}`, rule);
}

/** How many separate items a pack holds, 1 for a single tub or bottle. */
function itemCount(size: PackSize): number {
  if (size.family === "bars" || size.family === "drinks") return size.amount;
  const isMeasured = size.family === "weight" || size.family === "volume";
  return isMeasured && size.each ? size.amount / size.each.value : 1;
}

/** True when a multiplied size costs less per gram or per capsule than anything sold that way. */
function isBelowUnitFloor({ size, flags }: ParsedPackSize, priceCents: number): boolean {
  const floor = MIN_MULTIPLIED_UNIT_CENTS[size.family];
  return flags.includes("multiplier") && floor !== undefined && priceCents / size.amount < floor;
}

/** A box title on a single-item price would put the offer at the top of every list. */
export function flagsOf(parsed: ParsedPackSize | null, priceCents: number): PackSizeFlag[] {
  if (!parsed) return [];
  const items = itemCount(parsed.size);
  const isSuspect =
    (items > 1 && priceCents / items < MIN_ITEM_CENTS) || isBelowUnitFloor(parsed, priceCents);
  return isSuspect ? [...parsed.flags, "suspect-multipack"] : parsed.flags;
}

/** The form named in the text wins, then the shop's label, then a guess from the unit family. */
export function formOf(parsed: ParsedPackSize | null, rule: OfferClassification): Form | null {
  if (parsed?.detectedForm) return parsed.detectedForm;
  if (rule.form) return rule.form;
  if (!parsed) return null;
  if (parsed.size.family === "weight") {
    return rule.category && POWDER_CATEGORIES.has(rule.category) ? "powder" : null;
  }
  return FAMILY_FORMS[parsed.size.family] ?? null;
}

function byId(a: { id: string }, b: { id: string }): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** The sellable whose price stands for the group: the cheapest one that can be bought. */
function leadOf(sellables: Sellable[]): Sellable {
  const inStock = sellables.filter((sellable) => sellable.inStock);
  const pool = inStock.length > 0 ? inStock : sellables;
  return pool.reduce((cheapest, sellable) =>
    sellable.priceCents < cheapest.priceCents ? sellable : cheapest,
  );
}

function pricing(
  sellables: Sellable[],
  listing: Listing,
): Pick<Offer, "priceCents" | "compareAtCents" | "inStock" | "imageUrl"> {
  const lead = leadOf(sellables);
  const { priceCents, compareAtCents } = lead;
  return {
    priceCents,
    compareAtCents: compareAtCents && compareAtCents > priceCents ? compareAtCents : null,
    inStock: sellables.some((sellable) => sellable.inStock),
    imageUrl: lead.imageUrl ?? listing.imageUrl,
  };
}

/** The pictures that show one flavour of a pack and no other. */
function ownPictures(sellables: Sellable[]): Set<string> {
  const pictured = sellables.filter(({ flavour, imageUrl }) => flavour && imageUrl);
  const byPicture = Map.groupBy(pictured, ({ imageUrl }) => imageUrl ?? "");
  const own = [...byPicture].filter(([, shown]) => shown.length === 1).map(([url]) => url);
  return new Set(own.length > 1 ? own : []);
}

/**
 * One offer per pack label, with the flavours sold in that pack collapsed into
 * it. A listing that is one flavour of a product gets that flavour from its
 * title, and the brand is written the way the matcher spells it.
 */
export function buildOffers(
  shop: Shop,
  listing: Listing,
  rule: OfferClassification,
  sellables: Sellable[],
): Offer[] {
  const groups = Map.groupBy(sellables, (sellable) => sellable.label);
  return [...groups].flatMap(([label, group]) => {
    const price = pricing(group, listing);
    if (price.priceCents <= 0) return [];
    const parsed =
      readPackSize(label, listing.title, rule) ??
      hintedSize(listing, label, rule) ??
      hintedItemSize(listing, label, rule);
    const title = label ? `${listing.title} - ${label}` : listing.title;
    const form = formOf(parsed, rule);
    const packSize = parsed?.size ?? null;
    const product = identifyProduct({
      title,
      brand: listing.brand,
      category: rule.category,
      form,
      packSize,
    });
    const own = ownPictures(group);
    const chosen: Flavour[] = group
      .filter((sellable) => sellable.flavour)
      .map(({ flavour, inStock, priceCents, imageUrl }) => ({
        name: flavour,
        inStock,
        ...(priceCents > 0 && priceCents !== price.priceCents && { priceCents }),
        ...(imageUrl && own.has(imageUrl) && { imageUrl }),
      }));
    const titled: Flavour[] = product?.flavour
      ? [{ name: product.flavour, inStock: price.inStock }]
      : [];
    return {
      id: [shop.id, listing.key, slugify(label)].filter(Boolean).join(":"),
      shop: shop.id,
      url: listing.url,
      title,
      brand: product?.brand ?? listing.brand,
      category: rule.category,
      form,
      packSize,
      packSizeFlags: flagsOf(parsed, price.priceCents),
      flavours: chosen.length > 0 ? chosen : titled,
      ...price,
      productKey: product?.key ?? null,
    };
  });
}

export function buildBundle(shop: Shop, listing: Listing, sellables: Sellable[]): Bundle | null {
  const price = pricing(sellables, listing);
  if (price.priceCents <= 0) return null;
  return {
    id: `${shop.id}:${listing.key}`,
    shop: shop.id,
    url: listing.url,
    title: listing.title,
    ...price,
    items: [],
  };
}

/**
 * A product its shop files under no category takes the one its title points
 * to. One filed under that same category without a form takes the title's form.
 * A few titles overrule the shop's label, see `ruleOverLabel`.
 */
function withTitleCategory(rule: Classification, title: string): Classification {
  if (rule.kind !== "offer") return rule;
  const override = ruleOverLabel(title, rule);
  if (override === "skip") return SKIP;
  if (override) return { ...rule, category: override[0], form: override[1] };
  if (rule.category && rule.form) return rule;
  const fromTitle = ruleFromTitle(title);
  if (!fromTitle) return rule;
  if (fromTitle === "skip") return rule.category ? rule : SKIP;
  const [category, form] = fromTitle;
  if (!rule.category) return { ...rule, category, form: rule.form ?? form };
  return category === rule.category ? { ...rule, form } : rule;
}

/** Moves gainers and recovery drinks out of protein, whichever way they got there. */
function withProteinOnly(rule: Classification, title: string): Classification {
  if (rule.kind !== "offer" || rule.category !== "protein") return rule;
  return { ...rule, category: categoryBesideProtein(title) ?? rule.category };
}

/** Sorts what a crawl found into offers, bundles and skipped products. */
export function assemble(
  shop: Shop,
  checkedAt: string,
  products: { listing: Listing; rule: Classification; sellables: Sellable[] }[],
): NormaliseResult {
  const offers: Offer[] = [];
  const bundles: Bundle[] = [];
  let skipped = 0;
  for (const { listing: stated, rule: labelled, sellables } of products) {
    const listing = { ...stated, title: foldLookalikes(stated.title) };
    const rule = withProteinOnly(withTitleCategory(labelled, listing.title), listing.title);
    if (rule.kind === "skip" || sellables.length === 0) {
      skipped++;
    } else if (rule.kind === "bundle") {
      const bundle = buildBundle(shop, listing, sellables);
      if (bundle) bundles.push(bundle);
    } else {
      offers.push(...buildOffers(shop, listing, rule, sellables));
    }
  }
  return {
    snapshot: { shop: shop.id, checkedAt, offers: offers.sort(byId), bundles: bundles.sort(byId) },
    skipped,
  };
}
