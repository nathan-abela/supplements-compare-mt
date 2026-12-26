import { SortSelect } from "#/components/sort-select";
import type { SortOption } from "#/components/sort-select";
import type { BundleSort, BundleSortKey } from "#/lib/bundles/bundles";

const OPTIONS: SortOption<BundleSortKey>[] = [
  { key: "saving", descending: true, label: "Biggest saving" },
  { key: "saving", descending: false, label: "Smallest saving" },
  { key: "percent", descending: true, label: "Biggest saving in %" },
  { key: "percent", descending: false, label: "Smallest saving in %" },
  { key: "singles", descending: false, label: "Lowest bought separately" },
  { key: "singles", descending: true, label: "Highest bought separately" },
  { key: "price", descending: false, label: "Lowest price" },
  { key: "price", descending: true, label: "Highest price" },
  { key: "name", descending: false, label: "Name, A to Z" },
  { key: "name", descending: true, label: "Name, Z to A" },
];

interface BundleSortSelectProps {
  sort: BundleSort;
  onSort: (sort: BundleSort) => void;
}

/** The bundles list's order as a menu, the only way to sort on a phone, where the table has no header. */
export function BundleSortSelect({ sort, onSort }: BundleSortSelectProps): React.ReactNode {
  return <SortSelect options={OPTIONS} sort={sort} onSort={onSort} className="max-md:w-full" />;
}
