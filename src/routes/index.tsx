import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { CategoryRow, CategorySidebar } from "#/components/category-nav";
import type { CategoryEntry } from "#/components/category-nav";
import { ActiveFilters } from "#/components/product-list/active-filters";
import { FilterGroups } from "#/components/product-list/filter-groups";
import { FilterSheet, FiltersButton, FiltersPill } from "#/components/product-list/filter-sheet";
import { ListToolbar } from "#/components/product-list/list-toolbar";
import { ProductGrid } from "#/components/product-list/product-grid";
import { ProductTable } from "#/components/product-list/product-table";
import { SearchField } from "#/components/search-field";
import { TopBar } from "#/components/top-bar";
import { Button } from "#/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "#/components/ui/empty";
import { SidebarProvider } from "#/components/ui/sidebar";
import { Skeleton } from "#/components/ui/skeleton";
import { useMediaQuery } from "#/hooks/use-media-query";
import { CATEGORIES } from "#/lib/categories";
import type { Product } from "#/lib/catalogue";
import { formatDate } from "#/lib/dates";
import {
  activeFilters,
  brandSlug,
  familyFor,
  filterFacets,
  filterProducts,
  NO_FILTERS,
} from "#/lib/list-filters";
import type { ListFilters } from "#/lib/list-filters";
import {
  ALL_CATEGORIES,
  DEFAULT_CATEGORY,
  filtersFromSearch,
  filtersToSearch,
  ListSearchSchema,
  resolveAmount,
  resolveSort,
  sortValue,
} from "#/lib/list-search";
import type { ListSearch } from "#/lib/list-search";
import { lowestCostKey, matchesSearch, sortRows, toRows } from "#/lib/product-list";
import { loadCatalogue } from "#/load-catalogue";

const ALL_LABEL = "All";
const SIDEBAR_WIDTH = { "--sidebar-width": "16.5rem" } as React.CSSProperties;

export const Route = createFileRoute("/")({
  ssr: false,
  validateSearch: ListSearchSchema,
  search: { middlewares: [stripSearchParams({ cat: DEFAULT_CATEGORY })] },
  loader: () => loadCatalogue(),
  staleTime: Infinity,
  pendingMinMs: 0,
  component: ListPage,
  pendingComponent: ListPending,
});

function categoryEntries(products?: Product[]): CategoryEntry[] {
  const count = (id: string): number | undefined =>
    products?.filter((product) => product.category === id).length;
  return [
    { id: ALL_CATEGORIES, label: ALL_LABEL, count: products?.length },
    ...CATEGORIES.map(({ id, label }) => ({ id, label, count: count(id) })),
  ];
}

function plural(count: number, noun: string): string {
  return `${count.toLocaleString("en")} ${noun}${count === 1 ? "" : "s"}`;
}

interface ShellProps {
  categories: CategoryEntry[];
  current: ListSearch["cat"];
  search: React.ReactNode;
  /** The sidebar's part under the categories. */
  filters?: React.ReactNode;
  children?: React.ReactNode;
}

function Shell({ categories, current, search, filters, children }: ShellProps): React.ReactNode {
  return (
    <SidebarProvider style={SIDEBAR_WIDTH} className="min-h-dvh flex-col">
      <TopBar>{search}</TopBar>
      <div className="flex flex-1">
        <CategorySidebar categories={categories} current={current}>
          {filters}
        </CategorySidebar>
        <div className="min-w-0 flex-1">
          <CategoryRow categories={categories} current={current} />
          <main className="px-4 pb-24 md:px-8 md:pb-12">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}

const PENDING_ROWS = Array.from({ length: 12 }, (_, index) => index);

/** Sized to the loaded list: a 68px toolbar, a 36px header line, then 64px rows (80px on a phone). */
function ListPending(): React.ReactNode {
  return (
    <Shell
      categories={categoryEntries()}
      current={DEFAULT_CATEGORY}
      search={<SearchField value="" />}
    >
      <div className="max-w-280" aria-hidden="true">
        <div className="flex h-17 items-center">
          <Skeleton className="h-7 w-32" />
        </div>
        <div className="h-9 border-b max-md:hidden" />
        {PENDING_ROWS.map((row) => (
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
  );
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
  const { products, checkedAt } = Route.useLoaderData();
  const search = Route.useSearch();
  const { cat, q, form, shop, brand, size, price, stock, sale } = search;
  const navigate = Route.useNavigate();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const isWide = useMediaQuery("(min-width: 112.5rem)");
  const isPhone = useMediaQuery("(max-width: 47.99rem)");

  const categories = useMemo(() => categoryEntries(products), [products]);
  const inCategory = useMemo(
    () =>
      cat === ALL_CATEGORIES ? products : products.filter((product) => product.category === cat),
    [products, cat],
  );
  const filters = useMemo(
    () => filtersFromSearch({ form, shop, brand, size, price, stock, sale }),
    [form, shop, brand, size, price, stock, sale],
  );
  const family = useMemo(
    () => (cat === ALL_CATEGORIES ? null : familyFor(inCategory, filters.forms)),
    [cat, inCategory, filters.forms],
  );
  const amount = family ? resolveAmount(search.amount, family) : 0;
  const sort = resolveSort(search.sort, family);
  const view = isPhone ? "list" : (search.view ?? (isWide ? "grid" : "list"));

  const searched = useMemo(
    () => (q ? inCategory.filter((product) => matchesSearch(product, q)) : inCategory),
    [inCategory, q],
  );
  const facets = useMemo(
    () => filterFacets(searched, filters, family),
    [searched, filters, family],
  );
  const { rows, lowestKey, offers } = useMemo(() => {
    const found = filterProducts(searched, filters, family);
    const priced = toRows(found, family, amount);
    return {
      rows: sortRows(priced, sort),
      lowestKey: lowestCostKey(priced),
      offers: found.reduce((total, product) => total + product.offerCount, 0),
    };
  }, [searched, filters, family, amount, sort.key, sort.descending]);
  const active = useMemo(
    () => activeFilters(filters, family, brandNamesOf(inCategory)),
    [filters, family, inCategory],
  );

  const update = (changes: Partial<ListSearch>): void => {
    void navigate({ search: (previous) => ({ ...previous, ...changes }), replace: true });
  };
  const setFilters = (next: ListFilters): void => update(filtersToSearch(next));
  const clearFilters = (): void => setFilters(NO_FILTERS);
  const title = categories.find((category) => category.id === cat)?.label ?? ALL_LABEL;
  const found = plural(rows.length, "product");
  const offersNote = filters.shops.length === 0 ? ` · ${plural(offers, "offer")}` : "";
  const summary = `${found}${offersNote} · checked ${formatDate(checkedAt)}`;
  const groups = (
    <FilterGroups facets={facets} filters={filters} family={family} onChange={setFilters} />
  );

  return (
    <Shell
      categories={categories}
      current={cat}
      search={
        <SearchField value={q ?? ""} onChange={(text) => update({ q: text.trim() || undefined })} />
      }
      filters={
        <div className="mx-5 border-t pt-4 pb-6">
          <div className="mb-3 flex h-6 items-center justify-between">
            <h2 className="type-name font-bold">Filters</h2>
            {active.length > 0 && (
              <button
                type="button"
                className="rounded-sm font-medium text-link outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={clearFilters}
              >
                Clear
              </button>
            )}
          </div>
          {groups}
        </div>
      }
    >
      <div className="max-w-280 ultra:max-w-368">
        <ListToolbar
          title={title}
          summary={summary}
          family={family}
          amount={amount}
          sort={sort}
          view={view}
          onAmount={(next) =>
            update({
              amount: next === resolveAmount(undefined, family ?? "weight") ? undefined : next,
            })
          }
          onSort={(next) => update({ sort: sortValue(next, family) })}
          onView={(next) => update({ view: next })}
        >
          <FiltersButton count={active.length} onClick={() => setIsSheetOpen(true)} />
        </ListToolbar>
        <ActiveFilters active={active} onChange={setFilters} />
        {rows.length > 0 && view === "list" && (
          <ProductTable
            rows={rows}
            family={family}
            amount={amount}
            sort={sort}
            lowestKey={lowestKey}
            onSort={(next) => update({ sort: sortValue(next, family) })}
          />
        )}
      </div>
      {rows.length > 0 && view === "grid" && (
        <ProductGrid rows={rows} family={family} amount={amount} lowestKey={lowestKey} />
      )}
      {rows.length === 0 && (
        <Empty className="max-w-280 py-16">
          <EmptyHeader>
            <EmptyTitle>No offers match</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            {active.length === 0 ? (
              <Button variant="outline" onClick={() => update({ q: undefined })}>
                Clear search
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => setFilters(active.length === 1 ? active[0].rest : NO_FILTERS)}
              >
                {active.length === 1 ? `Remove "${active[0].label}"` : "Clear filters"}
              </Button>
            )}
          </EmptyContent>
        </Empty>
      )}
      <FiltersPill count={active.length} onClick={() => setIsSheetOpen(true)} />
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
