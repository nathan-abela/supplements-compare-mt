import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { BundleSortSelect } from "#/components/bundles/bundle-sort-select";
import { BundleTable } from "#/components/bundles/bundle-table";
import { BUNDLES } from "#/components/category-nav";
import { ListSearchField } from "#/components/list-search-field";
import { SearchField } from "#/components/search-field";
import { categoryEntries, Shell } from "#/components/shell";
import { SiteFooter } from "#/components/site-footer";
import { Skeleton } from "#/components/ui/skeleton";
import { compareBundles, priceBundles } from "#/lib/bundles";
import type { BundleSort } from "#/lib/bundles";
import { BundlesSearchSchema, bundleSortValue, resolveBundleSort } from "#/lib/list-search";
import { pageMeta } from "#/lib/site";
import { loadCatalogue } from "#/load-catalogue";

const PENDING_ROWS = 12;

export const Route = createFileRoute("/b/")({
  ssr: false,
  validateSearch: BundlesSearchSchema,
  loader: () => loadCatalogue(),
  head: () => ({
    meta: pageMeta({
      title: "Bundles",
      description: "Each bundle set against buying its items one by one at the same shop.",
      path: "b/",
    }),
  }),
  staleTime: Infinity,
  pendingMinMs: 0,
  component: BundlesPage,
  pendingComponent: BundlesPending,
});

function BundlesPending(): React.ReactNode {
  return (
    <Shell categories={categoryEntries()} current={BUNDLES} search={<SearchField value="" />}>
      <div aria-hidden="true">
        <div className="flex h-17 items-center justify-between">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-9 w-34 touch:h-11" />
        </div>
        <div className="h-9 border-b max-md:hidden" />
        {Array.from({ length: PENDING_ROWS }, (_, index) => (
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
  const categories = useMemo(() => categoryEntries(catalogue), [catalogue]);
  const navigate = Route.useNavigate();
  const sort = resolveBundleSort(Route.useSearch().sort);
  const priced = useMemo(() => priceBundles(catalogue), [catalogue]);
  const bundles = useMemo(() => priced.toSorted(compareBundles(sort)), [priced, sort]);

  function onSort(next: BundleSort): void {
    void navigate({ search: { sort: bundleSortValue(next) }, replace: true });
  }

  return (
    <Shell categories={categories} current={BUNDLES} search={<ListSearchField />}>
      <div>
        <div className="flex min-h-17 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="type-heading">Bundles</h1>
          <BundleSortSelect sort={sort} onSort={onSort} />
        </div>
        <BundleTable bundles={bundles} sorting={{ sort, onSort }} />
        <SiteFooter checkedAt={catalogue.checkedAt} />
      </div>
    </Shell>
  );
}
