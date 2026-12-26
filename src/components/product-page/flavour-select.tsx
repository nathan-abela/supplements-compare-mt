import { cn } from "cn";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select";
import { formatEuro } from "#/lib/money";
import type { FlavourOption } from "#/lib/products/flavour-prices";

/** The menu's value for no flavour in particular. */
const ANY = "";
const ANY_LABEL = "Any flavour";

interface FlavourSelectProps {
  options: FlavourOption[];
  /** The flavour the page is priced for. Null for any. */
  value: string | null;
  /** A flavour to name for as long as its picture is pointed at. */
  peeked: string | null;
  onChange: (flavour: string | null) => void;
}

/** The flavour to price the product for, each with its lowest price. */
export function FlavourSelect({
  options,
  value,
  peeked,
  onChange,
}: FlavourSelectProps): React.ReactNode {
  return (
    <Select
      value={value ?? ANY}
      onValueChange={(picked: string | null) => onChange(picked || null)}
    >
      <SelectTrigger
        aria-label="Flavour"
        className="w-full max-w-90 data-[size=default]:h-9 max-md:max-w-none max-md:data-[size=default]:h-12 touch:data-[size=default]:h-11"
      >
        <SelectValue>{(picked: string) => peeked ?? (picked || ANY_LABEL)}</SelectValue>
      </SelectTrigger>
      <SelectContent
        align="start"
        alignItemWithTrigger={false}
        className="max-h-[min(24rem,var(--available-height))] w-max max-w-(--available-width) min-w-(--anchor-width)"
      >
        <SelectGroup>
          <SelectItem value={ANY}>{ANY_LABEL}</SelectItem>
          {options.map(({ name, priceCents, inStock }) => (
            <SelectItem key={name} value={name}>
              <span
                className={cn(
                  "min-w-0 flex-1 whitespace-normal",
                  !inStock && "text-muted-foreground",
                )}
              >
                {name}
              </span>
              <span className="shrink-0 text-muted-foreground">
                {inStock ? formatEuro(priceCents) : "Out of stock"}
              </span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
