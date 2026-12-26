interface FilterPanelProps {
  /** How many filters are in force. Clear shows from one. */
  count: number;
  onClear: () => void;
  /** The filter groups. */
  children: React.ReactNode;
}

/** The filters under the categories in the pinned sidebar. */
export function FilterPanel({ count, onClear, children }: FilterPanelProps): React.ReactNode {
  return (
    <div className="mx-5 border-t pt-4 pb-6">
      <div className="mb-3 flex h-6 items-center justify-between">
        <h2 className="type-name font-bold">Filters</h2>
        {count > 0 && (
          <button
            type="button"
            className="rounded-sm font-medium text-link outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={onClear}
          >
            Clear
          </button>
        )}
      </div>
      {children}
    </div>
  );
}
