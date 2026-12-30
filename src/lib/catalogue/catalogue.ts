import { borrowSizes } from "./borrow-sizes.ts";
import type { CategoryId } from "../model/categories.ts";
import { flavourKey, flavourName } from "./flavours.ts";
import { isOnImageNetwork, thumbnailUrl } from "./images.ts";
import { buyableThenCheapest, byStockThenPrice } from "./price-order.ts";
import { proteinTypeOf } from "./protein-types.ts";
import type { ProteinType } from "./protein-types.ts";
import type { Bundle, Offer, ShopSnapshot } from "../model/offer-schema.ts";
import { listingKey, SHOPS_ALWAYS_REDUCED, SHOPS_WITH_POSTERS } from "../model/shops.ts";
import type { ShopId } from "../model/shops.ts";
import { slugify } from "../slug.ts";
import { titleWordsOf } from "../search/text-search.ts";
import { packSizeSlug } from "../model/units.ts";
import type { Form, PackSize, PackSizeFlag } from "../model/units.ts";

/** A size with one of these flags is not trusted to rank an offer. */
const DOUBTFUL_FLAGS: readonly PackSizeFlag[] = ["ambiguous", "out-of-range", "suspect-multipack"];

/** What one shop asks for a product: its cheapest listing, a buyable one first. */
export interface ShopPrice {
  /** The id of the listing the price is taken from. Price history is keyed on it. */
  id: string;
  shop: ShopId;
  url: string;
  priceCents: number;
  /** The shop's own "was" price. Null when not reduced, and for a shop in `SHOPS_ALWAYS_REDUCED`. */
  compareAtCents: number | null;
  inStock: boolean;
  /** How many of the shop's listings were folded into this one, ex. one per flavour. */
  offerCount: number;
  /** Every flavour the shop names, buyable and cheapest first. Left out when it names none. */
  flavours?: FlavourPrice[];
  /** The best listing that names no flavour, for a shop that names some on others. */
  unnamed?: Pick<FlavourPrice, "priceCents" | "inStock" | "url">;
}

/** One flavour at one shop, at the cheapest listing that sells it. */
export interface FlavourPrice {
  /** Spelt as in the product's `flavours`. */
  name: string;
  priceCents: number;
  inStock: boolean;
  /** The flavour's own listing, or the shop's `url` when it is picked on that page. */
  url: string;
}

/** One product in one pack size, with every shop that lists it. */
export interface Product {
  /** The product key, or the offer id of a listing that has none. Unique in a catalogue. */
  key: string;
  brand: string | null;
  /** Without brand, size and flavour, ex. "Critical Whey". */
  name: string;
  category: CategoryId | null;
  form: Form | null;
  /** What a protein is made from. Left out in every other category. */
  proteinType?: ProteinType;
  /** Null when no shop states a size that can be trusted. */
  packSize: PackSize | null;
  /** Every flavour any shop lists, in alphabetical order. */
  flavours: string[];
  /** The flavour the lead price is for, on a copy narrowed by `inFlavours`. */
  flavour?: string;
  /** Words only the shops' titles have, for the search, see `titleWordsOf`. Left out when there are none. */
  titleWords?: string;
  /** A shop's picture that may be loaded, see `thumbnailUrl`. */
  imageUrl: string | null;
  /** One entry per shop, the cheapest shop with stock first. */
  shops: ShopPrice[];
  /** How many listings were folded into this product. */
  offerCount: number;
}

/**
 * A picture per flavour, by product key and then by the flavour's name in
 * `flavours`. A product is left out unless at least two of its flavours have
 * pictures that differ.
 */
export type FlavourPicturesByProduct = Partial<Record<string, Record<string, string>>>;

export interface Catalogue {
  products: Product[];
  /** Every shop's bundles, as the snapshots hold them. */
  bundles: Bundle[];
  /**
   * The key of the product each listing was folded into, by offer id. The site
   * gets only the listings that bundles hold, see `packCatalogue`.
   */
  productKeys: Record<string, string>;
  /**
   * The keys of the products each listing's page sells, by `listingKey`. A page
   * that sells several pack sizes has one product for each.
   */
  productKeysByListing: Partial<Record<string, string[]>>;
  /** The day of the latest crawl of any shop, as an ISO date. */
  checkedAt: string;
}

function isDoubtful(offer: Offer): boolean {
  return offer.packSizeFlags.some((flag) => DOUBTFUL_FLAGS.includes(flag));
}

function mostCommon<T>(values: (T | null)[]): T | null {
  const counts = new Map<T, number>();
  for (const value of values) {
    if (value !== null) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].sort(([, a], [, b]) => b - a)[0]?.[0] ?? null;
}

/** Longer words in capitals are a shop shouting, not an abbreviation such as "BCAA". */
const LONGEST_ABBREVIATION = 4;

/** Words that stay in lower case inside a name, as in "Cream of Rice", and units, as in "60 caps". */
const LOWER_CASE_WORDS = new Set(
  "a and as at by de for from in of on or per the to with caps cps g kg mcg mg ml srv x".split(" "),
);

/** Orders spellings that are as common: "Whey" before "WHEY" before "whey". */
function casingRank(word: string): number {
  if (word === word.toLowerCase()) return 2;
  return word === word.toUpperCase() ? 1 : 0;
}

function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** How often each word is written each way, by the word in lower case. */
export type Spellings = Map<string, Map<string, number>>;

function tally(counts: Spellings, key: string, written: string): void {
  const ways = counts.get(key) ?? new Map<string, number>();
  ways.set(written, (ways.get(written) ?? 0) + 1);
  counts.set(key, ways);
}

/**
 * How the titles spell each word. Titles in capitals are skipped, since they
 * say nothing about which words are abbreviations.
 */
export function spellingsOf(titles: string[]): Spellings {
  const spellings: Spellings = new Map();
  for (const title of titles) {
    if (title === title.toUpperCase()) continue;
    for (const written of title.match(WORD) ?? []) tally(spellings, folded(written), written);
  }
  return spellings;
}

const WORD = /[\p{L}\p{N}]+/gu;

/** A word as a product key writes it: lower case and without accents, ex. "jalapeno". */
function folded(word: string): string {
  return word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** One mark that holds a figure together, as in "1.2L", "2:1:1", "3-6-9", "25,000" and "5-HTP". */
const JOINER = /^[.,:/-]$/;
/** A sign that stands between two words of a name, as in "Rosemary & Garlic" and "Magnesium + B6". */
const CONNECTOR = /^\s+([&+])\s+$/;

/** An abbreviation with a dot after each letter, without its last dot, as in "I.U" and "N.O.KO". */
const DOTTED = /(?<![\p{L}\p{N}])(?:\p{L}\.)+\p{L}+/gu;

/**
 * Whether the two words can be one: digits on both sides of the gap, a count
 * before letters, or a dot after a single letter.
 */
function canJoin(left: string, right: string, joiner: string): boolean {
  if (/\d$/.test(left) && /^\d/.test(right)) return true;
  if (joiner === ".") return /^\p{L}$/u.test(left) && /^\p{L}/u.test(right);
  return joiner === "-" && /^\d+$/.test(left);
}

/**
 * What the titles write between each pair of neighbouring words: a joiner, a
 * connector with a space on each side, or a space for anything else.
 */
function gapsOf(titles: string[]): Spellings {
  const gaps: Spellings = new Map();
  for (const title of titles) {
    const words = [...title.matchAll(WORD)];
    for (const [index, word] of words.entries()) {
      const next = words[index + 1];
      if (!next) break;
      const between = title.slice(word.index + word[0].length, next.index);
      const connector = CONNECTOR.exec(between)?.[1];
      const gap = connector ? ` ${connector} ` : JOINER.test(between) ? between : " ";
      tally(gaps, `${folded(word[0])} ${folded(next[0])}`, gap);
    }
  }
  return gaps;
}

/** A sign written straight after a number, as in "100% Whey" and "40+ TRT". */
const NUMBER_WITH_SIGN = /(?<![\p{L}\p{N}.,])(\d+)([%+])(?=\s|$)/gu;

/** The sign each number carries in the titles, or none, by the number. */
function signsOf(titles: string[]): Spellings {
  const signs: Spellings = new Map();
  for (const title of titles) {
    const signed = new Map(
      [...title.matchAll(NUMBER_WITH_SIGN)].map(([, number, sign]) => [number, sign]),
    );
    for (const number of title.match(/\d+/g) ?? []) tally(signs, number, signed.get(number) ?? "");
  }
  return signs;
}

function commonest(ways: Map<string, number> | undefined): string | undefined {
  if (!ways) return undefined;
  return [...ways].sort(
    ([one, a], [other, b]) => b - a || casingRank(one) - casingRank(other),
  )[0][0];
}

/** The spelling in capitals when that is how the word is mostly written, ex. "BCAA". */
function abbreviation(ways: Map<string, number> | undefined): string | undefined {
  const written = commonest(ways);
  return written && /\p{L}/u.test(written) && written === written.toUpperCase()
    ? written
    : undefined;
}

/**
 * Writes a name slug the way the shops write its words, ex. "abe-pre-workout"
 * becomes "ABE Pre Workout".
 * - Words written in mixed case in any title are capitalised, unless the
 *   remaining titles consistently write them in capitals.
 * - Words written in lower case in any title are also capitalised, except for
 *   `LOWER_CASE_WORDS` after the first word.
 * - Long words written only in capitals are treated as ordinary words rather
 *   than abbreviations. Where spellings differ in casing, `casingRank` decides
 *   which to use.
 *
 * Figures keep the punctuation and signs used in the titles, ex. "bcaa-2-1-1"
 * becomes "BCAA 2:1:1" and "100-whey" becomes "100% Whey". Words retain the
 * "&" or "+" most titles place between them, accents are preserved, and
 * abbreviations retain their dots, ex. "I.U.".
 *
 * @param elsewhere how the whole catalogue spells each word, helping
 *   distinguish abbreviations from ordinary words when a product's own titles
 *   write everything in capitals
 */
export function displayName(
  nameSlug: string,
  titles: string[],
  elsewhere: Spellings = new Map(),
): string {
  const spellings = spellingsOf(titles);
  const gaps = gapsOf(titles);
  const signs = signsOf(titles);
  const words = nameSlug.split("-");
  return words
    .map((word, index) => {
      const written = commonest(spellings.get(word)) ?? abbreviation(elsewhere.get(word));
      const staysLower = index > 0 && LOWER_CASE_WORDS.has(word);
      const isShouted = written === written?.toUpperCase() && word.length > LONGEST_ABBREVIATION;
      const spelling = written && !isShouted ? written : word;
      const plain = staysLower && written ? spelling : capitalise(spelling);
      const spelt = plain + (commonest(signs.get(word)) ?? "");
      const next = words[index + 1];
      if (next === undefined) return spelt;
      const lastFigure = /\d+$/.exec(word)?.[0] ?? word;
      const gap =
        commonest(gaps.get(`${word} ${next}`) ?? gaps.get(`${lastFigure} ${next}`)) ?? " ";
      const isKept = gap.length > 1 || (gap !== " " && canJoin(word, next, gap));
      return spelt + (isKept ? gap : " ");
    })
    .join("")
    .replace(DOTTED, (short) =>
      titles.some((title) => title.includes(`${short}.`)) ? `${short}.` : short,
    );
}

function nameSlug(offer: Offer, key: string): string | null {
  if (!offer.brand) return null;
  const size = offer.packSize ? `-${packSizeSlug(offer.packSize)}` : "";
  const brand = `${slugify(offer.brand)}-`;
  if (!key.startsWith(brand) || !key.endsWith(size)) return null;
  return key.slice(brand.length, key.length - size.length) || null;
}

/**
 * What one shop asks for each flavour it names, at the cheapest listing that
 * sells it, a buyable one first. A listing that names no flavour adds nothing.
 */
function flavourPricesOf(
  listings: Offer[],
  flavours: string[],
  productKey: string,
): FlavourPrice[] {
  const names = new Map(flavours.map((name) => [flavourKey(name, productKey), name]));
  const cheapest = new Map<string, FlavourPrice>();
  for (const { url, priceCents, flavours: sold } of listings) {
    for (const flavour of sold) {
      const key = flavourKey(flavour.name, productKey);
      const price = {
        name: names.get(key) ?? flavour.name,
        priceCents: flavour.priceCents ?? priceCents,
        inStock: flavour.inStock,
        url,
      };
      const known = cheapest.get(key);
      if (!known || buyableThenCheapest(price, known) < 0) cheapest.set(key, price);
    }
  }
  return [...cheapest.values()].sort(
    (a, b) => buyableThenCheapest(a, b) || a.name.localeCompare(b.name),
  );
}

/** @param flavours the product's flavours, which give each one its spelling */
function toShopPrices(offers: Offer[], flavours: string[], productKey: string): ShopPrice[] {
  const perShop = Map.groupBy(offers, (offer) => offer.shop);
  return [...perShop.values()]
    .map((listings) => {
      const [cheapest] = listings.toSorted(byStockThenPrice);
      const { id, shop, url, priceCents, inStock } = cheapest;
      const compareAtCents = SHOPS_ALWAYS_REDUCED.has(shop) ? null : cheapest.compareAtCents;
      const named = flavourPricesOf(listings, flavours, productKey);
      const [unnamed] = listings
        .filter((listing) => listing.flavours.length === 0)
        .toSorted(byStockThenPrice);
      return {
        id,
        shop,
        url,
        priceCents,
        compareAtCents,
        inStock,
        offerCount: listings.length,
        ...(named.length > 0 && { flavours: named }),
        ...(named.length > 0 &&
          unnamed && {
            unnamed: {
              priceCents: unnamed.priceCents,
              inStock: unnamed.inStock,
              url: unnamed.url,
            },
          }),
      };
    })
    .sort(byStockThenPrice);
}

/** Each flavour once, in alphabetical order. */
function flavoursOf(offers: Offer[], productKey: string): string[] {
  const names = offers.flatMap((offer) => offer.flavours.map((flavour) => flavour.name));
  return [...Map.groupBy(names, (name) => flavourKey(name, productKey)).values()]
    .map((written) => flavourName(written, productKey))
    .sort((a, b) => a.localeCompare(b));
}

/** The listings to take a picture from, those that may show a poster last. */
function byPicture(offers: Offer[]): Offer[] {
  const mayBePoster = (offer: Offer): number => Number(SHOPS_WITH_POSTERS.has(offer.shop));
  return offers.toSorted((a, b) => mayBePoster(a) - mayBePoster(b));
}

/**
 * The picture of each flavour: the one its shop shows for it, or that of a
 * listing that sells one flavour only. An image network's comes first.
 */
function flavourPicturesOf(
  offers: Offer[],
  flavours: string[],
  productKey: string,
): Record<string, string> | null {
  const names = new Map(flavours.map((name) => [flavourKey(name, productKey), name]));
  const pictures: Record<string, string> = {};
  const shown = byPicture(offers).flatMap(({ flavours: sold, imageUrl }) =>
    sold.map((flavour) => ({
      name: names.get(flavourKey(flavour.name, productKey)),
      imageUrl: flavour.imageUrl ?? (sold.length === 1 ? imageUrl : null),
    })),
  );
  const onNetwork = shown.filter(({ imageUrl }) => isOnImageNetwork(imageUrl));
  for (const { name, imageUrl } of [...onNetwork, ...shown]) {
    if (name && imageUrl && thumbnailUrl(imageUrl, 1)) pictures[name] ??= imageUrl;
  }
  return new Set(Object.values(pictures)).size > 1 ? pictures : null;
}

/** What the pack sizes of one product share: its brand and the words of its name. */
function nameFamily(offer: Offer, key: string): string | null {
  const slug = nameSlug(offer, key);
  return slug && offer.brand ? `${slugify(offer.brand)}/${slug}` : null;
}

/**
 * @param familyTitles the titles of every pack size of the product, so a tub
 *   and its bigger tub are spelt alike
 */
function toProduct(
  key: string,
  offers: Offer[],
  familyTitles: string[],
  elsewhere: Spellings,
): Product {
  const [first] = offers;
  const slug = nameSlug(first, key);
  const titles = familyTitles.length > 0 ? familyTitles : offers.map((offer) => offer.title);
  const flavours = flavoursOf(offers, key);
  const name = slug ? displayName(slug, titles, elsewhere) : first.title.trim();
  const titleWords = titleWordsOf(
    offers.map((offer) => offer.title),
    [first.brand, name, ...flavours],
  );
  const category = mostCommon(offers.map((offer) => offer.category));
  return {
    key,
    brand: first.brand,
    name,
    category,
    form: mostCommon(offers.map((offer) => offer.form)),
    ...(category === "protein" && { proteinType: proteinTypeOf(name, titles) }),
    packSize: isDoubtful(first) ? null : first.packSize,
    flavours,
    ...(titleWords && { titleWords }),
    imageUrl: pictureOf(offers),
    shops: toShopPrices(offers, flavours, key),
    offerCount: offers.length,
  };
}

/** A picture on an image network when any listing has one, else one a shop serves itself. */
function pictureOf(offers: Offer[]): string | null {
  const pictures = byPicture(offers).map((offer) => offer.imageUrl);
  return (
    pictures.find((picture) => isOnImageNetwork(picture)) ??
    pictures.find((picture) => thumbnailUrl(picture, 1)) ??
    null
  );
}

const UNFLAVOURED = "Unflavoured";

/**
 * Names the plain listings of a product that also comes "Unflavoured", since
 * most shops leave that word out of a plain tub's title. A product without an
 * unflavoured one is left as it is, its plain listings may be any flavour.
 */
function namePlainListings(offers: Offer[], productKey: string): Offer[] {
  const unflavoured = flavourKey(UNFLAVOURED, productKey);
  const comesPlain = offers.some((offer) =>
    offer.flavours.some(({ name }) => flavourKey(name, productKey) === unflavoured),
  );
  if (!comesPlain) return offers;
  return offers.map((offer) =>
    offer.flavours.length > 0
      ? offer
      : { ...offer, flavours: [{ name: UNFLAVOURED, inStock: offer.inStock }] },
  );
}

/** Every shop's listings by the key of the product they are folded into. */
function listingsByProduct(snapshots: ShopSnapshot[]): Map<string, Offer[]> {
  const offers = borrowSizes(snapshots.flatMap((snapshot) => snapshot.offers));
  const byKey = Map.groupBy(offers, (offer) =>
    offer.productKey && !isDoubtful(offer) ? offer.productKey : offer.id,
  );
  return new Map([...byKey].map(([key, group]) => [key, namePlainListings(group, key)]));
}

/** Kept out of `Catalogue` because only a product page shows these pictures. */
export function buildFlavourPictures(snapshots: ShopSnapshot[]): FlavourPicturesByProduct {
  const byProduct: FlavourPicturesByProduct = {};
  for (const [key, offers] of listingsByProduct(snapshots)) {
    const pictures = flavourPicturesOf(offers, flavoursOf(offers, key), key);
    if (pictures) byProduct[key] = pictures;
  }
  return byProduct;
}

/**
 * Folds every shop's listings into products: one per product key, so the same
 * product in the same pack size is one entry however many shops and flavours
 * list it. A listing without a key, or with a pack size in doubt, stays on its own.
 */
export function buildCatalogue(snapshots: ShopSnapshot[]): Catalogue {
  const groups = listingsByProduct(snapshots);
  const productKeys: Record<string, string> = {};
  const productKeysByListing: Catalogue["productKeysByListing"] = {};
  for (const [key, group] of groups) {
    for (const offer of group) {
      productKeys[offer.id] = key;
      const listing = listingKey(offer.url);
      if (!listing) continue;
      const keys = (productKeysByListing[listing] ??= []);
      if (!keys.includes(key)) keys.push(key);
    }
  }
  const titlesByFamily = new Map<string, string[]>();
  for (const [key, group] of groups) {
    const family = nameFamily(group[0], key);
    if (!family) continue;
    const titles = titlesByFamily.get(family) ?? [];
    titles.push(...group.map((offer) => offer.title));
    titlesByFamily.set(family, titles);
  }
  const elsewhere = spellingsOf([...groups.values()].flat().map((offer) => offer.title));
  return {
    products: [...groups].map(([key, group]) =>
      toProduct(key, group, titlesByFamily.get(nameFamily(group[0], key) ?? "") ?? [], elsewhere),
    ),
    bundles: snapshots.flatMap((snapshot) => snapshot.bundles),
    productKeys,
    productKeysByListing,
    checkedAt:
      snapshots
        .map((snapshot) => snapshot.checkedAt)
        .sort()
        .at(-1) ?? "",
  };
}
