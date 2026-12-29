import { useMemo } from "react";

import categoryCounts from "virtual:category-counts";

import { BUNDLES, CategoryRow, CategorySidebar } from "#/components/category-nav";
import type { CategoryEntry, NavId } from "#/components/category-nav";
import { PicturePreview } from "#/components/picture-preview";
import { TopBar } from "#/components/top-bar";
import { SidebarProvider } from "#/components/ui/sidebar";
import { useFavourites } from "#/hooks/use-favourites";
import { useIsClient } from "#/hooks/use-is-client";
import { useMediaQuery } from "#/hooks/use-media-query";
import { CATEGORIES } from "#/lib/model/categories";
import type { Catalogue } from "#/lib/catalogue/catalogue";
import { ALL_CATEGORIES, FAVOURITES } from "#/lib/search/list-search";
import { rowCount } from "#/lib/search/list-filters";

export const ALL_LABEL = "All";
export const FAVOURITES_LABEL = "Favourites";
const SIDEBAR_WIDTH = { "--sidebar-width": "16.5rem" } as React.CSSProperties;

function categoryEntries(
  catalogue: Catalogue | undefined,
  favourites: ReadonlySet<string>,
): CategoryEntry[] {
  const saved: CategoryEntry = {
    id: FAVOURITES,
    label: FAVOURITES_LABEL,
    count: catalogue && rowCount(catalogue.products.filter(({ key }) => favourites.has(key))),
  };
  return [
    { id: ALL_CATEGORIES, label: ALL_LABEL, count: categoryCounts.all },
    ...(favourites.size > 0 ? [saved] : []),
    ...CATEGORIES.map(({ id, label }) => ({ id, label, count: categoryCounts[id] })),
    { id: BUNDLES, label: "Bundles", count: categoryCounts.bundles },
  ];
}

/**
 * The nav's entries: the favourites once there are any, every category with how
 * many rows its list has, then the bundles. The counts are built with the site.
 * Only the favourites' own one waits for the catalogue.
 */
export function useCategoryEntries(catalogue?: Catalogue): CategoryEntry[] {
  const favourites = useFavourites();
  return useMemo(() => categoryEntries(catalogue, favourites), [catalogue, favourites]);
}

interface ShellProps {
  categories: CategoryEntry[];
  /** The entry to mark as the page the visitor is on. Null on a page that is none of them. */
  current: NavId | null;
  search: React.ReactNode;
  /**
   * A list's filters: under the categories in the sidebar, or in a column on the right once the
   * screen fits one. Without them that column's room goes to the page, so its left edge never moves.
   * They come before the page in the tab order wherever they sit.
   */
  filters?: React.ReactNode;
  /** What ends the page under the main column. It sits at the bottom of the screen on a short page. */
  footer?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * The frame every screen sits in: top bar, category sidebar or pills, and the main column.
 * It stops growing at the `frame` widths and then sits in the middle of the screen, so
 * every page has the same left and right edge. The sidebar's ground runs on to the screen's edge.
 */
export function Shell({
  categories,
  current,
  search,
  filters,
  footer,
  children,
}: ShellProps): React.ReactNode {
  const isWide = useMediaQuery("(min-width: 137.5rem)");
  // The prerendered page does not know the screen, so it has the filters in both spots and CSS shows one.
  const isClient = useIsClient();
  const inSidebar = !isClient || !isWide;
  const inOwnColumn = !isClient || isWide;
  return (
    <SidebarProvider style={SIDEBAR_WIDTH} className="min-h-dvh flex-col">
      <TopBar>{search}</TopBar>
      <div className="relative mx-auto flex w-full max-w-frame flex-1 pinned:before:absolute pinned:before:inset-y-0 pinned:before:right-full pinned:before:w-screen pinned:before:bg-sidebar ultra:max-w-frame-ultra wide:max-w-frame-wide">
        <CategorySidebar categories={categories} current={current}>
          {inSidebar && filters && <div className="wide:hidden">{filters}</div>}
        </CategorySidebar>
        {filters && (
          <aside
            aria-label="Filters"
            className="sticky top-14 order-last hidden h-[calc(100dvh-3.5rem)] w-80 shrink-0 overflow-y-auto overscroll-contain border-l [scrollbar-width:thin] wide:block"
          >
            {inOwnColumn && filters}
          </aside>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <CategoryRow categories={categories} current={current} />
          <main className="flex-1 px-4 pb-12 md:px-8">{children}</main>
          {footer}
        </div>
      </div>
      <PicturePreview />
    </SidebarProvider>
  );
}
