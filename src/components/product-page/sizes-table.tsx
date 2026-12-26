import { cn } from "cn";

import { LowestTag } from "#/components/product-list/price-parts";
import { ProductLink } from "#/components/product-link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "#/components/ui/table";
import { AMOUNT_PRESETS, formatAmount, makeUp } from "#/lib/products/amount";
import { amountValue } from "#/lib/search/list-search";
import { formatEuro } from "#/lib/money";
import { sizeLabel } from "#/lib/products/product-list";
import { cheapestSize } from "#/lib/products/product-page";
import type { SizeRow } from "#/lib/products/product-page";
import { shopById } from "#/lib/model/shops";
import type { UnitFamily } from "#/lib/model/units";

const HEAD = "h-9 px-0 type-meta font-normal text-muted-foreground";

interface SizesTableProps {
  rows: SizeRow[];
  /** The key of the size this page is about. Its row is marked and does not link. */
  currentKey: string;
  family: UnitFamily;
  amount: number;
  /** The flavour the sizes are priced for. Null for any. */
  flavour: string | null;
}

/**
 * The product in every pack size, each priced for the amount at its cheapest
 * shop, so a bigger tub can be set against several small ones.
 */
export function SizesTable({
  rows,
  currentKey,
  family,
  amount,
  flavour,
}: SizesTableProps): React.ReactNode {
  const lowestKey = cheapestSize(rows)?.product.key;
  const amountLabel = formatAmount(amount, family);

  return (
    <section>
      <h2 className="pb-2 type-name font-bold">
        {rows.length} sizes{flavour && ` of ${flavour}`}
      </h2>
      <div className="-mx-3">
        <Table className="table-fixed">
          <TableHeader className="max-md:hidden">
            <TableRow className="hover:bg-transparent">
              <TableHead className={cn(HEAD, "pl-3")}>Size</TableHead>
              <TableHead className={cn(HEAD, "w-31 text-right")}>Pack price</TableHead>
              <TableHead className={cn(HEAD, "w-31 text-right")}>
                Per {AMOUNT_PRESETS[family].unitLabel}
              </TableHead>
              <TableHead className={cn(HEAD, "w-32 text-right")}>For {amountLabel}</TableHead>
              <TableHead className={cn(HEAD, "w-15")} />
            </TableRow>
          </TableHeader>
          <TableBody className="max-md:border-t">
            {rows.map(({ product, price, plan, costCents, unitCents }) => {
              const isCurrent = product.key === currentKey;
              const size = sizeLabel(product);
              const out = !price.inStock;
              return (
                <TableRow
                  key={product.key}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "relative",
                    isCurrent ? "bg-muted hover:bg-muted" : "hover:bg-accent",
                  )}
                >
                  <TableCell className="py-2.5 pr-0 pl-3 whitespace-normal">
                    <div className="flex items-center gap-2">
                      {isCurrent ? (
                        <span className="font-semibold">{size}</span>
                      ) : (
                        <ProductLink
                          product={product}
                          amount={amountValue(amount, family)}
                          origin="product"
                          className="font-semibold text-link outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                        >
                          {size}
                        </ProductLink>
                      )}
                      {product.key === lowestKey && <LowestTag amountLabel={amountLabel} />}
                    </div>
                    <div className="truncate type-meta text-muted-foreground">
                      {shopById(price.shop).name}
                      {out && <span className="font-semibold"> · Out of stock</span>}
                      {!out && product.shops.length > 1 && ` · ${product.shops.length} shops`}
                    </div>
                    <div className="type-meta text-muted-foreground md:hidden">
                      {formatEuro(price.priceCents)}
                      {unitCents !== null &&
                        ` · ${formatEuro(Math.round(unitCents))}/${AMOUNT_PRESETS[family].unitLabel}`}
                    </div>
                  </TableCell>
                  <TableCell className="py-2.5 pr-0 pl-4 text-right text-muted-foreground max-md:hidden">
                    {formatEuro(price.priceCents)}
                  </TableCell>
                  <TableCell className="py-2.5 pr-0 pl-4 text-right text-muted-foreground max-md:hidden">
                    {unitCents === null ? "-" : formatEuro(Math.round(unitCents))}
                  </TableCell>
                  <TableCell className="py-2.5 pr-0 pl-4 text-right max-md:w-40 max-md:pr-3">
                    <div className={cn("type-lead", out && "text-muted-foreground")}>
                      {formatEuro(costCents)}
                    </div>
                    {plan && product.packSize && (
                      <div className="type-meta whitespace-normal text-muted-foreground">
                        {makeUp(plan, product.packSize, product.form)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="w-15 p-0 max-md:hidden" />
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
