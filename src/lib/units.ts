/**
 * How a pack's contents are measured. Offers are only ever ranked against
 * others of the same family. "volume" is a liquid sold by the bottle, ex. an
 * oil or drops, while "drinks" are cans and bottles counted one by one.
 */
export const UNIT_FAMILIES = ["weight", "count", "bars", "drinks", "volume"] as const;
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
 * - `borrowed`: the listing states no size, and `borrowSizes` took it from the
 *   same product listed elsewhere. Never stored in a snapshot.
 */
export const PACK_SIZE_FLAGS = [
  "ambiguous",
  "multiplier",
  "out-of-range",
  "suspect-multipack",
  "borrowed",
] as const;
export type PackSizeFlag = (typeof PACK_SIZE_FLAGS)[number];

/** How much one pack of an offer holds. */
export interface PackSize {
  family: UnitFamily;
  /** In the family's base unit: grams for weight, millilitres for volume, items for the rest. */
  amount: number;
  /** Size of one item inside a multipack, ex. a 60g bar in a box of 12. */
  each?: { value: number; unit: "g" | "ml" };
}

/**
 * A pack size as it ends a product key, ex. "2kg", "1-6kg", "500ml", "60-count"
 * or "12-drinks-330ml". A can's volume counts, since 330ml and 500ml are two products.
 */
export function packSizeSlug({ family, amount, each }: PackSize): string {
  if (family === "weight") {
    return (amount >= 1000 ? `${amount / 1000}kg` : `${amount}g`).replace(".", "-");
  }
  if (family === "volume") {
    return (amount >= 1000 ? `${amount / 1000}l` : `${amount}ml`).replace(".", "-");
  }
  if (family === "count") return `${amount}-count`;
  const items = `${amount}-${amount === 1 ? family.slice(0, -1) : family}`;
  return each ? `${items}-${each.value}${each.unit}` : items;
}
