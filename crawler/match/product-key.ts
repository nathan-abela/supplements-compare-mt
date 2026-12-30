import type { Offer } from "../../src/lib/model/offer-schema.ts";
import { BARE_COUNT } from "../../src/lib/model/pack-size.ts";
import { packSizeSlug } from "../../src/lib/model/units.ts";
import type { PackSize } from "../../src/lib/model/units.ts";
import { NAME_ALIASES } from "./aliases.ts";
import type { FlavouredName } from "./aliases.ts";
import { brandPrefixLength, resolveBrand } from "./brands.ts";
import type { Brand } from "./brands.ts";
import { slugify } from "../../src/lib/slug.ts";
import { editDistance, FREE_GIFT } from "../text.ts";
import {
  FLAVOUR_PHRASES,
  FLAVOUR_STARTERS,
  FLAVOUR_TAILS,
  NOISE,
  PROTECTED_PHRASES,
  REWRITES,
} from "./vocabulary.ts";

/** What a listing says about the product it sells. */
export type ProductSource = Pick<Offer, "title" | "brand" | "category" | "form" | "packSize">;

export interface ProductIdentity {
  /** Brand, product name and pack size as one slug, ex. "applied-nutrition-critical-whey-2kg". */
  key: string;
  /** The brand's one spelling across shops. */
  brand: string;
  /** Lower case, without brand, flavour and size, ex. "critical whey". */
  name: string;
  /** The flavour or colour the title names, ex. "White Chocolate Hazelnut". */
  flavour: string | null;
}

const NUMBER = String.raw`\d+(?:[.,]\d+)?`;
/** Strengths stay in the name, since 500mg and 1000mg are different products. */
const STRENGTH = new RegExp(String.raw`(${NUMBER})\s*(mg|mcg|ug|iu|billion)\b`, "g");
/** A price written into a title, ex. "(€2.50 Each)". */
const PRICE = /€\s*\d+(?:[.,]\d+)?(?:\s*each)?/g;
/** The sizes a product comes in, listed in its title, ex. "(250g, 500g or 1000kg)". */
const SIZE_OPTIONS = /\(\s*\d+\s*[a-z]*(?:(?:,\s+|\s+or\s+|\s+and\s+)\d+\s*[a-z]*)+\s*\)/g;
/**
 * Words left hanging at the end of a name once its flavour or sizes are gone,
 * ex. "cakes in", or at the end of a flavour, ex. "salted caramel with".
 */
const JOINERS = new Set(["and", "for", "in", "of", "or", "with"]);
/** Everything a read pack size already holds, so it must not split a product in two. */
const SIZES = [
  /\b\d+\s*(?:servings?|serv|doses?|portions?)\b/g,
  /\b(?:box|pack|case|tray)\s+of\s+\d+\b/g,
  /(?:\bx|\*)\s*\d+\b|\b\d+\s*x\b/g,
  new RegExp(
    String.raw`(?<![\d.,])${NUMBER}\s*(?:kgs?|g|gr|gms?|grams?|ml|l|lt|ltr|litres?|lbs?|oz)\b`,
    "g",
  ),
  /\b\d+\s*(?:veg(?:e|an|gie|etable)?\s*)?(?:v?caps?|capsules?|tabs?|tablets?|tbl|soft\s?gels?|gels|gummies|chewables?|lozenges|sachets?|sticks?|pcs|pieces|bars?|shots?|cans?|bottles?|ampoules?|pack)\b/g,
  BARE_COUNT,
];
/** Units that follow a number, for closing the gap in "500 ml". */
const SPACED_UNIT = /(\d)\s+(kg|g|ml|l|caps|capsules|tabs|tablets|servings)\b/g;
/** Said by the form already, and written or left out at will. */
const FORM_WORDS =
  /\b(?:veg(?:e|gie)?\s+)?(?:v?caps|capsules?|tabs|tablets?|softgels?)\b|\b\d+\s*%/g;

const FORMS_WITHOUT_FLAVOUR = new Set<Offer["form"]>(["capsules", "tablets", "softgels"]);

/** Capsules name ingredients, ex. "Cranberry", where powders and bars name flavours. */
function canHaveFlavour(source: ProductSource): boolean {
  if (FORMS_WITHOUT_FLAVOUR.has(source.form)) return false;
  // Drops and tinctures name plants, ex. "Black Walnut", as capsules do.
  if (source.packSize?.family === "volume") return source.category !== "vitamins";
  if (source.form === "gummies" && source.category !== "vitamins") return true;
  if (source.packSize) return source.packSize.family !== "count";
  return source.form !== null || source.category !== "vitamins";
}

/**
 * A title as lower-case words with spellings brought into line. Sizes are
 * dropped only when the pack size was read. Otherwise they stay in the name,
 * so a box of 12 and a single can do not become one product.
 */
function toWords(title: string, hasPackSize: boolean): string[] {
  let text = title
    .replace(/(?<=[a-zA-Z][a-z])(?=[A-Z])/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}|['’‘`]/gu, "")
    .replace(/[µμ]g\b/g, "mcg")
    .replace(SIZE_OPTIONS, " ")
    .replace(PRICE, " ")
    .replace(FREE_GIFT, " ")
    .replace(
      STRENGTH,
      (_, amount: string, unit: string) => `${amount.replace(/[.,]/g, "")}${unit}`,
    );
  if (hasPackSize) {
    for (const pattern of SIZES) text = text.replace(pattern, " ");
    text = text.replace(FORM_WORDS, " ");
  } else {
    text = text.replace(SPACED_UNIT, "$1$2");
  }
  text = text.replace(/[^a-z0-9:]+/g, " ").replace(/(?<!\d):|:(?!\d)/g, " ");
  for (const [pattern, replacement] of REWRITES) text = text.replace(pattern, replacement);
  return text.split(" ").filter(Boolean);
}

function withoutBrand(words: string[], brand: Brand): string[] {
  let rest = words;
  for (let length = brandPrefixLength(rest, brand); length > 0 && length < rest.length;) {
    rest = rest.slice(length);
    length = brandPrefixLength(rest, brand);
  }
  return rest;
}

function phraseLengthAt(words: string[], index: number, phrases: string[][]): number {
  const match = phrases.find((phrase) =>
    phrase.every((word, offset) => words[index + offset] === word),
  );
  return match ? match.length : 0;
}

/** Long enough that one wrong letter is a typo and not another word. */
const TYPO_MIN_LENGTH = 7;

/** True for a word that opens a flavour, also with one wrong letter, ex. "rasberry". */
function isFlavourStarter(word: string): boolean {
  if (FLAVOUR_STARTERS.has(word)) return true;
  if (word.length < TYPO_MIN_LENGTH || /\d/.test(word)) return false;
  return [...FLAVOUR_STARTERS].some(
    (starter) => starter.length >= TYPO_MIN_LENGTH && editDistance(word, starter) <= 1,
  );
}

function isFlavourWord(word: string): boolean {
  return isFlavourStarter(word) || FLAVOUR_TAILS.has(word);
}

/**
 * Splits words into the product's name and its flavour. Flavour words that
 * open the title stay in the name, ex. "Cream of Rice" or "Peanut Butter".
 */
function splitFlavour(words: string[]): { name: string[]; flavour: string[] } {
  const name: string[] = [];
  const flavour: string[] = [];
  let isLeading = true;
  let isInFlavour = false;
  for (let index = 0; index < words.length; index++) {
    const word = words[index];
    const protectedLength = phraseLengthAt(words, index, PROTECTED_PHRASES);
    const phraseLength = phraseLengthAt(words, index, FLAVOUR_PHRASES);
    if (protectedLength > 0) {
      name.push(...words.slice(index, index + protectedLength));
      index += protectedLength - 1;
      isLeading = false;
      isInFlavour = false;
    } else if (isLeading && isFlavourWord(word)) {
      name.push(word);
    } else if (phraseLength > 0) {
      flavour.push(...words.slice(index, index + phraseLength));
      index += phraseLength - 1;
      isInFlavour = true;
    } else if (isFlavourStarter(word) || (isInFlavour && FLAVOUR_TAILS.has(word))) {
      flavour.push(word);
      isInFlavour = true;
    } else {
      name.push(word);
      isInFlavour = false;
    }
    isLeading &&= name.length === 0 || isFlavourWord(word);
  }
  return { name, flavour };
}

/** The words without the joiners at their end. A name made of joiners alone is kept. */
function withoutTrailingJoiners(words: string[]): string[] {
  const end = words.findLastIndex((word) => !JOINERS.has(word)) + 1;
  return end > 0 ? words.slice(0, end) : words;
}

function titleCase(words: string[]): string {
  return words.map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");
}

/**
 * The name an alias gives, if any, with the flavour it stands for. An alias can
 * be tied to one pack size or one unit family, ex. "abe @drinks", for a name
 * that means two products.
 */
function resolveAlias(
  brand: Brand,
  written: string,
  packSize: PackSize | null,
): { name: string; flavour: FlavouredName["flavour"] | null } {
  const aliases = NAME_ALIASES[brand.slug] ?? {};
  const scopes = packSize ? [packSizeSlug(packSize), packSize.family] : ["unsized"];
  const scoped = scopes.map((scope) => aliases[`${written} @${scope}`]).find(Boolean);
  const alias = scoped ?? aliases[written] ?? written;
  return typeof alias === "string" ? { name: alias, flavour: null } : alias;
}

/**
 * Works out which product a listing sells, so the same product in the same
 * pack size gets the same key at every shop and in every flavour. Null when
 * no brand can be told, since a name alone is too weak to match on.
 */
export function identifyProduct(source: ProductSource): ProductIdentity | null {
  const words = toWords(source.title, source.packSize !== null);
  const brand = resolveBrand(source.brand, words);
  if (!brand) return null;

  const named = withoutBrand(words, brand).filter((word) => !NOISE.has(word));
  const split = canHaveFlavour(source) ? splitFlavour(named) : { name: named, flavour: [] };
  const hasName = split.name.length > 0;
  const written = withoutTrailingJoiners(hasName ? split.name : named).join(" ");
  if (!written) return null;
  const flavour = withoutTrailingJoiners(split.flavour);

  const { name, flavour: aliasFlavour } = resolveAlias(brand, written, source.packSize);
  const size = source.packSize ? packSizeSlug(source.packSize) : "";
  return {
    key: [brand.slug, slugify(name), size].filter(Boolean).join("-"),
    brand: brand.name,
    name,
    flavour: hasName && flavour.length > 0 ? titleCase(flavour) : aliasFlavour,
  };
}
