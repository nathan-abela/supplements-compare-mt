import type { ShopId } from "../../src/lib/shops.ts";
import { BUNDLE, offer, SKIP } from "../offer-parts.ts";
import type { Classification, Rule } from "../offer-parts.ts";

export interface WooLabels {
  /** Category names, lower case. */
  names: string[];
  /** Category paths as the shop nests them, ex. "protein/whey-protein-powders". */
  paths: string[];
  hasBrand: boolean;
}

type WooShopId = Extract<ShopId, "mes" | "ntx">;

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
  [/^performance\/creatine/, ["creatine", null]],
  [/^performance\/pre-workout/, ["pre-workout", null]],
  [/^protein\/ready-to-drink/, ["drinks", "drink"]],
  [/^performance\/(?:energy-)?drinks/, ["drinks", "drink"]],
  [/^protein\//, ["protein", "powder"]],
  [/^diet-weight-management\/meal-replacements/, ["protein", "powder"]],
  [/^performance\/amino-acids/, ["amino-acids", null]],
  [/^performance\/(?:energy-endurance|hydration-electrolytes)/, ["endurance", null]],
  [/^diet-weight-management\//, ["weight-management", null]],
  [/^healthy-foods-snacks\/cookies-wafers/, ["bars-snacks", "bar"]],
  [/^healthy-foods-snacks\/(?:sauces-syrups|cooking-sprays)/, "skip"],
  [/^healthy-foods-snacks\//, ["bars-snacks", "other"]],
  [/^(?:health-wellness|muscle-building-performance)\//, ["vitamins", null]],
  [/^accessories\//, ["accessories", "other"]],
];

function classifyElite(labels: WooLabels): Classification {
  if (labels.names.includes("bundles")) return BUNDLE;
  return toClassification(firstMatch(labels.paths, ELITE_PATHS));
}

const NUTRITIX_NAMES: [pattern: RegExp, rule: Rule][] = [
  [/^creatine$/, ["creatine", null]],
  [/^protein$/, ["protein", "powder"]],
  [/^(?:arginine|aakg|l-glutamine)$/, ["amino-acids", null]],
  [/^pre workout booster$/, ["pre-workout", null]],
  [/^(?:health|wellness)$/, ["vitamins", null]],
  [/^amino acids$/, ["amino-acids", null]],
];

/** Nutritix still lists its theme's demo products. Only real ones carry a brand. */
function classifyNutritix(labels: WooLabels): Classification {
  if (!labels.hasBrand) return SKIP;
  return toClassification(firstMatch(labels.names, NUTRITIX_NAMES));
}

const CLASSIFIERS: Record<WooShopId, (labels: WooLabels) => Classification> = {
  mes: classifyElite,
  ntx: classifyNutritix,
};

function isWooShop(shop: ShopId): shop is WooShopId {
  return shop in CLASSIFIERS;
}

/** Decides from a shop's own categories what a product is and where it belongs. */
export function classifyWoo(shop: ShopId, labels: WooLabels): Classification {
  if (!isWooShop(shop)) throw new Error(`No WooCommerce rules for ${shop}`);
  return CLASSIFIERS[shop](labels);
}
