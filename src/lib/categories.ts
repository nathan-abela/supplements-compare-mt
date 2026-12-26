/**
 * The categories of the sidebar, in display order. Each shop's own types and
 * tags are mapped onto these ids by the crawler's shop rules.
 */
export const CATEGORIES = [
  { id: "protein", label: "Protein" },
  { id: "mass-gainers", label: "Mass gainers" },
  { id: "creatine", label: "Creatine" },
  { id: "pre-workout", label: "Pre-workout" },
  { id: "amino-acids", label: "Amino acids" },
  { id: "endurance", label: "Energy and endurance" },
  { id: "weight-management", label: "Weight management" },
  { id: "vitamins", label: "Vitamins and health" },
  { id: "bars-snacks", label: "Bars and snacks" },
  { id: "drinks", label: "Drinks" },
  { id: "accessories", label: "Accessories" },
] as const;

export type Category = (typeof CATEGORIES)[number];
export type CategoryId = Category["id"];

/** As a non-empty tuple, which is what a zod enum needs. */
export const CATEGORY_IDS = CATEGORIES.map((category) => category.id) as [
  CategoryId,
  ...CategoryId[],
];
