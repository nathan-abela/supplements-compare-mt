import * as z from "zod";

import { AMOUNT_PRESETS } from "./amount.ts";
import { CATEGORY_IDS } from "./categories.ts";
import { SORT_KEYS } from "./product-list.ts";
import type { Sort, SortKey } from "./product-list.ts";
import type { UnitFamily } from "./units.ts";

/** Every category at once. It mixes unit families, so nothing in it is ranked by amount. */
export const ALL_CATEGORIES = "all";
export const DEFAULT_CATEGORY = "protein";
export const VIEWS = ["list", "grid"] as const;
export type View = (typeof VIEWS)[number];

const SORT_VALUES = SORT_KEYS.flatMap((key) => [key, `-${key}`] as const);

/**
 * The list's state as it sits in the URL. Anything that does not parse falls
 * back to its default, so an old or hand-edited link still opens.
 */
export const ListSearchSchema = z.object({
  cat: z
    .enum([ALL_CATEGORIES, ...CATEGORY_IDS])
    .default(DEFAULT_CATEGORY)
    .catch(DEFAULT_CATEGORY),
  /** Search text, matched against brand and name. */
  q: z.string().trim().min(1).optional().catch(undefined),
  /** Target amount in the ranked family's base unit, ex. 1000 for 1kg. */
  amount: z.number().positive().optional().catch(undefined),
  /** A sort key, with a leading "-" for descending. */
  sort: z.enum(SORT_VALUES).optional().catch(undefined),
  view: z.enum(VIEWS).optional().catch(undefined),
});

export type ListSearch = z.infer<typeof ListSearchSchema>;

/**
 * The sort a list uses: the one in the URL when the list can be sorted that
 * way, else cost for a ranked list and name for one without a unit family.
 */
export function resolveSort(value: ListSearch["sort"], family: UnitFamily | null): Sort {
  const key = value?.replace("-", "") as SortKey | undefined;
  const needsFamily = key === "cost" || key === "unit";
  if (!key || (needsFamily && !family)) return { key: family ? "cost" : "name", descending: false };
  return { key, descending: value?.startsWith("-") ?? false };
}

/** A sort as its URL value, or undefined when it is the list's default. */
export function sortValue(sort: Sort, family: UnitFamily | null): ListSearch["sort"] {
  const fallback = resolveSort(undefined, family);
  if (sort.key === fallback.key && sort.descending === fallback.descending) return undefined;
  return sort.descending ? `-${sort.key}` : sort.key;
}

/** The amount a list is priced for: the one in the URL when it is a preset of the family. */
export function resolveAmount(value: number | undefined, family: UnitFamily): number {
  const { presets, default: fallback } = AMOUNT_PRESETS[family];
  return value !== undefined && presets.includes(value) ? value : fallback;
}
