interface FilterPanelProps {
  /** How many filters are in force. Clear shows from one. */
  count?: number;
  onClear?: () => void;
  /** Draws the groups as a skeleton, which has their size because it is made of them. */
  isLoading?: boolean;
  /** The filter groups. */
  children?: React.ReactNode;
}

/** A list's filters, as the shell places them on screens with the pinned sidebar. */
export function FilterPanel({
  count = 0,
  onClear,
  isLoading,
  children,
}: FilterPanelProps): React.ReactNode {
  return (
    <div className="mx-5 border-t pt-4 pb-6 wide:border-t-0 wide:pt-5.5">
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
      {isLoading ? (
        <div data-skeleton inert aria-hidden="true">
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
