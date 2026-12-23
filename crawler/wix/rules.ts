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

/** Decides from J Supps' categories what a product is and where it belongs. */
export function classifyWix(categories: string[]): Classification {
  const names = categories.map((name) => name.toLowerCase());
  if (names.some((name) => /bundles?$/.test(name))) return BUNDLE;
  const match = TYPE_CATEGORIES.find(([type]) => names.includes(type));
  return match ? offer(match[1][0], match[1][1]) : offer(null);
}
