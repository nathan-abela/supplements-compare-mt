import { CategoryRow, CategorySidebar } from "#/components/category-nav";
import type { CategoryEntry } from "#/components/category-nav";
import { TopBar } from "#/components/top-bar";
import { SidebarProvider } from "#/components/ui/sidebar";
import { CATEGORIES } from "#/lib/categories";
import type { Product } from "#/lib/catalogue";
import { ALL_CATEGORIES } from "#/lib/list-search";
import type { ListSearch } from "#/lib/list-search";

export const ALL_LABEL = "All";
const SIDEBAR_WIDTH = { "--sidebar-width": "16.5rem" } as React.CSSProperties;

/** The categories with how many products each holds. Counts are left out while the catalogue loads. */
export function categoryEntries(products?: Product[]): CategoryEntry[] {
  const count = (id: string): number | undefined =>
    products?.filter((product) => product.category === id).length;
  return [
    { id: ALL_CATEGORIES, label: ALL_LABEL, count: products?.length },
    ...CATEGORIES.map(({ id, label }) => ({ id, label, count: count(id) })),
  ];
}

interface ShellProps {
  categories: CategoryEntry[];
  current: ListSearch["cat"];
  search: React.ReactNode;
  /** The sidebar's part under the categories. */
  filters?: React.ReactNode;
  children?: React.ReactNode;
}

/** The frame every screen sits in: top bar, category sidebar or pills, and the main column. */
export function Shell({
  categories,
  current,
  search,
  filters,
  children,
}: ShellProps): React.ReactNode {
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
