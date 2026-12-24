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

type WooShopId = Extract<ShopId, "malta-elite-supps">;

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

const CLASSIFIERS: Record<WooShopId, (labels: WooLabels) => Classification> = {
  "malta-elite-supps": classifyElite,
};

function isWooShop(shop: ShopId): shop is WooShopId {
  return shop in CLASSIFIERS;
}

/** Decides from a shop's own title and categories what a product is and where it belongs. */
export function classifyWoo(shop: ShopId, labels: WooLabels): Classification {
  if (!isWooShop(shop)) throw new Error(`No WooCommerce rules for ${shop}`);
  return CLASSIFIERS[shop](labels);
}
