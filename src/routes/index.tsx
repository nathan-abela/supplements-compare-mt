import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { useMemo } from "react";

import { CategoryRow, CategorySidebar } from "#/components/category-nav";
import type { CategoryEntry } from "#/components/category-nav";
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
  ALL_CATEGORIES,
  DEFAULT_CATEGORY,
  ListSearchSchema,
  resolveAmount,
  resolveSort,
  sortValue,
} from "#/lib/list-search";
import type { ListSearch } from "#/lib/list-search";
import { lowestCostKey, matchesSearch, rankedFamily, sortRows, toRows } from "#/lib/product-list";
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
  children?: React.ReactNode;
}

function Shell({ categories, current, search, children }: ShellProps): React.ReactNode {
  return (
    <SidebarProvider style={SIDEBAR_WIDTH} className="min-h-dvh flex-col">
      <TopBar>{search}</TopBar>
      <div className="flex flex-1">
        <CategorySidebar categories={categories} current={current} />
        <div className="min-w-0 flex-1">
          <CategoryRow categories={categories} current={current} />
          <main className="px-4 pb-12 md:px-8">{children}</main>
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

function ListPage(): React.ReactNode {
  const { products, checkedAt } = Route.useLoaderData();
  const { cat, q, amount: amountInUrl, sort: sortInUrl, view: viewInUrl } = Route.useSearch();
  const navigate = Route.useNavigate();
  const isWide = useMediaQuery("(min-width: 112.5rem)");
  const isPhone = useMediaQuery("(max-width: 47.99rem)");

  const categories = useMemo(() => categoryEntries(products), [products]);
  const inCategory = useMemo(
    () =>
      cat === ALL_CATEGORIES ? products : products.filter((product) => product.category === cat),
    [products, cat],
  );
  const family = useMemo(
    () => (cat === ALL_CATEGORIES ? null : rankedFamily(inCategory)),
    [cat, inCategory],
  );
  const amount = family ? resolveAmount(amountInUrl, family) : 0;
  const sort = resolveSort(sortInUrl, family);
  const view = isPhone ? "list" : (viewInUrl ?? (isWide ? "grid" : "list"));

  const { rows, lowestKey, offers } = useMemo(() => {
    const found = q ? inCategory.filter((product) => matchesSearch(product, q)) : inCategory;
    const priced = toRows(found, family, amount);
    return {
      rows: sortRows(priced, sort),
      lowestKey: lowestCostKey(priced),
      offers: found.reduce((total, product) => total + product.offerCount, 0),
    };
  }, [inCategory, q, family, amount, sort.key, sort.descending]);

  const update = (changes: Partial<ListSearch>): void => {
    void navigate({ search: (previous) => ({ ...previous, ...changes }), replace: true });
  };
  const title = categories.find((category) => category.id === cat)?.label ?? ALL_LABEL;
  const summary = `${plural(rows.length, "product")} · ${plural(offers, "offer")} · checked ${formatDate(checkedAt)}`;

  return (
    <Shell
      categories={categories}
      current={cat}
      search={
        <SearchField value={q ?? ""} onChange={(text) => update({ q: text.trim() || undefined })} />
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
        />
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
            <Button variant="outline" onClick={() => update({ q: undefined })}>
              Clear search
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </Shell>
  );
}
