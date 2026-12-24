import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { AMOUNT_PRESETS, formatAmount } from "#/lib/amount";
import type { UnitFamily } from "#/lib/units";

/** Counts and drinks are bare numbers in the control. Their unit is named beside the figures. */
function presetLabel(preset: number, family: UnitFamily): string {
  return family === "count" || family === "drinks" ? String(preset) : formatAmount(preset, family);
}

interface AmountControlProps {
  family: UnitFamily;
  /** The amounts to offer. The family's presets when left out. */
  presets?: readonly number[];
  amount: number;
  onAmount: (amount: number) => void;
}

/** The amount every price on the screen is worked out for, as the family's presets. */
export function AmountControl({
  family,
  presets = AMOUNT_PRESETS[family].presets,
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
        className="bg-muted p-0.5 max-md:w-full"
        value={[String(amount)]}
        onValueChange={([picked]: string[]) => {
          if (picked) onAmount(Number(picked));
        }}
      >
        {presets.map((preset) => (
          <ToggleGroupItem
            key={preset}
            value={String(preset)}
            className="max-md:h-11 max-md:flex-1"
          >
            {presetLabel(preset, family)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
