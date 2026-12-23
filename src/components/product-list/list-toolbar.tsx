import { IconLayoutGrid, IconList } from "@tabler/icons-react";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { AMOUNT_PRESETS, formatAmount } from "#/lib/amount";
import { VIEWS } from "#/lib/list-search";
import type { View } from "#/lib/list-search";
import type { Sort, SortKey } from "#/lib/product-list";
import type { UnitFamily } from "#/lib/units";

interface ListToolbarProps {
  title: string;
  summary: string;
  /** Null for a list that is not ranked by amount, which then has no Amount control. */
  family: UnitFamily | null;
  amount: number;
  sort: Sort;
  view: View;
  onAmount: (amount: number) => void;
  onSort: (sort: Sort) => void;
  onView: (view: View) => void;
  /** Sits before the Amount control, ex. the Filters button of a mid-width screen. */
  children?: React.ReactNode;
}

/** Counts and drinks are bare numbers in the control. Their unit is in the column header. */
function presetLabel(preset: number, family: UnitFamily): string {
  return family === "count" || family === "drinks" ? String(preset) : formatAmount(preset, family);
}

function sortLabels(family: UnitFamily | null, amount: number): Partial<Record<SortKey, string>> {
  const ranked = family
    ? {
        cost: `cost for ${formatAmount(amount, family)}`,
        unit: `per ${AMOUNT_PRESETS[family].unitLabel}`,
      }
    : {};
  return { ...ranked, pack: "pack price", name: "Name" };
}

function sortLabel(label: string, key: SortKey, descending: boolean): string {
  if (key === "name") return descending ? "Name, Z to A" : "Name";
  return `${descending ? "Highest" : "Lowest"} ${label}`;
}

/** The line above the results: heading, counts, and the amount, view and sort controls. */
export function ListToolbar({
  title,
  summary,
  family,
  amount,
  sort,
  view,
  onAmount,
  onSort,
  onView,
  children,
}: ListToolbarProps): React.ReactNode {
  const labels = Object.entries(sortLabels(family, amount)) as [SortKey, string][];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h1 className="type-heading">{title}</h1>
        <p className="type-meta text-muted-foreground">{summary}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3 max-md:w-full md:ml-auto">
        {children}
        {family && (
          <div className="flex items-center gap-3 max-md:w-full">
            <span className="text-muted-foreground max-md:sr-only">Amount</span>
            <ToggleGroup
              aria-label="Amount"
              variant="segment"
              spacing={0.5}
              className="bg-muted p-0.5 max-md:w-full"
              value={[String(amount)]}
              onValueChange={([picked]: string[]) => {
                if (picked) onAmount(Number(picked));
              }}
            >
              {AMOUNT_PRESETS[family].presets.map((preset) => (
                <ToggleGroupItem
                  key={preset}
                  value={String(preset)}
                  className="max-md:h-11 max-md:flex-1"
                >
                  {presetLabel(preset, family)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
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
          <ToggleGroupItem value="list" aria-label="List view">
            <IconList />
          </ToggleGroupItem>
          <ToggleGroupItem value="grid" aria-label="Grid view">
            <IconLayoutGrid />
          </ToggleGroupItem>
        </ToggleGroup>
        <Select
          value={sort.key}
          onValueChange={(key: SortKey | null) => {
            if (key) onSort({ key, descending: false });
          }}
        >
          <SelectTrigger
            aria-label="Sort"
            className="font-medium data-[size=default]:h-11 max-md:w-full md:data-[size=default]:h-9"
          >
            <SelectValue>
              {(key: SortKey) =>
                sortLabel(sortLabels(family, amount)[key] ?? "", key, sort.descending)
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false}>
            <SelectGroup>
              {labels.map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {sortLabel(label, key, false)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
