import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { BundleTable } from "#/components/bundles/bundle-table";
import { BUNDLES } from "#/components/category-nav";
import { ListSearchField } from "#/components/list-search-field";
import { SearchField } from "#/components/search-field";
import { categoryEntries, Shell } from "#/components/shell";
import { SiteFooter } from "#/components/site-footer";
import { Skeleton } from "#/components/ui/skeleton";
import { bySaving, priceBundles } from "#/lib/bundles";
import { loadCatalogue } from "#/load-catalogue";

const PENDING_ROWS = 12;

export const Route = createFileRoute("/b/")({
  ssr: false,
  loader: () => loadCatalogue(),
  head: () => ({ meta: [{ title: "Bundles - Supplement Prices Malta" }] }),
  staleTime: Infinity,
  pendingMinMs: 0,
  component: BundlesPage,
  pendingComponent: BundlesPending,
});

function BundlesPending(): React.ReactNode {
  return (
    <Shell categories={categoryEntries()} current={BUNDLES} search={<SearchField value="" />}>
      <div className="max-w-327" aria-hidden="true">
        <div className="flex h-17 items-center">
          <Skeleton className="h-6 w-24" />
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
  const bundles = useMemo(() => priceBundles(catalogue).sort(bySaving), [catalogue]);

  return (
    <Shell categories={categories} current={BUNDLES} search={<ListSearchField />}>
      <div className="max-w-327">
        <h1 className="flex h-17 items-center type-heading">Bundles</h1>
        <BundleTable bundles={bundles} />
        <SiteFooter checkedAt={catalogue.checkedAt} />
      </div>
    </Shell>
  );
}
