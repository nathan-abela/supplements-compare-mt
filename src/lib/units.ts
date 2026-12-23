/**
 * How a pack's contents are measured. Offers are only ever ranked against
 * others of the same family.
 */
export const UNIT_FAMILIES = ["weight", "count", "bars", "drinks"] as const;
export type UnitFamily = (typeof UNIT_FAMILIES)[number];

/** What the product physically is. "other" covers snacks and accessories. */
export const FORMS = [
  "powder",
  "capsules",
  "tablets",
  "softgels",
  "gummies",
  "bar",
  "drink",
  "liquid",
  "other",
] as const;
export type Form = (typeof FORMS)[number];

/**
 * Doubts about a pack size that was read from text:
 * - `ambiguous`: the text held several different sizes
 * - `multiplier`: the size was multiplied, ex. "x2" or "box of 6"
 * - `out-of-range`: the size is implausible for its family
 * - `suspect-multipack`: the title names a box but the price fits one item
 */
export const PACK_SIZE_FLAGS = [
  "ambiguous",
  "multiplier",
  "out-of-range",
  "suspect-multipack",
] as const;
export type PackSizeFlag = (typeof PACK_SIZE_FLAGS)[number];

/** How much one pack of an offer holds. */
export interface PackSize {
  family: UnitFamily;
  /** In the family's base unit: grams for weight, items for the rest. */
  amount: number;
  /** Size of one item inside a multipack, ex. a 60g bar in a box of 12. */
  each?: { value: number; unit: "g" | "ml" };
}
