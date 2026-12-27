import { cn } from "cn";

import { Slider } from "#/components/ui/slider";
import { edgesToRange, rangeToEdges } from "#/lib/search/list-filters";
import type { PriceHistogram, PriceRange } from "#/lib/search/list-filters";
import { formatEuro } from "#/lib/money";

const THUMB_LABELS = ["Lowest price", "Highest price"] as const;

interface PriceRangeFilterProps {
  histogram: PriceHistogram;
  value: PriceRange | null;
  onChange: (range: PriceRange | null) => void;
}

/**
 * Costs of the chosen amount as bars over a two-thumb range. The thumbs move one bar at a
 * time, and a thumb at an outer edge leaves that end open. The figures are the
 * filter's own, which sit between two bars when other filters redraw the bars.
 */
export function PriceRangeFilter({
  histogram,
  value,
  onChange,
}: PriceRangeFilterProps): React.ReactNode {
  const { startCents, bars, maxCents } = histogram;
  const [low, high] = rangeToEdges(value, histogram);
  const tallest = Math.max(...bars, 1);

  return (
    <div>
      <div className="flex h-10 items-end gap-0.5" aria-hidden="true">
        {bars.map((count, index) => (
          <i
            key={index}
            className={cn(
              "min-h-0.5 flex-1 rounded-t-[2px]",
              count > 0 && index >= low && index < high ? "bg-primary" : "bg-input",
            )}
            style={{ height: `${(count / tallest) * 100}%` }}
          />
        ))}
      </div>
      <Slider
        data-base-ui-swipe-ignore
        min={0}
        max={bars.length}
        step={1}
        minStepsBetweenValues={1}
        thumbAlignment="center"
        thumbLabels={THUMB_LABELS}
        value={[low, high]}
        onValueChange={(edges) => {
          if (Array.isArray(edges)) onChange(edgesToRange(edges, histogram));
        }}
      />
      <div className="mt-1 flex justify-between type-meta max-pinned:type-body">
        <span>{formatEuro(value?.minCents ?? startCents)}</span>
        <span>{formatEuro(value?.maxCents ?? maxCents)}</span>
      </div>
    </div>
  );
}
