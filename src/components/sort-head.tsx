import { IconArrowDown, IconArrowsSort, IconArrowUp } from "@tabler/icons-react";
import { cn } from "cn";

import { TableHead } from "#/components/ui/table";

/** What a list is ordered by, and which way. */
export interface SortState<Key extends string> {
  key: Key;
  descending: boolean;
}

interface SortHeadProps<Key extends string> {
  label: string;
  sortKey: Key;
  sort: SortState<Key>;
  onSort: (sort: SortState<Key>) => void;
  /** The direction of a first click. Descending suits a figure where bigger is better, ex. a saving. */
  descendingFirst?: boolean;
  /** "end" puts the icon before the label, so the label stays flush with the figures under it. */
  align?: "start" | "end";
  className?: string;
}

/**
 * A column header that sorts its table. Every one carries an icon, faint
 * until its column is the sorted one, so a header without an icon is one that
 * does not sort.
 */
export function SortHead<Key extends string>({
  label,
  sortKey,
  sort,
  onSort,
  descendingFirst = false,
  align = "start",
  className,
}: SortHeadProps<Key>): React.ReactNode {
  const active = sort.key === sortKey;
  const Icon = !active ? IconArrowsSort : sort.descending ? IconArrowDown : IconArrowUp;
  return (
    <TableHead
      aria-sort={!active ? "none" : sort.descending ? "descending" : "ascending"}
      className={cn(align === "end" && "text-right", className)}
    >
      <button
        type="button"
        className={cn(
          "group/sort inline-flex h-9 items-center gap-1 rounded-sm touch:h-11 whitespace-nowrap outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          align === "end" && "flex-row-reverse",
          active && "font-semibold text-foreground",
        )}
        onClick={() =>
          onSort({ key: sortKey, descending: active ? !sort.descending : descendingFirst })
        }
      >
        {label}
        <Icon
          className={cn("size-3.5 shrink-0", !active && "opacity-75 group-hover/sort:opacity-100")}
        />
      </button>
    </TableHead>
  );
}
