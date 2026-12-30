import type { CategoryId } from "../model/categories.ts";
import type { Form, PackSize, UnitFamily } from "../model/units.ts";

/** The amounts offered in the Amount control for one unit family, and how its unit price reads. */
export interface AmountPresets {
  /** Target amounts in the family's base unit: grams for weight, millilitres for volume, items for the rest. */
  presets: readonly number[];
  /** The preset selected until the visitor picks another. */
  default: number;
  /** How many base units the supporting unit price covers, ex. 100 for "per 100g". */
  unitBasis: number;
  /** What follows "per" in the unit price, ex. "100g" or "capsule". */
  unitLabel: string;
}

/** From design.md's amount model. A weight target of 1000 means 1kg. */
export const AMOUNT_PRESETS: Record<UnitFamily, AmountPresets> = {
  weight: { presets: [250, 500, 1000, 2000], default: 1000, unitBasis: 100, unitLabel: "100g" },
  count: {
    presets: [30, 60, 90, 120, 180, 240],
    default: 120,
    unitBasis: 1,
    unitLabel: "capsule",
  },
  bars: { presets: [1, 12, 24], default: 12, unitBasis: 1, unitLabel: "bar" },
  drinks: { presets: [1, 12, 24], default: 12, unitBasis: 1, unitLabel: "drink" },
  volume: { presets: [100, 250, 500, 1000], default: 500, unitBasis: 100, unitLabel: "100ml" },
};

const COUNT_NOUNS: Partial<Record<Form, string>> = {
  tablets: "tablets",
  softgels: "softgels",
  gummies: "gummies",
};

/** The categories sold by the bag of 4kg and up. Nothing else comes in packs much over 2kg. */
const LARGE_PACK_CATEGORIES: ReadonlySet<string | null> = new Set(["protein", "mass-gainers"]);
const LARGE_AMOUNTS = [4000, 6000];

/**
 * The amounts to offer in a category.
 *
 * @param category Null, or a list that mixes them, for products of no one category.
 */
export function presetsIn(
  family: UnitFamily,
  category: CategoryId | "all" | "favourites" | null,
): readonly number[] {
  const { presets } = AMOUNT_PRESETS[family];
  return family === "weight" && LARGE_PACK_CATEGORIES.has(category)
    ? [...presets, ...LARGE_AMOUNTS]
    : presets;
}

/**
 * The presets worth offering for one product. Any amount below its smallest
 * pack costs the same one pack, so of those only the nearest preset is kept.
 *
 * @param smallestPack The smallest pack the product comes in, in the family's base unit.
 */
export function presetsFrom(presets: readonly number[], smallestPack: number): readonly number[] {
  const nearest = presets.findLastIndex((preset) => preset <= smallestPack);
  return presets.slice(Math.max(nearest, 0));
}

/** What it takes to reach a target amount with whole packs of one offer. */
export interface Plan {
  /** Whole packs to buy. Never less than one. */
  packs: number;
  /** Total amount bought, in the family's base unit. */
  got: number;
  /** How far `got` goes past the target. */
  over: number;
  /** Price of all the packs together. */
  costCents: number;
}

/**
 * Works out how many whole packs reach the target and what they cost. Packs are
 * never split, so a 300g pack against a 1kg target gives 4 packs and 200g over.
 */
export function planFor(packAmount: number, priceCents: number, target: number): Plan {
  const packs = Math.max(1, Math.ceil(target / packAmount));
  const got = packs * packAmount;
  return { packs, got, over: got - target, costCents: packs * priceCents };
}

/**
 * Sort order for a results list: the cheapest way to reach the target first, and
 * on equal cost the one that gives the most. Offers without a plan go last.
 */
export function compareByCost(a: Plan | null, b: Plan | null): number {
  if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);
  return a.costCents - b.costCents || b.got - a.got;
}

/** Price for the family's unit basis, ex. per 100g or per capsule. May be a fraction of a cent. */
export function unitPriceCents(priceCents: number, size: PackSize): number {
  return (priceCents / size.amount) * AMOUNT_PRESETS[size.family].unitBasis;
}

/**
 * Writes an amount the way a shopper would, ex. "250g", "1.2kg", "500ml" or "90 softgels".
 * Counts are called capsules unless the form says otherwise.
 */
export function formatAmount(amount: number, family: UnitFamily, form?: Form | null): string {
  switch (family) {
    case "weight":
      return amount < 1000 ? `${amount}g` : `${Number((amount / 1000).toFixed(2))}kg`;
    case "count":
      return `${amount} ${(form && COUNT_NOUNS[form]) ?? "capsules"}`;
    case "bars":
      return amount === 1 ? "1 bar" : `${amount} bars`;
    case "drinks":
      return amount === 1 ? "1 drink" : `${amount} drinks`;
    case "volume":
      return amount < 1000 ? `${amount}ml` : `${Number((amount / 1000).toFixed(2))}L`;
  }
}

/** The amount in one pack, ex. "500g". */
export function formatPackSize(size: PackSize, form?: Form | null): string {
  return formatAmount(size.amount, size.family, form);
}

/**
 * "2 × 500g" when it lands exactly, "4 × 300g = 1.2kg" when several packs
 * overshoot. A count names its item once, ex. "2 × 90 = 180 softgels".
 */
export function makeUp(plan: Plan, size: PackSize, form?: Form | null): string {
  const pack = formatPackSize(size, form);
  if (plan.over === 0 || plan.packs === 1) return `${plan.packs} × ${pack}`;
  const isMeasured = size.family === "weight" || size.family === "volume";
  const got = formatAmount(plan.got, size.family, form);
  return `${plan.packs} × ${isMeasured ? pack : size.amount} = ${got}`;
}
