import { slugify } from "../../src/lib/slug.ts";
import { editDistance, squash } from "../text.ts";

interface BrandEntry {
  /** The spelling the site shows. */
  name: string;
  /**
   * Other names shops file the brand under, ex. a sub-brand. Not removed from
   * titles, because one can also be a product line, ex. "ABE Pre-Workout".
   */
  aliases?: string[];
  /** What titles write in place of the brand, ex. "AN" for Applied Nutrition. */
  prefixes?: string[];
}

/**
 * Brands that shops spell or abbreviate in more than one way. A brand that is
 * not listed keeps the spelling of the shop it came from.
 */
const BRANDS: BrandEntry[] = [
  { name: "Applied Nutrition", aliases: ["ABE"], prefixes: ["AN"] },
  { name: "ASL", prefixes: ["All Sports Lab ASL"] },
  { name: "5% Nutrition" },
  { name: "7Nutrition", prefixes: ["7N", "7 N"] },
  { name: "BeKeto", prefixes: ["BK"] },
  { name: "Better Than Foods" },
  { name: "Bigman", prefixes: ["Big Man"] },
  { name: "BodyAttack", prefixes: ["BA"] },
  { name: "Carnium Botanicals", prefixes: ["CB", "Carnium"] },
  { name: "CNP" },
  { name: "Dragon Superfoods", aliases: ["Dragon"], prefixes: ["Dragon"] },
  { name: "Feel Fit" },
  { name: "Ghost", aliases: ["Ghost Lifestyle"] },
  { name: "IronMaxx" },
  { name: "Leap Nutrition", prefixes: ["LN"] },
  { name: "Mars Protein" },
  { name: "Mates" },
  { name: "MyProtein" },
  { name: "NanoSupps" },
  { name: "Naughty Boy", aliases: ["Naughty Boy Lifestyle"] },
  { name: "Now Foods", prefixes: ["NOW"] },
  { name: "Nutrend", prefixes: ["NT"] },
  { name: "Olimp", aliases: ["Olimp Lab"], prefixes: ["OL"] },
  { name: "Optimum Nutrition", aliases: ["Gourde Sport Optimum Nutrition"], prefixes: ["ON"] },
  { name: "OstroVit", prefixes: ["Ostro Vitamin"] },
  { name: "Per4M", aliases: ["Per4rm"] },
  { name: "Polleo Sport", prefixes: ["Polleo", "Polleo Sports"] },
  { name: "Powerpulse" },
  { name: "Pure Gold Protein", prefixes: ["PGP", "Pure Gold"] },
  { name: "QNT", prefixes: ["Care by QNT"] },
  { name: "Rabeko", aliases: ["Rabeko Products"] },
  { name: "Raw Nutrition", prefixes: ["RAW"] },
  { name: "SmartShake" },
  { name: "The Six Pack Revolution", prefixes: ["SPR"] },
  { name: "Trained by JP", aliases: ["TBJP"], prefixes: ["TBJP", "Trained by JP Nutrition"] },
  { name: "Ultimate Nutrition", aliases: ["Ultimate Nut Exe"] },
  { name: "YAM Nutrition" },
  { name: "YAYA Kombucha", prefixes: ["YAYA"] },
  { name: "Zooo Nutrition" },
];

export interface Brand {
  name: string;
  /** Lower case with hyphens, the first part of every product key. */
  slug: string;
  /** Squashed spellings a title may open with, longest first. */
  prefixes: string[];
  /** Squashed spellings that identify the brand in a title with no brand label. */
  labels: string[];
}

function byLengthDescending(a: string, b: string): number {
  return b.length - a.length;
}

function toBrand(entry: BrandEntry): Brand {
  return {
    name: entry.name,
    slug: slugify(entry.name),
    prefixes: [entry.name, ...(entry.prefixes ?? [])].map(squash).sort(byLengthDescending),
    labels: [entry.name, ...(entry.aliases ?? [])].map(squash).sort(byLengthDescending),
  };
}

const LISTED = BRANDS.map(toBrand);
const BY_LABEL = new Map(LISTED.flatMap((brand) => brand.labels.map((label) => [label, brand])));

/** Long enough that one wrong letter is a typo and not another word. */
const TYPO_MIN_LENGTH = 7;
/** The most words a brand spelling spreads over, ex. "Trained by JP Nutrition". */
const MAX_PREFIX_WORDS = 4;

function digitsOf(text: string): string {
  return text.replace(/\D/g, "");
}

/** True for one wrong letter. A wrong digit is another brand, ex. "5% Nutrition" and "7Nutrition". */
function isTypoOf(actual: string, expected: string): boolean {
  return digitsOf(actual) === digitsOf(expected) && editDistance(actual, expected) <= 1;
}

/**
 * How many leading words spell one of the given names. Forgives one wrong
 * letter in a long name, ex. "Applied Nutriton".
 */
function leadingWords(words: string[], spellings: string[]): number {
  const openings = Array.from({ length: Math.min(MAX_PREFIX_WORDS, words.length) }, (_, index) =>
    words
      .slice(0, index + 1)
      .map(squash)
      .join(""),
  );
  for (const expected of spellings) {
    const exact = openings.indexOf(expected);
    if (exact >= 0) return exact + 1;
  }
  for (const expected of spellings) {
    if (expected.length < TYPO_MIN_LENGTH) continue;
    const typo = openings.findIndex((actual) => isTypoOf(actual, expected));
    if (typo >= 0) return typo + 1;
  }
  return 0;
}

/** How many leading words of a title are the brand and not the product. */
export function brandPrefixLength(words: string[], brand: Brand): number {
  return leadingWords(words, brand.prefixes);
}

/**
 * The brand behind a shop's own brand label. Without a label, a listed brand
 * that opens the title is used. Null when neither is found.
 */
export function resolveBrand(label: string | null, titleWords: string[]): Brand | null {
  if (label) return BY_LABEL.get(squash(label)) ?? toBrand({ name: label });
  return LISTED.find((brand) => leadingWords(titleWords, brand.labels) > 0) ?? null;
}
