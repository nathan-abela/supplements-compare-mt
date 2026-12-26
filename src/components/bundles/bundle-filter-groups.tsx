import { Brands, Checks, Group, SwitchRow } from "#/components/product-list/filter-groups";
import type { BundleFacets, BundleFilters } from "#/lib/bundles/bundle-filters";

interface BundleFilterGroupsProps {
  facets: BundleFacets;
  filters: BundleFilters;
  onChange: (filters: BundleFilters) => void;
}

/** The bundles list's filter groups, in the order the sidebar, the drawer and the phone sheet show them. */
export function BundleFilterGroups({
  facets,
  filters,
  onChange,
}: BundleFilterGroupsProps): React.ReactNode {
  return (
    <div className="flex flex-col gap-5">
      <Group label="Contains">
        <Checks
          options={facets.contains}
          value={filters.contains}
          onChange={(contains) => onChange({ ...filters, contains })}
        />
      </Group>
      <Group label="Shop">
        <Checks
          options={facets.shops}
          value={filters.shops}
          onChange={(shops) => onChange({ ...filters, shops })}
        />
      </Group>
      {(facets.brands.length > 1 || filters.brands.length > 0) && (
        <Group label="Brand">
          <Brands
            options={facets.brands}
            value={filters.brands}
            onChange={(brands) => onChange({ ...filters, brands })}
          />
        </Group>
      )}
      <SwitchRow
        label="In stock only"
        checked={filters.inStock}
        onChange={(inStock) => onChange({ ...filters, inStock })}
      />
    </div>
  );
}
