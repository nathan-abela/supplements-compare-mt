import { BUNDLES, CategoryRow, CategorySidebar } from "#/components/category-nav";
import type { CategoryEntry, NavId } from "#/components/category-nav";
import { PicturePreview } from "#/components/picture-preview";
import { TopBar } from "#/components/top-bar";
import { SidebarProvider } from "#/components/ui/sidebar";
import { CATEGORIES } from "#/lib/model/categories";
import type { Catalogue, Product } from "#/lib/catalogue/catalogue";
import { ALL_CATEGORIES } from "#/lib/search/list-search";
import { rowKey } from "#/lib/products/product-list";

export const ALL_LABEL = "All";
const SIDEBAR_WIDTH = { "--sidebar-width": "16.5rem" } as React.CSSProperties;

/**
 * The nav's entries: every category with how many rows its list has, then the
 * bundles. Counts are left out while the catalogue loads.
 */
export function categoryEntries(catalogue?: Catalogue): CategoryEntry[] {
  const rows = (products: Product[]): number => new Set(products.map(rowKey)).size;
  const count = (id: string): number | undefined =>
    catalogue && rows(catalogue.products.filter((product) => product.category === id));
  return [
    { id: ALL_CATEGORIES, label: ALL_LABEL, count: catalogue && rows(catalogue.products) },
    ...CATEGORIES.map(({ id, label }) => ({ id, label, count: count(id) })),
    { id: BUNDLES, label: "Bundles", count: catalogue?.bundles.length },
  ];
}

interface ShellProps {
  categories: CategoryEntry[];
  /** The entry to mark as the page the visitor is on. Null on a page that is none of them. */
  current: NavId | null;
  search: React.ReactNode;
  /** The sidebar's part under the categories. */
  filters?: React.ReactNode;
  /** What ends the page under the main column. It sits at the bottom of the screen on a short page. */
  footer?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * The frame every screen sits in: top bar, category sidebar or pills, and the main column.
 * It stops growing at the `frame` widths and then sits in the middle of the screen, so
 * every page has the same left and right edge.
 */
export function Shell({
  categories,
  current,
  search,
  filters,
  footer,
  children,
}: ShellProps): React.ReactNode {
  return (
    <SidebarProvider style={SIDEBAR_WIDTH} className="min-h-dvh flex-col">
      <TopBar>{search}</TopBar>
      <div className="mx-auto flex w-full max-w-frame flex-1 ultra:max-w-frame-ultra">
        <CategorySidebar categories={categories} current={current}>
          {filters}
        </CategorySidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <CategoryRow categories={categories} current={current} />
          <main className="flex-1 px-4 pb-24 md:px-8 md:pb-12">{children}</main>
          {footer}
        </div>
      </div>
      <PicturePreview />
    </SidebarProvider>
  );
}
