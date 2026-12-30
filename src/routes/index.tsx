import {
  createFileRoute,
  Navigate,
  stripSearchParams,
  useRouterState,
} from "@tanstack/react-router";
import { useLayoutEffect, useMemo, useState } from "react";

import frontList from "virtual:front-list";

import { ActiveFilters } from "#/components/product-list/active-filters";
import { BundleMatches } from "#/components/product-list/bundle-matches";
import { FilterGroups } from "#/components/product-list/filter-groups";
import { FilterPanel } from "#/components/product-list/filter-panel";
import { FilterSheet, FiltersButton } from "#/components/product-list/filter-sheet";
import { ListToolbar } from "#/components/product-list/list-toolbar";
import { ProductGrid } from "#/components/product-list/product-grid";
import { ProductTable } from "#/components/product-list/product-table";
import { SearchField } from "#/components/search-field";
import { ALL_LABEL, FAVOURITES_LABEL, Shell, useCategoryEntries } from "#/components/shell";
import { SiteFooter } from "#/components/site-footer";
import { Button } from "#/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { TAP_BEFORE_REACT_SCRIPT, useTapBeforeReact } from "#/hooks/use-tap-before-react";
import { useFavourites } from "#/hooks/use-favourites";
import {
  setLoadingHandoff,
  useClearHandoffOnLeave,
  useLoadingHandoff,
} from "#/hooks/use-loading-handoff";
import { useIsClient } from "#/hooks/use-is-client";
import { useMediaQuery } from "#/hooks/use-media-query";
import { presetsIn } from "#/lib/products/amount";
import { bundleByLink, priceBundles, searchBundles } from "#/lib/bundles/bundles";
import type { Product } from "#/lib/catalogue/catalogue";
import { CATEGORIES } from "#/lib/model/categories";
import { formatDate } from "#/lib/dates";
import {
  activeFilters,
  brandSlug,
  familyFor,
  filterFacets,
  filterProducts,
  NO_FILTERS,
  rowCount,
} from "#/lib/search/list-filters";
import type { ListFilters } from "#/lib/search/list-filters";
import {
  ALL_CATEGORIES,
  amountValue,
  DEFAULT_CATEGORY,
  FAVOURITES,
  filtersFromSearch,
  filtersToSearch,
  ListSearchSchema,
  LIST_SEARCH_KEYS,
  resolveAmount,
  resolveSort,
  sortValue,
} from "#/lib/search/list-search";
import type { ListSearch } from "#/lib/search/list-search";
import { FIRST_ROWS, listRows, productsByLink, rowKey } from "#/lib/products/product-list";
import type { Sort } from "#/lib/products/product-list";
import { shopByUrl } from "#/lib/model/shops";
import { pageMeta } from "#/lib/site";
import { searchCategory } from "#/lib/search/search-category";
import { mainCategory, searchProducts } from "#/lib/search/text-search";
import { FONT_PRELOAD } from "#/font-preload";
import { loadCatalogue } from "#/load-catalogue";

export const Route = createFileRoute("/")({
  ssr: false,
  // The router leaves a pending component in the script every page loads, and this one holds a whole list.
  codeSplitGroupings: [["component"], ["pendingComponent"]],
  validateSearch: ListSearchSchema,
  search: { middlewares: [stripSearchParams({ cat: DEFAULT_CATEGORY, view: "list" })] },
  loader: () => loadCatalogue(),
  head: () => ({ meta: pageMeta({ path: "" }), links: [FONT_PRELOAD] }),
  staleTime: Infinity,
  pendingMinMs: 0,
  component: ListPage,
  pendingComponent: ListPending,
});

/**
 * Marks a link with a search or filters before its first paint. A static host
 * serves it the front page's HTML, whose products are not the ones it asks for.
 */
const CUSTOM_LIST_SCRIPT = `if(${JSON.stringify(LIST_SEARCH_KEYS)}.some(k=>new URLSearchParams(location.search).has(k)))document.documentElement.dataset.customList=""`;

/** Takes the mark off once the page shows the list its address asks for. */
function useClearCustomListMark(isKnown: boolean): void {
  useLayoutEffect(() => {
    if (isKnown) delete document.documentElement.dataset.customList;
  }, [isKnown]);
}

function plural(count: number, noun: string): string {
  return `${count.toLocaleString("en")} ${noun}${count === 1 ? "" : "s"}`;
}

/** Changes part of the list's address, without a step to go back to. */
function useUpdateSearch(): (changes: Partial<ListSearch>) => void {
  const navigate = Route.useNavigate();
  return (changes) => {
    void navigate({ search: (previous) => ({ ...previous, ...changes }), replace: true });
  };
}

function titleOf(cat: ListSearch["cat"]): string {
  if (cat === FAVOURITES) return FAVOURITES_LABEL;
  return CATEGORIES.find(({ id }) => id === cat)?.label ?? ALL_LABEL;
}

function countsOf(rows: number, offers: number, checkedAt: string): string {
  return `${plural(rows, "product")} · ${plural(offers, "offer")} · checked ${formatDate(checkedAt)}`;
}

/** Another category that has results for the search, and how many. */
interface Elsewhere {
  id: ListSearch["cat"];
  label: string;
  count: number;
}

/** The start of the list, from the page's HTML. A choice made here goes to the URL, for the full list to follow. */
function FrontList(): React.ReactNode {
  const update = useUpdateSearch();
  const favourites = useFavourites();
  const { rows, family, amount, lowestKey, rowCount: total, offerCount, checkedAt } = frontList;
  const sort = resolveSort(undefined, family);
  const favouriteRows = useMemo(
    () =>
      new Set(
        rows.filter(({ product }) => favourites.has(product.key)).map((row) => rowKey(row.product)),
      ),
    [rows, favourites],
  );
  const onSort = (next: Sort): void => update({ sort: sortValue(next, family) });
  return (
    <>
      <ListToolbar
        title={titleOf(DEFAULT_CATEGORY)}
        summary={countsOf(total, offerCount, checkedAt)}
        family={family}
        presets={family ? presetsIn(family, DEFAULT_CATEGORY) : []}
        amount={amount}
        sort={sort}
        view="list"
        onAmount={(next) => update({ amount: amountValue(next, family) })}
        onSort={onSort}
        onView={(view) => update({ view })}
      >
        <FiltersButton count={0} onClick={() => setLoadingHandoff("filters")} />
      </ListToolbar>
      <ProductTable
        rows={rows}
        family={family}
        amount={amount}
        sort={sort}
        lowestKey={lowestKey}
        favourites={favouriteRows}
        onSort={onSort}
      />
    </>
  );
}

/**
 * What the list shows until the catalogue is in: its first products, or grey bars
 * for a link that asks for another list. The bars are sized to the loaded list: a
 * 68px toolbar, a 36px header line, then 64px rows (80px on a phone).
 *
 * Until `isClient` it has to draw exactly what the HTML holds, so nothing from the
 * address counts before then.
 */
function ListPending(): React.ReactNode {
  const { cat, q } = Route.useSearch();
  const update = useUpdateSearch();
  const isCustom = useRouterState({
    select: (state) => LIST_SEARCH_KEYS.some((key) => key in state.location.search),
  });
  const isClient = useIsClient();
  const categories = useCategoryEntries();
  useTapBeforeReact();
  useClearHandoffOnLeave();
  const showsFrontList = !isClient || !isCustom;
  useClearCustomListMark(isClient);
  return (
    <>
      {!isClient && (
        <script
          dangerouslySetInnerHTML={{ __html: `${CUSTOM_LIST_SCRIPT};${TAP_BEFORE_REACT_SCRIPT}` }}
        />
      )}
      <Shell
        categories={categories}
        current={isClient ? cat : DEFAULT_CATEGORY}
        search={
          <SearchField
            value={isClient ? (q ?? "") : ""}
            onFocusChange={(isFocused) => setLoadingHandoff(isFocused ? "search" : null)}
            onChange={isClient ? (text) => update({ q: text.trim() || undefined }) : undefined}
          />
        }
        filters={
          <FilterPanel isLoading>
            <FilterGroups
              facets={frontList.facets}
              filters={NO_FILTERS}
              family={frontList.family}
              amount={frontList.amount}
              onChange={() => {}}
            />
          </FilterPanel>
        }
      >
        {showsFrontList && (
          <div className="in-data-custom-list:hidden">
            <FrontList />
          </div>
        )}
        <div
          aria-hidden="true"
          className={showsFrontList ? "hidden in-data-custom-list:block" : undefined}
        >
          <div className="flex h-17 items-center">
            <Skeleton className="h-7 w-32" />
          </div>
          <div className="h-9 border-b max-md:hidden" />
          {Array.from({ length: FIRST_ROWS }, (_, row) => (
            <div key={row} className="flex h-20 items-center gap-3 border-b md:h-16">
              <Skeleton className="size-12" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-56 max-w-full" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-12 w-28 md:w-44" />
            </div>
          ))}
        </div>
      </Shell>
    </>
  );
}

/** Lists that mix units, or hold things not bought by the amount, ex. shakers. They lead with the pack price. */
const UNRANKED: ReadonlySet<string> = new Set([ALL_CATEGORIES, FAVOURITES, "accessories"]);

/** The products of one entry of the category menu. */
function productsIn(
  products: Product[],
  cat: ListSearch["cat"],
  favourites: ReadonlySet<string>,
): Product[] {
  if (cat === ALL_CATEGORIES) return products;
  if (cat === FAVOURITES) return products.filter(({ key }) => favourites.has(key));
  return products.filter(({ category }) => category === cat);
}

function brandNamesOf(products: Product[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const product of products) {
    const slug = brandSlug(product);
    if (slug && product.brand) names.set(slug, product.brand);
  }
  return names;
}

function ListPage(): React.ReactNode {
  const catalogue = Route.useLoaderData();
  const { products, checkedAt } = catalogue;
  const search = Route.useSearch();
  const { q, type, form, shop, brand, size, cost, stock, sale } = search;
  const isCategoryPicked = useRouterState({
    select: (state) => state.location.state.isCategoryPicked,
  });
  const linked = useMemo(() => (q ? productsByLink(catalogue, q) : null), [catalogue, q]);
  /** What the search finds in every category. Null without one, and for a link. */
  const result = useMemo(
    () => (q && !linked ? searchProducts(products, q) : null),
    [products, linked, q],
  );
  const cat = result && !isCategoryPicked ? searchCategory(search, result.products) : search.cat;
  const navigate = Route.useNavigate();
  // Here too, for a catalogue that arrives before React has drawn `ListPending`.
  useTapBeforeReact();
  const handoff = useLoadingHandoff();
  useClearCustomListMark(true);
  const [sheetCategory, setSheetCategory] = useState<string | null>(() =>
    handoff === "filters" ? cat : null,
  );
  const [isTypingLink, setIsTypingLink] = useState(false);
  const takesFocus = useRouterState({ select: (state) => state.location.state.focusSearch });
  // Going back to another category would swap the list under an open drawer, so it closes.
  if (sheetCategory !== null && sheetCategory !== cat) setSheetCategory(null);
  const isPhone = useMediaQuery("(max-width: 47.99rem)");

  const categories = useCategoryEntries(catalogue);
  const favourites = useFavourites();
  const favouriteRows = useMemo(
    () => new Set(productsIn(products, FAVOURITES, favourites).map(rowKey)),
    [products, favourites],
  );
  const inCategory = useMemo(
    () => linked ?? productsIn(products, cat, favourites),
    [linked, products, cat, favourites],
  );
  const filters = useMemo(
    () => filtersFromSearch({ type, form, shop, brand, size, cost, stock, sale }),
    [type, form, shop, brand, size, cost, stock, sale],
  );
  const family = useMemo(
    () => (UNRANKED.has(cat) ? null : familyFor(inCategory, filters.forms)),
    [cat, inCategory, filters.forms],
  );
  const presets = family ? presetsIn(family, cat) : [];
  const amount = family ? resolveAmount(search.amount, family, presets) : 0;
  const sort = resolveSort(search.sort, family);
  const view = isPhone ? "list" : (search.view ?? "list");

  const searched = useMemo(() => {
    return result ? productsIn(result.products, cat, favourites) : inCategory;
  }, [inCategory, result, cat, favourites]);
  const facets = useMemo(
    () => filterFacets(searched, filters, family, amount),
    [searched, filters, family, amount],
  );
  /** Where the search has more rows than here: the category most of them are in, then every category. */
  const elsewhere = useMemo((): Elsewhere[] => {
    if (!result || cat === ALL_CATEGORIES) return [];
    const matches = rowCount(result.products);
    if (matches <= rowCount(searched)) return [];
    const everywhere: Elsewhere = { id: ALL_CATEGORIES, label: "all categories", count: matches };
    const main = mainCategory(result.products);
    const category = CATEGORIES.find(({ id }) => id === main && id !== cat);
    if (!category) return [everywhere];
    const count = rowCount(result.products.filter((product) => product.category === main));
    return count === matches ? [{ ...category, count }] : [{ ...category, count }, everywhere];
  }, [result, cat, searched]);
  /** A whole category has too many bundles to be of use, so the list has to be about something first. */
  const showsBundles = !linked && (Boolean(q) || filters.brands.length > 0);
  const bundles = useMemo(
    () => (showsBundles ? priceBundles(catalogue) : []),
    [catalogue, showsBundles],
  );
  const { rows, lowestKey, offerCount, bundleMatches } = useMemo(() => {
    const found = filterProducts(searched, filters, family, amount);
    return {
      ...listRows(found, family, amount, sort),
      bundleMatches: searchBundles(bundles, {
        text: q ?? "",
        listed: filterProducts(inCategory, filters, family, amount),
        found,
        shops: filters.shops,
      }),
    };
  }, [searched, inCategory, q, bundles, filters, family, amount, sort.key, sort.descending]);
  const active = useMemo(
    () => activeFilters(filters, family, amount, brandNamesOf(inCategory)),
    [filters, family, amount, inCategory],
  );

  /** Changes the list that is shown, which settles on its category from then on. */
  const update = (changes: Partial<ListSearch>): void => {
    void navigate({
      search: (previous) => ({ ...previous, cat, ...changes }),
      state: { isCategoryPicked: true },
      replace: true,
    });
  };
  const searchFor = useUpdateSearch();
  const searchIn = (id: ListSearch["cat"]): void => {
    void navigate({
      search: { cat: id, q, view: search.view },
      state: { isCategoryPicked: true },
    });
  };
  const setFilters = (next: ListFilters): void => update(filtersToSearch(next));
  const clearFilters = (): void => setFilters(NO_FILTERS);
  const linkShop = linked ? shopByUrl(q ?? "") : null;
  const title = linkShop?.name ?? titleOf(cat);
  const found = plural(rows.length, "product");
  const counts = countsOf(rows.length, offerCount, checkedAt);
  const isUnknownLink = linked?.length === 0;
  const hasNoFavourites = cat === FAVOURITES && inCategory.length === 0;
  const emptyTitle = hasNoFavourites ? "No favourites yet" : "No products match";
  const linkedBundle = useMemo(
    () => (isUnknownLink && q ? bundleByLink(catalogue.bundles, q) : null),
    [catalogue.bundles, isUnknownLink, q],
  );

  if (linked?.length === 1 && !isTypingLink) {
    return <Navigate to="/p/$key" params={{ key: linked[0].key }} replace />;
  }
  if (linkedBundle) {
    return <Navigate to="/b/$id" params={{ id: linkedBundle.id }} replace />;
  }
  const summary =
    result && !result.isExact ? counts.replace(found, `No exact match, ${found} close`) : counts;
  const groups = (
    <FilterGroups
      facets={facets}
      filters={filters}
      family={family}
      amount={amount}
      onChange={setFilters}
    />
  );

  return (
    <Shell
      categories={categories}
      current={linked ? null : cat}
      search={
        <SearchField
          value={q ?? ""}
          takesFocus={takesFocus || handoff === "search"}
          onChange={(text, isPasted) => {
            setIsTypingLink(!isPasted);
            searchFor({ q: text.trim() || undefined });
          }}
          onSubmit={() => setIsTypingLink(false)}
        />
      }
      filters={
        <FilterPanel count={active.length} onClear={clearFilters}>
          {groups}
        </FilterPanel>
      }
      footer={<SiteFooter />}
    >
      <ListToolbar
        title={title}
        summary={summary}
        family={family}
        presets={presets}
        amount={amount}
        sort={sort}
        view={view}
        onAmount={(next) => update({ amount: amountValue(next, family), cost: undefined })}
        onSort={(next) => update({ sort: sortValue(next, family) })}
        onView={(next) => update({ view: next })}
      >
        <FiltersButton count={active.length} onClick={() => setSheetCategory(cat)} />
      </ListToolbar>
      <ActiveFilters active={active} onChange={setFilters} />
      {elsewhere.length > 0 && (rows.length > 0 || active.length > 0) && (
        <div className="mb-2 flex flex-wrap gap-x-5 max-md:pt-2">
          {elsewhere.map(({ id, label, count }) => (
            <button
              key={id}
              type="button"
              className="flex h-8 cursor-pointer items-center rounded-sm font-medium text-link outline-none select-none focus-visible:ring-2 focus-visible:ring-ring touch:h-11"
              onClick={() => searchIn(id)}
            >
              {plural(count, "product")} in {label}
            </button>
          ))}
        </div>
      )}
      {bundleMatches.length > 0 && <BundleMatches matches={bundleMatches} />}
      {rows.length > 0 && view === "list" && (
        <ProductTable
          rows={rows}
          family={family}
          amount={amount}
          sort={sort}
          lowestKey={lowestKey}
          favourites={favouriteRows}
          onSort={(next) => update({ sort: sortValue(next, family) })}
        />
      )}
      {rows.length > 0 && view === "grid" && (
        <ProductGrid
          rows={rows}
          family={family}
          amount={amount}
          lowestKey={lowestKey}
          favourites={favouriteRows}
        />
      )}
      {rows.length === 0 && (
        <Empty className="py-16 max-md:py-6">
          <EmptyHeader>
            <EmptyTitle>{isUnknownLink ? "Not in the last check" : emptyTitle}</EmptyTitle>
            {isUnknownLink && <EmptyDescription>{linkShop?.name}</EmptyDescription>}
          </EmptyHeader>
          <EmptyContent>
            {active.length === 0 && elsewhere.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                {elsewhere.map(({ id, label, count }) => (
                  <Button
                    key={id}
                    variant="outline"
                    className="touch:h-11 touch:px-4"
                    onClick={() => searchIn(id)}
                  >
                    Show {count.toLocaleString("en")} in {label}
                  </Button>
                ))}
              </div>
            )}
            {active.length === 0 && elsewhere.length === 0 && q && (
              <Button
                variant="outline"
                className="touch:h-11 touch:px-4"
                onClick={() => update({ q: undefined })}
              >
                Clear search
              </Button>
            )}
            {active.length > 0 && (
              <Button
                variant="outline"
                className="max-w-full touch:h-11 touch:px-4"
                onClick={() => setFilters(active.length === 1 ? active[0].rest : NO_FILTERS)}
              >
                <span className="truncate">
                  {active.length === 1 ? `Remove "${active[0].label}"` : "Clear filters"}
                </span>
              </Button>
            )}
          </EmptyContent>
        </Empty>
      )}
      <FilterSheet
        open={sheetCategory === cat}
        onOpenChange={(open) => setSheetCategory(open ? cat : null)}
        side={isPhone ? "bottom" : "left"}
        count={active.length}
        onClear={clearFilters}
        doneLabel={`Show ${found}`}
      >
        {groups}
      </FilterSheet>
    </Shell>
  );
}
