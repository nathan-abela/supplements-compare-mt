import type { ShopId } from "../src/lib/shops.ts";

/** Brands a shop names only in its words and not in a brand field, the first match winning. */
const BRANDS_IN_TEXT: Partial<Record<ShopId, [pattern: RegExp, brand: string][]>> = {
  "prime-health": [
    [/\bbioscem\b/i, "Bioscem"],
    [/\bdelifood\b/i, "DeliFood"],
    [/\bliporom\b/i, "Liporom"],
  ],
  "supplements-malta": [
    [/biotech\s?usa/i, "BioTechUSA"],
    [/scitec/i, "Scitec Nutrition"],
    [/\ballnutrition\b/i, "AllNutrition"],
  ],
};

/**
 * The brand a shop states in words where it has no brand field.
 *
 * @param texts The listing's texts, the most trusted first, ex. the title
 *   before the description, which may name a second brand in passing.
 */
export function brandInText(shop: ShopId, texts: string[]): string | null {
  const brands = BRANDS_IN_TEXT[shop] ?? [];
  for (const text of texts) {
    const named = brands.find(([pattern]) => pattern.test(text));
    if (named) return named[1];
  }
  return null;
}
