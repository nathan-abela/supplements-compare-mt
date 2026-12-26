import type { ShopId } from "../../src/lib/model/shops.ts";
import { BUNDLE, offer } from "../offer-parts.ts";
import type { Classification, Rule } from "../offer-parts.ts";

/** J Supps' product categories, checked in order since a product sits in several. */
const TYPE_CATEGORIES: [name: string, rule: Exclude<Rule, "skip">][] = [
  ["creatine", ["creatine", null]],
  ["pre-workout", ["pre-workout", null]],
  ["protein", ["protein", "powder"]],
  ["amino acids", ["amino-acids", null]],
  ["snacks", ["bars-snacks", null]],
  ["health and wellness", ["vitamins", null]],
  ["accessories", ["accessories", "other"]],
];

/** Categories that group products for the shop window and say nothing about the product. */
const PROMO_CATEGORY =
  /products$|bundles?$|best sellers|double up|free|offers?|sale|xmas|christmas/i;

function isTypeCategory(name: string): boolean {
  return TYPE_CATEGORIES.some(([type]) => type === name.toLowerCase());
}

/** J Supps files each brand as a category, next to its type and promotion categories. */
export function brandCategory(categories: string[]): string | null {
  return categories.find((name) => !isTypeCategory(name) && !PROMO_CATEGORY.test(name)) ?? null;
}

function classifyByCategory(categories: string[]): Classification {
  const names = categories.map((name) => name.toLowerCase());
  if (names.some((name) => /bundles?$/.test(name))) return BUNDLE;
  const match = TYPE_CATEGORIES.find(([type]) => names.includes(type));
  return match ? offer(match[1][0], match[1][1]) : offer(null);
}

/**
 * Top Supplements Malta files nothing under a category, so its titles say
 * what a product is. Checked in order and before the shared title rules: a
 * tub sold with free gifts first, then snacks, since both name a protein.
 */
const TOP_SUPPLEMENTS_TITLES: [pattern: RegExp, rule: Exclude<Rule, "skip">][] = [
  [/protein \d+ ?kg \+/i, ["protein", "powder"]],
  [/\bbars?\b|barpro/i, ["bars-snacks", "bar"]],
  [
    /brownie|muffin|flapjack|wafer|cookie|pancake|buenissimo|yippie|oat ?m|ricemash|rice flour|peanut butter|cacahuete/i,
    ["bars-snacks", "other"],
  ],
  [/protein shake/i, ["drinks", "drink"]],
  [/pre-?work ?out|nitric oxide/i, ["pre-workout", null]],
  [/\bcrea\b/i, ["creatine", null]],
  [/gainer|gain mass|furiux mass|mega mass 4000/i, ["protein", "powder"]],
  [/protein|whey|casein|peptibeef|iso hydro|vegan (?:80|pro)\b/i, ["protein", "powder"]],
  [/vitargo|maltox|glycodex|isotonic|caffeine/i, ["endurance", null]],
  [
    /burn|thermocore|lipidrol|carni|\bcla\b|carb blocker|slim|diuretic|max ?cut|max shape|diet fuel/i,
    ["weight-management", null],
  ],
  [
    /arginine|\barg\b|citrul|lysine|\bhmb\b|a-akg|\bamino\b|m\.a\.p\.|\bdaa\b|taurine/i,
    ["amino-acids", null],
  ],
  [
    /\bzma\b|zinc|calcium|\bca\+|magne|potassium|chromium|\biron\b|multi ?vit|\bvita\b|vit&|b[- ]complex|melaton|sleep|\bgaba\b|tribu|testo|test ?v3|maximum gh|glucosamine|osteo|join protect|liver|d-tox|immun|probio|\bnac\b|krill|fish oil|greens|shilajit|hair|skin|beauty|enzym|digezyme|psyllium|inositol|\bala\b|cortisol|ph active|oryzanol|astragalus/i,
    ["vitamins", null],
  ],
];

function classifyTopSupplements(title: string): Classification {
  const rule = TOP_SUPPLEMENTS_TITLES.find(([pattern]) => pattern.test(title))?.[1];
  return rule ? offer(rule[0], rule[1]) : offer(null);
}

/**
 * Decides what a product is and where it belongs: J Supps from its
 * categories, Top Supplements Malta from its title.
 */
export function classifyWix(shop: ShopId, title: string, categories: string[]): Classification {
  return shop === "top-supplements-malta"
    ? classifyTopSupplements(title)
    : classifyByCategory(categories);
}
