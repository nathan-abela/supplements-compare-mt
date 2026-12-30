import type { Product } from "../catalogue/catalogue.ts";
import { ALL_CATEGORIES, DEFAULT_CATEGORY, FAVOURITES } from "./list-search.ts";
import type { ListSearch } from "./list-search.ts";
import { mainCategory } from "./text-search.ts";

/** Whether a URL has a filter that only makes sense in the category it was picked in, ex. a pack size. */
function isNarrowed({ type, form, brand, size, cost }: ListSearch): boolean {
  return [type, form, brand, size, cost].some((value) => value !== undefined);
}

/**
 * The category a search is shown in. A category with none of the results gives
 * way to the one most of them are in, ex. creatine, or to every category when
 * they are spread out. The one the site opens on was never chosen, so it gives
 * way as soon as another has more. Favourites and a filtered list stay.
 *
 * @param found What the search finds in every category.
 */
export function searchCategory(search: ListSearch, found: Product[]): ListSearch["cat"] {
  const { cat } = search;
  if (cat === ALL_CATEGORIES || cat === FAVOURITES) return cat;
  if (found.length === 0 || isNarrowed(search)) return cat;
  const counts = Map.groupBy(found, ({ category }) => category);
  const here = counts.get(cat)?.length ?? 0;
  const most = Math.max(...[...counts.values()].map(({ length }) => length));
  if (here > 0 && (cat !== DEFAULT_CATEGORY || here === most)) return cat;
  return mainCategory(found) ?? ALL_CATEGORIES;
}
