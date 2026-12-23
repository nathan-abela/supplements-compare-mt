import { IconX } from "@tabler/icons-react";

import { Badge } from "#/components/ui/badge";
import type { ActiveFilter, ListFilters } from "#/lib/list-filters";

interface ActiveFiltersProps {
  active: ActiveFilter[];
  onChange: (filters: ListFilters) => void;
}

/** The filters in force as chips, each with a button that takes it out. */
export function ActiveFilters({ active, onChange }: ActiveFiltersProps): React.ReactNode {
  if (active.length === 0) return null;
  return (
    <ul aria-label="Filters in use" className="flex flex-wrap gap-1.5 pb-3">
      {active.map(({ key, label, rest }) => (
        <li key={key}>
          <Badge
            variant="outline"
            className="h-7 gap-0 rounded-lg border-link py-0 pr-0 pl-2.5 type-meta font-medium text-link max-md:h-9"
          >
            {label}
            <button
              type="button"
              aria-label={`Remove ${label}`}
              className="grid h-full w-7 place-items-center rounded-r-lg outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:w-9"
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
