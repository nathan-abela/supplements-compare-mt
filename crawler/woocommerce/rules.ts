import type { ShopId } from "../../src/lib/shops.ts";
import { BUNDLE, offer, SKIP } from "../offer-parts.ts";
import type { Classification, Rule } from "../offer-parts.ts";

export interface WooLabels {
  title: string;
  /** Category names, lower case. */
  names: string[];
  /** Category paths as the shop nests them, ex. "protein/whey-protein-powders". */
  paths: string[];
}

type WooShopId = Extract<ShopId, "malta-elite-supps" | "supplements-malta">;

function firstMatch(labels: string[], rules: [pattern: RegExp, rule: Rule][]): Rule | null {
  for (const [pattern, rule] of rules) {
    if (labels.some((label) => pattern.test(label))) return rule;
  }
  return null;
}

function toClassification(rule: Rule | null): Classification {
  if (rule === "skip") return SKIP;
  return rule ? offer(rule[0], rule[1]) : offer(null);
}

/** Checked in order, since one product sits in several categories. */
const ELITE_PATHS: [pattern: RegExp, rule: Rule][] = [
  [/^brands\/yaya-kombucha$/, ["drinks", "drink"]],
  [/^performance\/creatine/, ["creatine", null]],
  [/^performance\/pre-workout/, ["pre-workout", null]],
  [/^protein\/ready-to-drink/, ["drinks", "drink"]],
  [/^performance\/(?:energy-)?drinks/, ["drinks", "drink"]],
  [/^protein\//, ["protein", "powder"]],
  [/^diet-weight-management\/meal-replacements/, ["protein", "powder"]],
  [/^performance\/amino-acids/, ["amino-acids", null]],
  [/^performance\/(?:energy-endurance|hydration-electrolytes)/, ["endurance", null]],
  [/^diet-weight-management(?:\/|$)/, ["weight-management", null]],
  [/^healthy-foods-snacks\/cookies-wafers/, ["bars-snacks", "bar"]],
  [/^healthy-foods-snacks\/(?:sauces-syrups|cooking-sprays)/, "skip"],
  [/^healthy-foods-snacks\//, ["bars-snacks", "other"]],
  [/^(?:health-wellness|muscle-building-performance)(?:\/|$)/, ["vitamins", null]],
  [/^accessories\//, ["accessories", "other"]],
  [/^christmas-gifts$/, ["bars-snacks", "other"]],
];

/** The shop files its gift vouchers under "Bundles". */
function classifyElite(labels: WooLabels): Classification {
  if (/gift voucher/i.test(labels.title)) return SKIP;
  if (labels.names.includes("bundles")) return BUNDLE;
  return toClassification(firstMatch(labels.paths, ELITE_PATHS));
}

/** What a step of a shop's rules reads: the product's title, or its category paths. */
type Step = [on: "title" | "path", pattern: RegExp, rule: Rule];

/**
 * Supplements Malta files one product under many categories, ex. a whey under
 * amino acids and creatine, so its titles are read before its broad labels.
 * Checked in order. "muscle-builders" and "specialty-products" say too little
 * and are left out.
 */
const SUPPLEMENTS_MALTA_STEPS: Step[] = [
  ["path", /^accessories\//, ["accessories", "other"]],
  [
    "title",
    /\b(?:belt|gloves|strap|wrap|bandage|sack|bag|jug|pill box|face mask|book|grip pad)\b/,
    ["accessories", "other"],
  ],
  ["path", /^protein-bars$/, ["bars-snacks", "bar"]],
  [
    "title",
    /\b(?:peanut butter|pudding|pancake|protein dream|oat(?:meal|s)?)\b/,
    ["bars-snacks", "other"],
  ],
  [
    "title",
    /\b(?:testo|tribu|hormone|daa|nac|zinc|magnesium|(?:multi)?vitamins?|one a day)\b/,
    ["vitamins", null],
  ],
  ["title", /\bcreatine\b|\bcrea-/, ["creatine", null]],
  [
    "title",
    /^(?!.*\bwhey\b).*\b(?:bcaa|eaa|aminos?|ami-no|glutamine|hmb|arginine|tryptophan|tyrosine|citrulline|beta alanine)\b/,
    ["amino-acids", null],
  ],
  ["title", /\bnitrox\b/, ["pre-workout", null]],
  ["title", /\b(?:maltodextrin|dextrin|vitargo|supercarb|isotec)\b/, ["endurance", null]],
  ["path", /^(?:preworkouts|nitric-oxide)$/, ["pre-workout", null]],
  [
    "path",
    /^(?:whey-protein-concentrate|protein-formulas|isolate-protein|combined-whey-isolateconcentrate|vegetable-proteins|specialty-products\/isolate|muscle-gainers|meal-replacement(?:-powders-mrp(?:\/weight-gainers)?)?)$/,
    ["protein", "powder"],
  ],
  ["path", /^creatine-/, ["creatine", null]],
  [
    "path",
    /^(?:vitamin-mineral-joint-formulas|joint-support|daily-multi-vitamins|omega-3-and-efas|co-q10)$/,
    ["vitamins", null],
  ],
  [
    "path",
    /^(?:amino-powders(?:\/bcaa)?|amino-acid-formulas|glutamine(?:-formulas)?|eaas|free-amino-acids|taurine|citrulline|beta-alanine)$/,
    ["amino-acids", null],
  ],
  [
    "path",
    /^(?:weight-management|carnitine-formulas|green-coffee|hca)$/,
    ["weight-management", null],
  ],
  [
    "path",
    /^(?:isotonic-drinks|carbohydrates(?:\/simple-carbohydrates)?|vitargo)$/,
    ["endurance", null],
  ],
  [
    "path",
    /^(?:energizers|guarana-caffeine|recovery-support|herbal-supplements|herbal-extracts|ginseng|saw-palmetto|shark-cartilage|digestive-support|oil|herbal-water-balance|scitec-essentials|functional-food|super-food)$/,
    ["vitamins", null],
  ],
];

/**
 * A bundle is told by its title: the shop files some under no category, names
 * two products joined by a plus, and keeps a plain tub under "bundles".
 */
const BUNDLE_TITLE = /\bbundle\b|\bstarter.?pack\b|\d\s*k?g\s*\+\s/i;

function classifySupplementsMalta(labels: WooLabels): Classification {
  if (BUNDLE_TITLE.test(labels.title)) return BUNDLE;
  const title = labels.title.toLowerCase();
  const step = SUPPLEMENTS_MALTA_STEPS.find(([on, pattern]) =>
    on === "title" ? pattern.test(title) : labels.paths.some((path) => pattern.test(path)),
  );
  return toClassification(step?.[2] ?? null);
}

const CLASSIFIERS: Record<WooShopId, (labels: WooLabels) => Classification> = {
  "malta-elite-supps": classifyElite,
  "supplements-malta": classifySupplementsMalta,
};

/** Brands a shop names only in its titles and descriptions, the first match winning. */
const BRANDS_IN_TEXT: Partial<Record<ShopId, [pattern: RegExp, brand: string][]>> = {
  "supplements-malta": [
    [/biotech\s?usa/i, "BioTechUSA"],
    [/scitec/i, "Scitec Nutrition"],
  ],
};

/**
 * The brand a shop states in words where it has no brand field. The title is
 * read before the description, which may name a second brand in passing.
 */
export function brandInText(shop: ShopId, title: string, description: string): string | null {
  const brands = BRANDS_IN_TEXT[shop] ?? [];
  for (const text of [title, description]) {
    const named = brands.find(([pattern]) => pattern.test(text));
    if (named) return named[1];
  }
  return null;
}

function isWooShop(shop: ShopId): shop is WooShopId {
  return shop in CLASSIFIERS;
}

/** Decides from a shop's own title and categories what a product is and where it belongs. */
export function classifyWoo(shop: ShopId, labels: WooLabels): Classification {
  if (!isWooShop(shop)) throw new Error(`No WooCommerce rules for ${shop}`);
  return CLASSIFIERS[shop](labels);
}
