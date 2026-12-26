import { cn } from "cn";

import { Badge } from "#/components/ui/badge";
import type { ShopPrice } from "#/lib/catalogue/catalogue";
import { formatEuro } from "#/lib/money";
import { salePercent } from "#/lib/products/product-list";

interface WasPriceProps {
  price: ShopPrice;
  /** Leaves the struck price to screen readers and shows the tag alone, for narrow rows. */
  compact?: boolean;
}

/** The shop's struck "was" price with its red percent tag. Nothing when the price is not reduced. */
export function WasPrice({ price, compact }: WasPriceProps): React.ReactNode {
  const percent = salePercent(price);
  if (percent === null || price.compareAtCents === null || !price.inStock) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <s className={cn("text-muted-foreground", compact && "sr-only")}>
        <span className="sr-only">was </span>
        {formatEuro(price.compareAtCents)}
      </s>
      <Badge variant="sale">-{percent}%</Badge>
    </span>
  );
}

interface LowestTagProps {
  amountLabel: string;
  /** Reads "Lowest" at every width, for a card. */
  compact?: boolean;
}

/**
 * The green tag of the one product that reaches the amount for the least money.
 * Below a wide screen it reads "Lowest" alone, since the amount is the one picked above the list.
 */
export function LowestTag({ amountLabel, compact }: LowestTagProps): React.ReactNode {
  return (
    <Badge variant="good">
      Lowest<span className={compact ? "sr-only" : "max-xl:sr-only"}> for {amountLabel}</span>
    </Badge>
  );
}
