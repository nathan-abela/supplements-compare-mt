import { cn } from "cn";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select";
import type { SortState } from "#/components/sort-head";

export interface SortOption<Key extends string> extends SortState<Key> {
  label: string;
}

interface SortSelectProps<Key extends string> {
  options: SortOption<Key>[];
  sort: SortState<Key>;
  onSort: (sort: SortState<Key>) => void;
  className?: string;
}

function valueOf({ key, descending }: SortState<string>): string {
  return descending ? `-${key}` : key;
}

/**
 * A list's order as a menu. It offers both directions of every key, since a
 * phone and the grid view have no table header to reverse one with.
 */
export function SortSelect<Key extends string>({
  options,
  sort,
  onSort,
  className,
}: SortSelectProps<Key>): React.ReactNode {
  const find = (value: string | null): SortOption<Key> | undefined =>
    options.find((option) => valueOf(option) === value);
  return (
    <Select
      value={valueOf(sort)}
      onValueChange={(value: string | null) => {
        const picked = find(value);
        if (picked) onSort({ key: picked.key, descending: picked.descending });
      }}
    >
      <SelectTrigger
        aria-label="Sort"
        className={cn(
          "font-medium data-[size=default]:h-9 touch:data-[size=default]:h-11",
          className,
        )}
      >
        <SelectValue>{(value: string) => find(value)?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent
        align="end"
        alignItemWithTrigger={false}
        className="w-max min-w-(--anchor-width)"
      >
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={valueOf(option)} value={valueOf(option)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
