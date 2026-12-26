import type { ShopId } from "../src/lib/model/shops.ts";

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
  // Its feed names no brand. Total War, 5150 and The Curse sit in the shop's
  // collections for Redcon1, 5% Nutrition and JNX Sports.
  "titan-fuel": [
    [/\bapplied nutrition\b|\bABE\b|\bendurance elite\b/i, "Applied Nutrition"],
    [/\bnow foods\b/i, "Now Foods"],
    [/\bnutrend\b/i, "Nutrend"],
    [/\bolimp\b/i, "Olimp"],
    [/\bcellucor\b|\bc4\b/i, "Cellucor"],
    [/\bmutant\b|^hardcore bcaa\b/i, "Mutant"],
    [/\bostrovit\b/i, "OstroVit"],
    [/\bdorian yates\b/i, "Dorian Yates"],
    [/\bskill nutrition\b/i, "Skill Nutrition"],
    [/\ball nutrition\b/i, "AllNutrition"],
    [/\btotal war\b/i, "Redcon1"],
    [/\b5150\b/, "5% Nutrition"],
    [/\bthe curse\b/i, "JNX Sports"],
  ],
  // Names a brand in one product's brand field and in titles everywhere else.
  // Mr. Popper's comes after Amix, whose line it is.
  "top-supplements-malta": [
    [/\bamix\b/i, "Amix"],
    [/\basl\b/i, "ASL"],
    [/\bweider\b/i, "Weider"],
    [/\bbig ?man\b/i, "Bigman"],
    [/\bpolleo/i, "Polleo Sport"],
    [/\bnutriyummy\b/i, "NutriYummy"],
    [/\bextr[ia]fit\b/i, "Extrifit"],
    [/\bmr\.? ?popper/i, "Mr. Popper's"],
    [/\byippie\b/i, "Yippie"],
    [/\bcoor\b/i, "Coor"],
    [/\bme:first\b/i, "Me:First"],
    [/^ON\b/, "Optimum Nutrition"],
  ],
};

/** Shops that sell one brand, their own, and so name it on no listing. */
const OWN_BRAND: Partial<Record<ShopId, string>> = { "xxl-nutrition": "XXL Nutrition" };

/**
 * The brand a shop states in words where it has no brand field, or the one
 * brand it sells.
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
  return OWN_BRAND[shop] ?? null;
}
