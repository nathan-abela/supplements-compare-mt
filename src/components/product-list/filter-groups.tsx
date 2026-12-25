import { cn } from "cn";
import { useState } from "react";

import { PriceRangeFilter } from "#/components/product-list/price-range";
import { Checkbox } from "#/components/ui/checkbox";
import { Switch } from "#/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { AMOUNT_PRESETS } from "#/lib/amount";
import type { FilterFacets, FilterOption, ListFilters } from "#/lib/list-filters";
import type { UnitFamily } from "#/lib/units";

/** How many brands show before "Show all". Ticked ones always show. */
const BRANDS_SHOWN = 6;

function toggled<Value>(values: Value[], value: Value): Value[] {
  return values.includes(value) ? values.filter((other) => other !== value) : [...values, value];
}

function Group({ label, children }: { label: string; children: React.ReactNode }): React.ReactNode {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 type-meta font-semibold">{label}</legend>
      {children}
    </fieldset>
  );
}

interface ChipsProps<Id extends string> {
  options: FilterOption<Id>[];
  value: Id[];
  onChange: (value: Id[]) => void;
}

function Chips<Id extends string>({ options, value, onChange }: ChipsProps<Id>): React.ReactNode {
  return (
    <ToggleGroup
      multiple
      variant="chip"
      spacing={1.5}
      className="w-full flex-wrap"
      value={value}
      onValueChange={(picked: string[]) =>
        onChange(options.map(({ id }) => id).filter((id) => picked.includes(id)))
      }
    >
      {options.map(({ id, label }) => (
        <ToggleGroupItem key={id} value={id}>
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

interface ChecksProps<Id extends string> {
  options: FilterOption<Id>[];
  value: Id[];
  onChange: (value: Id[]) => void;
}

function Checks<Id extends string>({ options, value, onChange }: ChecksProps<Id>): React.ReactNode {
  return options.map(({ id, label, count }) => (
    <label
      key={id}
      className={cn(
        "flex h-8 items-center gap-2.5 max-pinned:h-11 touch:h-11",
        count === 0 && !value.includes(id) && "text-muted-foreground",
      )}
    >
      <Checkbox checked={value.includes(id)} onCheckedChange={() => onChange(toggled(value, id))} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="type-meta text-muted-foreground max-pinned:type-body">
        {count.toLocaleString("en")}
      </span>
    </label>
  ));
}

interface SwitchRowProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function SwitchRow({ label, checked, onChange }: SwitchRowProps): React.ReactNode {
  return (
    <label className="flex h-9 items-center justify-between gap-2.5 max-pinned:h-11 touch:h-11">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

interface FilterGroupsProps {
  facets: FilterFacets;
  filters: ListFilters;
  /** Null for a list that is not ranked, which then has no unit price or pack size group. */
  family: UnitFamily | null;
  onChange: (filters: ListFilters) => void;
}

/**
 * Every filter group, in the order the sidebar, the drawer and the phone sheet
 * all show them. A group with nothing to choose between is left out.
 */
export function FilterGroups({
  facets,
  filters,
  family,
  onChange,
}: FilterGroupsProps): React.ReactNode {
  const [showsAllBrands, setShowsAllBrands] = useState(false);
  const { forms, shops, brands, sizes, histogram } = facets;
  const shownBrands = showsAllBrands
    ? brands
    : brands.filter(({ id }, index) => index < BRANDS_SHOWN || filters.brands.includes(id));
  const offeredSizes = sizes.filter(({ id, count }) => count > 0 || filters.sizes.includes(id));

  return (
    <div className="flex flex-col gap-5">
      {family && histogram.bars.length > 1 && (
        <Group label={`Price per ${AMOUNT_PRESETS[family].unitLabel}`}>
          <PriceRangeFilter
            histogram={histogram}
            value={filters.price}
            onChange={(price) => onChange({ ...filters, price })}
          />
        </Group>
      )}
      {(forms.length > 1 || filters.forms.length > 0) && (
        <Group label="Form">
          <Chips
            options={forms}
            value={filters.forms}
            onChange={(picked) => onChange({ ...filters, forms: picked, sizes: [], price: null })}
          />
        </Group>
      )}
      <Group label="Shop">
        <Checks
          options={shops}
          value={filters.shops}
          onChange={(picked) => onChange({ ...filters, shops: picked })}
        />
      </Group>
      {(brands.length > 1 || filters.brands.length > 0) && (
        <Group label="Brand">
          <Checks
            options={shownBrands}
            value={filters.brands}
            onChange={(picked) => onChange({ ...filters, brands: picked })}
          />
          {brands.length > BRANDS_SHOWN && (
            <button
              type="button"
              className="h-8 rounded-sm font-medium text-link outline-none select-none focus-visible:ring-2 focus-visible:ring-ring max-pinned:h-11 touch:h-11"
              onClick={() => setShowsAllBrands(!showsAllBrands)}
            >
              {showsAllBrands ? "Show fewer" : `Show all ${brands.length}`}
            </button>
          )}
        </Group>
      )}
      {(offeredSizes.length > 1 || filters.sizes.length > 0) && (
        <Group label="Pack size">
          <Chips
            options={offeredSizes}
            value={filters.sizes}
            onChange={(picked) => onChange({ ...filters, sizes: picked })}
          />
        </Group>
      )}
      <div>
        <SwitchRow
          label="In stock only"
          checked={filters.inStock}
          onChange={(inStock) => onChange({ ...filters, inStock })}
        />
        <SwitchRow
          label="On sale"
          checked={filters.onSale}
          onChange={(onSale) => onChange({ ...filters, onSale })}
        />
      </div>
    </div>
  );
}
