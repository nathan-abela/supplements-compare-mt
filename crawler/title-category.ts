import type { Rule } from "./offer-parts.ts";

/**
 * Where a title points, for a product its shop files under no category.
 * Checked in order, so a narrow word is caught before a broad one. Honey is
 * skipped, as it is at the shop that does label it.
 */
const TITLE_RULES: [pattern: RegExp, rule: Rule][] = [
  [/\bhoney\b/, "skip"],
  [/\b(?:protein|sparkling) water\b/, ["drinks", "drink"]],
  [/\bcollagen gel\b/, ["vitamins", "liquid"]],
  [/\bcreatine\b/, ["creatine", null]],
  [/\bpre.?workout\b|\babe\b/, ["pre-workout", null]],
  [/\b(?:bcaa|eaa|glycine|glutamine|d-aspartic)\b/, ["amino-acids", null]],
  [
    /\b(?:carb x|body ?fuel|fuel sprint|(?:energy|distance) gel|hydration|electrolytes?)\b|\bhydro/,
    ["endurance", null],
  ],
  [/\b(?:carnitine|synephrine)\b|\bap+etite reducer\b/, ["weight-management", null]],
  [
    /\b(?:collagen|vitamins?|k2|d3|q10|magnesium|berberine|ashwagandha|maca|omega|detox|mushroom)\b|biotic|\bglucose control\b|\bsugar stop\b/,
    ["vitamins", null],
  ],
  [/\b(?:tumbler|shaker|cup|bottle)\b/, ["accessories", "other"]],
  [
    /\b(?:whey|isolate|casein|iso.?xp|beef.?xp|gold standard)\b|\bprotein smoothie\b/,
    ["protein", "powder"],
  ],
  [
    /\bjams?(?![a-z])|\b(?:chips|noodles|cookies?|breakfast|cream of rice|(?:pea)?nut butter)\b/,
    ["bars-snacks", "other"],
  ],
];

/** The category and form a title points to, "skip" for food that is no supplement, or null. */
export function ruleFromTitle(title: string): Rule | null {
  const text = title.toLowerCase();
  return TITLE_RULES.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}
