import { Link } from "@tanstack/react-router";
import { cn } from "cn";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "#/components/ui/sidebar";
import { BundlesCarriedSearchSchema, CarriedSearchSchema } from "#/lib/search/list-search";
import type { ListSearch } from "#/lib/search/list-search";

/** The nav entry that leads to the bundles list, which is not a category of the product list. */
export const BUNDLES = "bundles";

export type NavId = ListSearch["cat"] | typeof BUNDLES;

export interface CategoryEntry {
  id: NavId;
  label: string;
  /** Products in the category, or bundles. Left out while the page is loading. */
  count?: number;
}

interface CategoryNavProps {
  categories: CategoryEntry[];
  current: NavId | null;
}

interface CategorySidebarProps extends CategoryNavProps {
  /** What follows the categories, ex. the filter groups of a list. */
  children?: React.ReactNode;
}

/**
 * The router marks a link as the current page when its search is part of the
 * URL's, which the default category's always is. Asking for an exact match
 * leaves the mark to `isCurrent`.
 */
const ONLY_THIS_PAGE = { exact: true };

function CategoryLink({
  id,
  isCurrent,
  ...props
}: { id: NavId; isCurrent: boolean } & React.ComponentProps<"a">): React.ReactNode {
  const marked = { ...props, "aria-current": isCurrent ? ("page" as const) : undefined };
  if (id === BUNDLES) {
    return (
      <Link
        {...marked}
        to="/b"
        activeOptions={ONLY_THIS_PAGE}
        search={(previous) => BundlesCarriedSearchSchema.parse(previous)}
      />
    );
  }
  return (
    <Link
      {...marked}
      to="/"
      activeOptions={ONLY_THIS_PAGE}
      search={(previous) => ({ cat: id, ...CarriedSearchSchema.parse(previous) })}
    />
  );
}

/** Scrolls the row sideways until the current pill sits in its middle. */
function centreInRow(pill: HTMLAnchorElement | null): void {
  const row = pill?.parentElement;
  if (!pill || !row) return;
  row.scrollLeft = pill.offsetLeft - (row.clientWidth - pill.offsetWidth) / 2;
}

/** The categories as the pinned sidebar of wide screens. */
export function CategorySidebar({
  categories,
  current,
  children,
}: CategorySidebarProps): React.ReactNode {
  return (
    <Sidebar
      collapsible="none"
      className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] shrink-0 overscroll-contain pinned:flex"
    >
      <SidebarContent>
        <SidebarGroup className="px-2.5 py-4">
          <SidebarGroupLabel className="h-9 px-2.5 type-body font-semibold text-foreground">
            Category
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0">
              {categories.map(({ id, label, count }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    isActive={id === current}
                    className="px-2.5"
                    render={<CategoryLink id={id} isCurrent={id === current} />}
                  >
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {count !== undefined && (
                    <SidebarMenuBadge className="right-2.5">
                      {count.toLocaleString("en")}
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {children}
      </SidebarContent>
    </Sidebar>
  );
}

/** The categories as one row that scrolls sideways, for screens without the sidebar. */
export function CategoryRow({ categories, current }: CategoryNavProps): React.ReactNode {
  return (
    <nav
      aria-label="Category"
      className="flex touch-pan-x gap-2 overflow-x-auto px-4 pt-3 [scrollbar-width:none] md:px-8 pinned:hidden"
    >
      {categories.map(({ id, label, count }) => (
        <CategoryLink
          key={id}
          id={id}
          isCurrent={id === current}
          ref={id === current ? centreInRow : undefined}
          className={cn(
            "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-4xl border border-input px-3.5 select-none touch:h-11",
            id === current && "border-primary bg-primary font-semibold text-primary-foreground",
          )}
        >
          {label}
          {count !== undefined && (
            <span className={cn("type-unit", id !== current && "opacity-70")}>
              {count.toLocaleString("en")}
            </span>
          )}
        </CategoryLink>
      ))}
    </nav>
  );
}
