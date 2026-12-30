import { IconLayoutGrid, IconList } from "@tabler/icons-react";

import { AmountControl } from "#/components/amount-control";
import { ListActions } from "#/components/product-list/list-actions";
import { SortSelect } from "#/components/sort-select";
import type { SortOption } from "#/components/sort-select";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { AMOUNT_PRESETS, formatAmount } from "#/lib/products/amount";
import { VIEWS } from "#/lib/search/list-search";
import type { View } from "#/lib/search/list-search";
import type { Sort, SortKey } from "#/lib/products/product-list";
import type { UnitFamily } from "#/lib/model/units";

interface ListToolbarProps {
  title: string;
  summary: string;
  /** Null for a list that is not ranked by amount, which then has no Amount control. */
  family: UnitFamily | null;
  /** The amounts to offer. */
  presets: readonly number[];
  amount: number;
  sort: Sort;
  view: View;
  onAmount: (amount: number) => void;
  onSort: (sort: Sort) => void;
  onView: (view: View) => void;
  /** The Filters button of a screen without the sidebar. It comes first, and on a phone it sits beside the sort menu. */
  children?: React.ReactNode;
}

function sortOptions(family: UnitFamily | null, amount: number): SortOption<SortKey>[] {
  const figures: [SortKey, string][] = family
    ? [
        ["cost", `cost for ${formatAmount(amount, family)}`],
        ["unit", `per ${AMOUNT_PRESETS[family].unitLabel}`],
        ["pack", "pack price"],
      ]
    : [["pack", "pack price"]];
  return [
    ...figures.flatMap(([key, label]) => [
      { key, descending: false, label: `Lowest ${label}` },
      { key, descending: true, label: `Highest ${label}` },
    ]),
    { key: "name", descending: false, label: "Name, A to Z" },
    { key: "name", descending: true, label: "Name, Z to A" },
  ];
}

/**
 * The line above the results: heading, counts, and the amount, view and sort controls.
 * On a phone its parts stack straight into the page, so the last one can stick.
 * CSS picks where the Filters button goes, since the prerendered page does not know the screen.
 */
export function ListToolbar({
  title,
  summary,
  family,
  presets,
  amount,
  sort,
  view,
  onAmount,
  onSort,
  onView,
  children,
}: ListToolbarProps): React.ReactNode {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4 max-md:contents">
      <div className="flex flex-wrap items-baseline gap-x-3 max-md:pt-4 max-md:pb-3">
        <h1 className="type-heading">{title}</h1>
        <p className="type-meta text-muted-foreground">{summary}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3 max-md:contents">
        <div className="contents max-md:hidden">{children}</div>
        {family && (
          <AmountControl family={family} presets={presets} amount={amount} onAmount={onAmount} />
        )}
        <ToggleGroup
          aria-label="View"
          variant="segment"
          spacing={0.5}
          className="bg-muted p-0.5 max-md:hidden"
          value={[view]}
          onValueChange={([picked]: string[]) => {
            const next = VIEWS.find((candidate) => candidate === picked);
            if (next) onView(next);
          }}
        >
          <ToggleGroupItem value="list" aria-label="List view" className="touch:size-11">
            <IconList />
          </ToggleGroupItem>
          <ToggleGroupItem value="grid" aria-label="Grid view" className="touch:size-11">
            <IconLayoutGrid />
          </ToggleGroupItem>
        </ToggleGroup>
        <ListActions>
          <div className="contents md:hidden">{children}</div>
          <SortSelect options={sortOptions(family, amount)} sort={sort} onSort={onSort} />
        </ListActions>
      </div>
    </div>
  );
}
