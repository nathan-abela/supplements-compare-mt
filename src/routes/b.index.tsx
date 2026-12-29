import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import skeletonFacets from "virtual:bundle-facets";

import { BundleFilterGroups } from "#/components/bundles/bundle-filter-groups";
import { BundleSortSelect } from "#/components/bundles/bundle-sort-select";
import { BundleTable } from "#/components/bundles/bundle-table";
import { BUNDLES } from "#/components/category-nav";
import { ActiveFilters } from "#/components/product-list/active-filters";
import { FilterPanel } from "#/components/product-list/filter-panel";
import { FilterSheet, FiltersButton } from "#/components/product-list/filter-sheet";
import { ListActions } from "#/components/product-list/list-actions";
import { SearchField } from "#/components/search-field";
import { Shell, useCategoryEntries } from "#/components/shell";
import { formatDate } from "#/lib/dates";
import { SiteFooter } from "#/components/site-footer";
import { Button } from "#/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { useMediaQuery } from "#/hooks/use-media-query";
import {
  activeBundleFilters,
  bundleFacets,
  filterBundles,
  NO_BUNDLE_FILTERS,
  searchedBundles,
} from "#/lib/bundles/bundle-filters";
import type { BundleFilters } from "#/lib/bundles/bundle-filters";
import { compareBundles, priceBundles } from "#/lib/bundles/bundles";
import type { BundleSort } from "#/lib/bundles/bundles";
import { FIRST_ROWS } from "#/lib/products/product-list";
import {
  ALL_CATEGORIES,
  bundleFiltersFromSearch,
  bundleFiltersToSearch,
  BundlesSearchSchema,
  bundleSortValue,
  resolveBundleSort,
} from "#/lib/search/list-search";
import type { BundlesSearch } from "#/lib/search/list-search";
import { shopByUrl } from "#/lib/model/shops";
import { pageMeta } from "#/lib/site";
import { FONT_PRELOAD } from "#/font-preload";
import { loadCatalogue } from "#/load-catalogue";

const SEARCH_LABEL = "Search bundles";

export const Route = createFileRoute("/b/")({
  ssr: false,
  // The router leaves a pending component in the script every page loads, and this one holds a whole list.
  codeSplitGroupings: [["component"], ["pendingComponent"]],
  validateSearch: BundlesSearchSchema,
  loader: () => loadCatalogue(),
  head: () => ({
    meta: pageMeta({
      title: "Bundles",
      description: "Each bundle set against buying its items one by one at the same shop.",
      path: "b/",
    }),
    links: [FONT_PRELOAD],
  }),
  staleTime: Infinity,
  pendingMinMs: 0,
  component: BundlesPage,
  pendingComponent: BundlesPending,
});

function BundlesPending(): React.ReactNode {
  const categories = useCategoryEntries();
  return (
    <Shell
      categories={categories}
      current={BUNDLES}
      search={<SearchField label={SEARCH_LABEL} value="" />}
      filters={
        <FilterPanel isLoading>
          <BundleFilterGroups
            facets={skeletonFacets}
            filters={NO_BUNDLE_FILTERS}
            onChange={() => {}}
          />
        </FilterPanel>
      }
    >
      <div aria-hidden="true">
        <div className="flex h-17 items-center justify-between">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-9 w-34 touch:h-11" />
        </div>
        <div className="h-9 border-b max-md:hidden" />
        {Array.from({ length: FIRST_ROWS }, (_, index) => (
          <div key={index} className="flex h-16.25 items-center gap-3 border-b">
            <Skeleton className="size-12 rounded-lg" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-64 max-w-full" />
              <Skeleton className="h-3 w-40" />
            </div>
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>
    </Shell>
  );
}

function BundlesPage(): React.ReactNode {
  const catalogue = Route.useLoaderData();
  const search = Route.useSearch();
  const { q, contains, shop, brand, stock } = search;
  const navigate = Route.useNavigate();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const isPhone = useMediaQuery("(max-width: 47.99rem)");

  const categories = useCategoryEntries(catalogue);
  const all = useMemo(() => searchedBundles(priceBundles(catalogue)), [catalogue]);
  const searched = useMemo(
    () =>
      q
        ? searchedBundles(
            all.map(({ priced }) => priced),
            q,
          )
        : all,
    [all, q],
  );
  const filters = useMemo(
    () => bundleFiltersFromSearch({ contains, shop, brand, stock }),
    [contains, shop, brand, stock],
  );
  const facets = useMemo(() => bundleFacets(all, searched, filters), [all, searched, filters]);
  const active = activeBundleFilters(filters, facets.brands);
  const sort = resolveBundleSort(search.sort);
  const bundles = useMemo(
    () =>
      filterBundles(searched, filters)
        .map(({ priced }) => priced)
        .toSorted(compareBundles(sort)),
    [searched, filters, sort.key, sort.descending],
  );

  const update = (changes: Partial<BundlesSearch>): void => {
    void navigate({ search: (previous) => ({ ...previous, ...changes }), replace: true });
  };
  const setFilters = (next: BundleFilters): void => update(bundleFiltersToSearch(next));
  const clearFilters = (): void => setFilters(NO_BUNDLE_FILTERS);
  const onSort = (next: BundleSort): void => update({ sort: bundleSortValue(next) });
  /** The product list knows what a pasted shop link leads to, bundles included. */
  const onSearch = (text: string): void => {
    const next = text.trim();
    if (shopByUrl(next)) {
      void navigate({
        to: "/",
        search: { cat: ALL_CATEGORIES, q: next },
        state: { focusSearch: true },
      });
      return;
    }
    update({ q: next || undefined });
  };
  const found = `${bundles.length} ${bundles.length === 1 ? "bundle" : "bundles"}`;
  const groups = <BundleFilterGroups facets={facets} filters={filters} onChange={setFilters} />;

  return (
    <Shell
      categories={categories}
      current={BUNDLES}
      search={<SearchField label={SEARCH_LABEL} value={q ?? ""} onChange={onSearch} />}
      filters={
        <FilterPanel count={active.length} onClear={clearFilters}>
          {groups}
        </FilterPanel>
      }
      footer={<SiteFooter />}
    >
      <div className="flex min-h-17 flex-wrap items-center gap-x-4 gap-y-3 max-md:contents">
        <div className="flex flex-wrap items-baseline gap-x-3 max-md:pt-4 max-md:pb-3">
          <h1 className="type-heading">Bundles</h1>
          <p className="type-meta text-muted-foreground">
            {found} · checked {formatDate(catalogue.checkedAt)}
          </p>
        </div>
        <div className="max-md:contents md:ml-auto">
          <ListActions>
            <FiltersButton count={active.length} onClick={() => setIsSheetOpen(true)} />
            <BundleSortSelect sort={sort} onSort={onSort} />
          </ListActions>
        </div>
      </div>
      <ActiveFilters active={active} onChange={setFilters} />
      {bundles.length > 0 ? (
        <BundleTable bundles={bundles} sorting={{ sort, onSort }} />
      ) : (
        <Empty className="py-16 max-md:py-6">
          <EmptyHeader>
            <EmptyTitle>No bundles match</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              className="touch:h-11 touch:px-4"
              onClick={active.length > 0 ? clearFilters : () => update({ q: undefined })}
            >
              {active.length > 0 ? "Clear filters" : "Clear search"}
            </Button>
          </EmptyContent>
        </Empty>
      )}
      <FilterSheet
        open={isSheetOpen}
        onOpenChange={setIsSheetOpen}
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
