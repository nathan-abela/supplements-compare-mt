import { IconX } from "@tabler/icons-react";

import { Badge } from "#/components/ui/badge";
import type { ActiveFilter } from "#/lib/search/list-filters";

interface ActiveFiltersProps<Filters> {
  active: ActiveFilter<Filters>[];
  onChange: (filters: Filters) => void;
}

/** The filters in force as chips, each with a button that takes it out. */
export function ActiveFilters<Filters>({
  active,
  onChange,
}: ActiveFiltersProps<Filters>): React.ReactNode {
  if (active.length === 0) return null;
  return (
    <ul
      aria-label="Filters in use"
      className="flex flex-wrap gap-1.5 pb-3 max-md:pt-3 touch:gap-2.5"
    >
      {active.map(({ key, label, rest }) => (
        <li key={key} className="max-w-full">
          <Badge
            variant="outline"
            className="h-7 max-w-full gap-0 overflow-visible rounded-lg border-link py-0 pr-0 pl-2.5 type-meta font-medium text-link touch:h-9"
          >
            <span className="truncate">{label}</span>
            <button
              type="button"
              aria-label={`Remove ${label}`}
              className="relative grid h-full w-7 shrink-0 place-items-center rounded-r-lg outline-none focus-visible:ring-2 focus-visible:ring-ring touch:w-9 touch:after:absolute touch:after:-inset-1.25"
              onClick={() => onChange(rest)}
            >
              <IconX className="size-3.5" />
            </button>
          </Badge>
        </li>
      ))}
    </ul>
  );
}
