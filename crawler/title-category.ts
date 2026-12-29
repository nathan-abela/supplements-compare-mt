import type { CategoryId } from "../src/lib/model/categories.ts";
import type { OfferClassification, Rule } from "./offer-parts.ts";

/** Jam sold as jam. In a title that also names one of these foods it is a flavour. */
const JAM =
  /^(?!.*\b(?:protein|whey|oats?|bars?|butter|cookies?|do(?:ugh)?nuts?)\b).*\bjams?(?![a-z])/;

/**
 * Gainers, which are mostly carbs, by the names shops sell them under. Some
 * shops label them and some file them with their proteins, so the name decides.
 * XXL's two post-workout powders are gainers by what is in them: 42g of carbs
 * to 19g of protein in 70g of Advanced Post Workout, and about 59g to 16g in
 * 100g of Muscle Grow.
 */
const MASS_GAINER =
  /\bmass\b|\bgainer\b|\bgain ?bolic\b|\bincredi ?bulk\b|\bmuscle (?:fuel|on)\b|\bbody ?builder\b|\bjumbo\b|\bvolumass\b|\bmyomax\b|\bbeef muscle\b|\badvanced post.?workout\b|\bmuscle grow\b/;

/**
 * Drinks for after a workout with as many carbs as protein or more, ex. 24g to
 * 21g in Applied Nutrition's. Some shops file them with their proteins.
 */
const RECOVERY_DRINK = /\brecovery\b|\bpro recover\b|\breco.?pro\b/;

/** Titles that say more than the label of the shop, since shops file these products differently. */
const OVERRIDES: [pattern: RegExp, rule: Rule][] = [
  [/\badvent calendar\b/, [null, "other"]],
  [/\bcream of rice\b/, ["bars-snacks", "other"]],
  [/\balpro drink\b/, ["drinks", "drink"]],
];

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
  [/\b(?:chips|noodles|cookies?|breakfast|(?:pea)?nut butter)\b/, ["bars-snacks", "other"]],
];

/**
 * The rule a title sets whatever the shop's own label says, or null. Jam is
 * skipped as sauces are, but only among snacks and unlabelled products, since
 * it is a flavour everywhere else.
 */
export function ruleOverLabel(title: string, labelled: OfferClassification): Rule | null {
  const text = title.toLowerCase();
  const canBeJam =
    labelled.form !== "bar" && (!labelled.category || labelled.category === "bars-snacks");
  if (canBeJam && JAM.test(text)) return "skip";
  return OVERRIDES.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/** The category of a product that is mostly something else than the protein it is filed under, or null. */
export function categoryBesideProtein(title: string): CategoryId | null {
  const text = title.toLowerCase();
  if (MASS_GAINER.test(text)) return "mass-gainers";
  return RECOVERY_DRINK.test(text) ? "endurance" : null;
}

/** The category and form a title points to, "skip" for food that is no supplement, or null. */
export function ruleFromTitle(title: string): Rule | null {
  const text = title.toLowerCase();
  return TITLE_RULES.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}
