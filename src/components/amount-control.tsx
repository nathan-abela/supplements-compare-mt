import { cn } from "cn";

import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { formatAmount } from "#/lib/products/amount";
import type { UnitFamily } from "#/lib/model/units";

/** Counts and drinks are bare numbers in the control. Their unit is named beside the figures. */
function presetLabel(preset: number, family: UnitFamily): string {
  return family === "count" || family === "drinks" ? String(preset) : formatAmount(preset, family);
}

interface AmountControlProps {
  family: UnitFamily;
  /** The amounts to offer. */
  presets: readonly number[];
  amount: number;
  onAmount: (amount: number) => void;
}

/**
 * The amount every price on the screen is worked out for. In a narrow
 * `@container` a long row of amounts becomes two rows of three.
 */
export function AmountControl({
  family,
  presets,
  amount,
  onAmount,
}: AmountControlProps): React.ReactNode {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 max-md:w-full">
      <span className="text-muted-foreground max-md:sr-only">Amount</span>
      <ToggleGroup
        aria-label="Amount"
        variant="segment"
        spacing={0.5}
        className={cn(
          "bg-muted p-0.5 max-md:w-full",
          presets.length > 4 &&
            "md:@max-[18.25rem]:grid md:@max-[18.25rem]:w-full md:@max-[18.25rem]:grid-cols-3",
        )}
        value={[String(amount)]}
        onValueChange={([picked]: string[]) => {
          if (picked) onAmount(Number(picked));
        }}
      >
        {presets.map((preset) => (
          <ToggleGroupItem key={preset} value={String(preset)} className="max-md:flex-1 touch:h-11">
            {presetLabel(preset, family)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
