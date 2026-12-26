import type { CategoryId } from "../../src/lib/model/categories.ts";
import type { ShopId } from "../../src/lib/model/shops.ts";
import type { Form } from "../../src/lib/model/units.ts";
import { BUNDLE, offer, SKIP } from "../offer-parts.ts";
import type { Classification, Rule } from "../offer-parts.ts";
import type { ShopifyProduct } from "./feed.ts";

type ShopifyShopId = Extract<
  ShopId,
  "protein-malta" | "prime-health" | "boost" | "supplemented-malta" | "titan-fuel" | "xxl-nutrition"
>;

/** The rest of the first tag with this prefix, ex. "whey protein" for "subtype_whey protein". */
function tagValue(tags: string[], prefix: string): string | null {
  const tag = tags.find((candidate) => candidate.startsWith(prefix));
  return tag ? tag.slice(prefix.length) : null;
}

/** Protein Malta's `Subtype_` tags, lower case. */
const PM_SUBTYPES: Record<string, Rule> = {
  "whey protein": ["protein", "powder"],
  "whey isolate": ["protein", "powder"],
  "whey complex": ["protein", "powder"],
  "casein protein": ["protein", "powder"],
  "vegan protein": ["protein", "powder"],
  "beef protein": ["protein", "powder"],
  "weight gainers": ["protein", "powder"],
  "meal replacements": ["protein", "powder"],
  creatine: ["creatine", null],
  preworkout: ["pre-workout", null],
  "amino acids": ["amino-acids", null],
  "postworkout recovery": ["endurance", null],
  "energy & endurance": ["endurance", null],
  endurance: ["endurance", null],
  "protein bars": ["bars-snacks", "bar"],
  "energy bars": ["bars-snacks", "bar"],
  "vegan bars": ["bars-snacks", "bar"],
  snacks: ["bars-snacks", "other"],
  "protein cookies": ["bars-snacks", "other"],
  "protein chips": ["bars-snacks", "other"],
  "protein creams & nut butters": ["bars-snacks", "other"],
  desserts: ["bars-snacks", "other"],
  breakfast: ["bars-snacks", "other"],
  "shakers & bottles": ["accessories", "other"],
  "zero sauces": "skip",
  "cooking sprays": "skip",
  honey: "skip",
  "food & snacks": "skip",
  apparel: "skip",
  books: "skip",
  other: "skip",
};

/**
 * Fallback on Protein Malta's broader `Type_` tag when the subtype is unknown.
 * Newer products carry the same words as a bare tag, ex. "PROTEIN".
 */
const PM_TYPES: Record<string, CategoryId> = {
  protein: "protein",
  "vitamins & health": "vitamins",
  "weight management": "weight-management",
  accessories: "accessories",
  "foods snacks & protein bars": "bars-snacks",
};

/**
 * Protein Malta labels every product with `Type_` and `Subtype_` tags, and its
 * drinks with a `multiplier-N` tag that holds the real number of containers.
 */
function classifyProteinMalta(product: ShopifyProduct, tags: string[]): Classification {
  const type = tagValue(tags, "type_");
  if (type === "bundles" || product.product_type === "Bundle") return BUNDLE;
  if (/gift card|t-?\s?shirt/i.test(product.title)) return SKIP;

  const containers = Number(tagValue(tags, "multiplier-")) || null;
  if (type === "drinks") return offer("drinks", "drink", containers);

  const rule = PM_SUBTYPES[tagValue(tags, "subtype_") ?? ""];
  if (rule === "skip") return SKIP;
  if (rule) return offer(rule[0], rule[1], containers);
  const broad = PM_TYPES[type ?? ""] ?? tags.map((tag) => PM_TYPES[tag]).find(Boolean);
  return offer(broad ?? null, null, containers);
}

/** Supplemented Malta's product types, lower case. */
const SM_TYPES: Record<string, Rule> = {
  proteins: ["protein", null],
  "pre-workouts": ["pre-workout", null],
  creatine: ["creatine", null],
  "bcaa/aminos": ["amino-acids", null],
  "vitamins & minerals": ["vitamins", null],
  "fat burners": ["weight-management", null],
  snacks: ["bars-snacks", null],
  accessories: ["accessories", "other"],
  apparel: "skip",
};

function classifySupplementedMalta(product: ShopifyProduct, tags: string[]): Classification {
  const type = product.product_type.toLowerCase();
  if (type === "bundles" || tags.includes("bundle")) return BUNDLE;
  if (tags.includes("protein bars")) return offer("bars-snacks", "bar");
  const rule = SM_TYPES[type];
  if (rule === "skip") return SKIP;
  return rule ? offer(rule[0], rule[1]) : offer(null);
}

/** Boost states the form as a tag. */
const BOOST_FORMS: Record<string, Form> = {
  "veg capsules": "capsules",
  capsules: "capsules",
  softgels: "softgels",
  "veg softgel": "softgels",
  tablets: "tablets",
  chewables: "tablets",
  lozenges: "tablets",
  gummies: "gummies",
  powder: "powder",
  sachet: "powder",
  liquid: "liquid",
};

/** Checked in order against Boost's product type and tags. Anything else is a vitamin. */
const BOOST_CATEGORIES: [pattern: RegExp, category: CategoryId][] = [
  [/^creatine$/, "creatine"],
  [/protein/, "protein"],
  [/^pre[- ]?workout$/, "pre-workout"],
  [/^(?:bcaa|bcaa's & eaa's|amino acids|l-glutamine)$/, "amino-acids"],
  [/^(?:electrolytes|strength & hydration)$/, "endurance"],
];

function classifyBoost(product: ShopifyProduct, tags: string[]): Classification {
  // Some of its bundles lack the tag.
  if (tags.includes("bundles") || /\bbundle$/i.test(product.title.trim())) return BUNDLE;
  const type = product.product_type.toLowerCase();
  if (type === "pets" || tags.some((tag) => /^(?:dogs|cats|pets)$/.test(tag))) return SKIP;
  if (tags.includes("accessories")) return offer("accessories", "other");

  const form = tags.map((tag) => BOOST_FORMS[tag]).find(Boolean) ?? null;
  const labels = [type, ...tags];
  const match = BOOST_CATEGORIES.find(([pattern]) => labels.some((label) => pattern.test(label)));
  return offer(match ? match[1] : "vitamins", form);
}

/** Prime Health's tags, checked in this order. */
const PH_TAGS: Record<string, Rule> = {
  type_accessory: ["accessories", "other"],
  protein_bars_sup: ["bars-snacks", "bar"],
  food_bars: ["bars-snacks", "bar"],
  whey_protein_sup: ["protein", "powder"],
  vegan_protein_sup: ["protein", "powder"],
  clear_protein_sup: ["protein", "powder"],
  diet_protein_sup: ["protein", "powder"],
  mass_gainer_sup: ["protein", "powder"],
  creatine_sup: ["creatine", null],
  preworkout_sup: ["pre-workout", null],
  amino_acids_sup: ["amino-acids", null],
  hydration_sup: ["endurance", null],
  multivitamins_sup: ["vitamins", null],
  collagen_sup: ["vitamins", null],
};

/** Prime Health is a general health shop, so only its sports and supplement tags are kept. */
function classifyPrimeHealth(product: ShopifyProduct, tags: string[]): Classification {
  if (product.handle.endsWith("-bundle")) return BUNDLE;
  const isSports = tags.includes("cat_sports_nutrition");
  const isSupplement = tags.includes("cat_vitamins_supplements");
  if (!isSports && !isSupplement) return SKIP;
  for (const key of Object.keys(PH_TAGS)) {
    const rule = tags.includes(key) ? PH_TAGS[key] : undefined;
    if (rule && rule !== "skip") return offer(rule[0], rule[1]);
  }
  return offer(isSupplement ? "vitamins" : null);
}

/**
 * Titan Fuel's feed has almost no types, so its titles say what a product is.
 * These are the titles the shared title rules place wrongly or not at all, ex.
 * "ABE Shaker" among pre-workouts.
 */
const TITAN_FUEL_TITLES: [pattern: RegExp, rule: Exclude<Rule, "skip">][] = [
  [/shakers?|bottle|\bjug\b/i, ["accessories", "other"]],
  [/\bc4 original\b/i, ["pre-workout", null]],
  [/\bprotein\b|critical mass/i, ["protein", "powder"]],
  [/\bamino\b/i, ["amino-acids", null]],
  [/\bcla\b/i, ["weight-management", null]],
  [/\bzinc\b|\bzma\b|glucosamine|vita-min/i, ["vitamins", null]],
];

function classifyTitanFuel(product: ShopifyProduct): Classification {
  if (/\bstack$/i.test(product.title.trim())) return BUNDLE;
  const rule = TITAN_FUEL_TITLES.find(([pattern]) => pattern.test(product.title))?.[1];
  return rule ? offer(rule[0], rule[1]) : offer(null);
}

/**
 * XXL Nutrition Malta's feed has no types and no tags, so its titles say what
 * a product is. Checked in order and before the shared title rules: a can of
 * pre-workout stays a pre-workout, and a protein bar or drink is no powder.
 */
const XXL_NUTRITION_TITLES: [pattern: RegExp, rule: Rule][] = [
  [/syrup|sauce|flavor (?:drops|powder)/i, "skip"],
  [/shaker|glass|tower|wraps|straps/i, ["accessories", "other"]],
  [/pre.?workout|unleash/i, ["pre-workout", null]],
  [/\bbars?\b/i, ["bars-snacks", "bar"]],
  [
    /waffle|cookie|pancakes|spread|\boats\b|rice powder|granola|bites|chips|protein cream/i,
    ["bars-snacks", "other"],
  ],
  [/\bdrinks?\b|lemonade|protein water/i, ["drinks", "drink"]],
  [/post.?workout|protein|gainer/i, ["protein", "powder"]],
  [/diet shake|fat metabolic|glucomannan|green tea/i, ["weight-management", null]],
  [
    /amino|citrulline|arginine|leucine|beta alanine|taurine|theanine|tryptophan/i,
    ["amino-acids", null],
  ],
  [/isotonic|intra workout|dextro|caffeine/i, ["endurance", null]],
  [
    /5-htp|astaxanthin|biotin|cordyceps|curcumin|enzymes|greens|glucosamine|hair|krill|lactase|lion's mane|melatonin|multivit|\bnac\b|psyllium|shilajit|spirulina|test support|tribulus|joint support|zinc|betaine/i,
    ["vitamins", null],
  ],
];

function classifyXxlNutrition(product: ShopifyProduct): Classification {
  if (/\bcombi\b/i.test(product.title)) return BUNDLE;
  const rule = XXL_NUTRITION_TITLES.find(([pattern]) => pattern.test(product.title))?.[1];
  if (rule === "skip") return SKIP;
  return rule ? offer(rule[0], rule[1]) : offer(null);
}

const CLASSIFIERS: Record<
  ShopifyShopId,
  (product: ShopifyProduct, tags: string[]) => Classification
> = {
  "protein-malta": classifyProteinMalta,
  "supplemented-malta": classifySupplementedMalta,
  boost: classifyBoost,
  "prime-health": classifyPrimeHealth,
  "titan-fuel": classifyTitanFuel,
  "xxl-nutrition": classifyXxlNutrition,
};

function isShopifyShop(shop: ShopId): shop is ShopifyShopId {
  return shop in CLASSIFIERS;
}

/** Decides from a shop's own types and tags what a product is and where it belongs. */
export function classify(shop: ShopId, product: ShopifyProduct): Classification {
  if (!isShopifyShop(shop)) throw new Error(`No Shopify rules for ${shop}`);
  if (product.options.some((option) => option.name === "Denominations")) return SKIP;
  const tags = product.tags.map((tag) => tag.toLowerCase());
  return CLASSIFIERS[shop](product, tags);
}
