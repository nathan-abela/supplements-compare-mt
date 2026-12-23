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
import type { ListSearch } from "#/lib/list-search";

export interface CategoryEntry {
  id: ListSearch["cat"];
  label: string;
  /** Products in the category. Left out while the page is loading. */
  count?: number;
}

interface CategoryNavProps {
  categories: CategoryEntry[];
  current: ListSearch["cat"];
}

interface CategorySidebarProps extends CategoryNavProps {
  /** What follows the categories, ex. the filter groups of a list. */
  children?: React.ReactNode;
}

function CategoryLink({
  id,
  ...props
}: { id: ListSearch["cat"] } & React.ComponentProps<"a">): React.ReactNode {
  return (
    <Link
      {...props}
      to="/"
      search={({ sort, view, shop, stock, sale }) => ({ cat: id, sort, view, shop, stock, sale })}
    />
  );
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
                    render={<CategoryLink id={id} />}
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
          aria-current={id === current ? "page" : undefined}
          className={cn(
            "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-4xl border border-input px-3.5 select-none md:h-9",
            id === current && "border-primary bg-primary font-semibold text-primary-foreground",
          )}
        >
          {label}
          {count !== undefined && (
            <span className="type-unit opacity-70">{count.toLocaleString("en")}</span>
          )}
        </CategoryLink>
      ))}
    </nav>
  );
}
