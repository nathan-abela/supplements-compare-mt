import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select";
import { BUNDLE_SORT_KEYS } from "#/lib/bundles";
import type { BundleSort, BundleSortKey } from "#/lib/bundles";

/** Each key as [first pick, the other direction]. The first is what the menu offers. */
const LABELS: Record<BundleSortKey, { label: [string, string]; descendingFirst: boolean }> = {
  saving: { label: ["Biggest saving", "Smallest saving"], descendingFirst: true },
  percent: { label: ["Biggest saving in %", "Smallest saving in %"], descendingFirst: true },
  singles: {
    label: ["Lowest bought separately", "Highest bought separately"],
    descendingFirst: false,
  },
  price: { label: ["Lowest price", "Highest price"], descendingFirst: false },
  name: { label: ["Name", "Name, Z to A"], descendingFirst: false },
};

interface BundleSortSelectProps {
  sort: BundleSort;
  onSort: (sort: BundleSort) => void;
}

/** The bundles list's order as a menu, the only way to sort on a phone, where the table has no header. */
export function BundleSortSelect({ sort, onSort }: BundleSortSelectProps): React.ReactNode {
  return (
    <Select
      value={sort.key}
      onValueChange={(key: BundleSortKey | null) => {
        if (key) onSort({ key, descending: LABELS[key].descendingFirst });
      }}
    >
      <SelectTrigger
        aria-label="Sort"
        className="font-medium data-[size=default]:h-9 touch:data-[size=default]:h-11"
      >
        <SelectValue>
          {(key: BundleSortKey) => {
            const { label, descendingFirst } = LABELS[key];
            return label[sort.descending === descendingFirst ? 0 : 1];
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        <SelectGroup>
          {BUNDLE_SORT_KEYS.map((key) => (
            <SelectItem key={key} value={key}>
              {LABELS[key].label[0]}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
