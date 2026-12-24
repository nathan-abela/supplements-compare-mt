import { offer, SKIP } from "../offer-parts.ts";
import type { Classification, Rule } from "../offer-parts.ts";

/** Brand names the shop shortens or spells in several ways, by their lower-case spelling. */
const BRAND_NAMES: Record<string, string> = {
  pn: "Pure Nutrition",
  bearfitness: "Bearfitness",
  "delicious&nutritious": "Delicious & Nutritious",
  "diet food": "Diet-Food",
  "hs labs": "HS Labs",
  xtend: "Xtend",
};

/** Writes out a brand the shop shortens, ex. "PN" for Pure Nutrition. */
export function brandName(label: string): string {
  return BRAND_NAMES[label.toLowerCase()] ?? label;
}

/** Names the shop cuts down to a word the matcher drops, with the name they stand for. */
const SHORT_NAMES: [pattern: RegExp, name: string][] = [[/^rtd\b/i, "Protein Shake RTD"]];

/** Writes out a product name the shop shortens, ex. "RTD 330ml" for a protein shake. */
export function productName(name: string): string {
  const short = SHORT_NAMES.find(([pattern]) => pattern.test(name));
  return short ? name.replace(short[0], short[1]) : name;
}

/**
 * What a product's name says it is, brand included, checked in order. The shop's top
 * categories are too broad to tell a protein bar from a tub of whey, and its
 * newest products have none. Flavours name foods too, ex. "Vanilla Ice Cream",
 * so tubs of protein are settled before snacks.
 */
const NAME_RULES: [pattern: RegExp, rule: Rule][] = [
  [/^nebbia\b|\bt-shirt\b|\bsponge\b|\brefundable deposit\b|^product for testing$/, "skip"],
  // Nose strips and mouth tape.
  [/^guds(?:lip|port)\b/, ["accessories", "other"]],
  [
    /\b(?:pasta|spaghetti|fett?uc+ine|noodles?|ramen|xylitol|syrup|sauce|flour|coconut sugar|cooking spray|mineral water)\b|\b(?:konjac|veggie) rice\b|\btea\b.*\bbags\b/,
    "skip",
  ],
  [
    /\b(?:shaker|(?:water|energy) bottle|water jug|stacker cups|silo|backpack|belt|gloves|lifting straps|(?:knee|elbow|wrist) wraps|ankle cuff|bar pad|(?:pull|push) up bar|(?:jump|triceps) rope|foam roller|hand grip|elastic band|cable set|training (?:set|hook|gym ball))\b/,
    ["accessories", "other"],
  ],
  [/\bcoffee\b.*\bpods\b/, ["bars-snacks", "other"]],
  [
    /^gatorade\b|\b(?:rtd|protein water|energy drink|sparkling energy|sports drink|coconut water|protein shake)\b|\b(?:bcaa|amino energy)\b.*\b\d{3} ?ml\b/,
    ["drinks", "drink"],
  ],
  [/\bbar\b|\bnatural protein \(vegan\)|\bprotein\+ crisp\b/, ["bars-snacks", "bar"]],
  [/\bcreatine gummies\b/, ["creatine", "gummies"]],
  [/\bcreatine\b|\bkre-?alkalyn\b/, ["creatine", null]],
  [
    /\b(?:whey|casein|nitro ?tech|syntha-6|mass|gainer|incredibulk|muscle fuel|diet fuel|(?:beef|plant|pea|clear|vegan) protein(?! oatmeal))\b/,
    ["protein", "powder"],
  ],
  [
    /\b(?:bread|pancake|waffle|wafer|oats?|oatmeal|spread|creme|ice cream|donut|cookies|crunchies|sticks|wraps|rolls|chips|jerky|butter|mousse|muesli|bites|chia seeds)\b/,
    ["bars-snacks", "other"],
  ],
  [/\bpre.?workout\b|\bno xplode\b/, ["pre-workout", null]],
  [
    /\b(?:bcaa|eaa|glutamine|amino|hmb|aakg|arginine|beta-alanine|taurine)\b/,
    ["amino-acids", null],
  ],
  [/\b(?:gel|powergel (?:original|fruit|hydro))\b/, ["endurance", "liquid"]],
  [/\bfuel cubes\b|\bpowergel shots\b/, ["endurance", "gummies"]],
  [/electrolytes?\b|\b(?:hydration|isoactive|iso fuel|caffeine)\b/, ["endurance", null]],
  [
    /\bcollagen\b(?!.*\b\d{3} ?ml\b)|\b(?:vitamins?|magnesium|glucosamine|greens|fibers|spirulina|kale|mct oil)\b|biotic\b/,
    ["vitamins", null],
  ],
];

/** The shop's top categories, for a product whose name decides nothing. Checked in order. */
const CATEGORY_RULES: [category: string, rule: Rule][] = [
  ["accessories", ["accessories", "other"]],
  ["vitamins_health", ["vitamins", null]],
  ["protein", ["protein", "powder"]],
  ["weight_management", ["weight-management", null]],
  ["drinks", ["drinks", "drink"]],
  ["food", ["bars-snacks", "other"]],
  ["supplements", [null, null]],
];

/** What a product with no category and no telling name is, when it comes as pills. */
const PILLS = /\b\d*(?:v?caps|capsules|tabs|tablets|gummies)\b/;

/** Decides from a product's name and the shop's top categories what it is and where it belongs. */
export function classifyOpenCart(categories: string[], name: string): Classification {
  const text = name.toLowerCase();
  const rule =
    NAME_RULES.find(([pattern]) => pattern.test(text))?.[1] ??
    CATEGORY_RULES.find(([category]) => categories.includes(category))?.[1] ??
    (PILLS.test(text) ? (["vitamins", null] satisfies Rule) : null);
  if (rule === "skip") return SKIP;
  return rule ? offer(rule[0], rule[1]) : offer(null);
}
