import { IconExternalLink } from "@tabler/icons-react";
import { cn } from "cn";
import { memo } from "react";

import { PackPicture } from "#/components/pack-picture";
import { ProductLink } from "#/components/product-link";
import {
  hasPreview,
  PicturePreviewTrigger,
  PREVIEW_LINK,
  useCanHover,
} from "#/components/picture-preview";
import { LowestTag, WasPrice } from "#/components/product-list/price-parts";
import { SortHead } from "#/components/sort-head";
import { Button } from "#/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "#/components/ui/table";
import { useMediaQuery } from "#/hooks/use-media-query";
import { useVirtualRows } from "#/hooks/use-virtual-rows";
import { AMOUNT_PRESETS, formatAmount, makeUp, planFor } from "#/lib/amount";
import type { ShopPrice } from "#/lib/catalogue";
import { amountValue } from "#/lib/list-search";
import { formatEuro } from "#/lib/money";
import { flavourNote, shopsNote, sizeLabel } from "#/lib/product-list";
import type { ListRow, Sort } from "#/lib/product-list";
import { shopById, SHOPS } from "#/lib/shops";
import type { UnitFamily } from "#/lib/units";

/** A middle dot with spaces that survive at the edge of a flex item. */
const SEPARATOR = "\u00a0·\u00a0";
const ROW_HEIGHT = { desktop: 64, phone: 80 };
/**
 * Below the desktop width the table's parts become blocks and each row a flex
 * line, so a row's price takes only the room it needs and the name gets the rest.
 */
const PHONE_BLOCK = "max-md:block";
const PHONE_ROW = "max-md:flex max-md:min-h-20 max-md:items-center max-md:gap-3 max-md:py-2";

interface ProductRowProps {
  row: ListRow;
  index: number;
  measure: (row: Element | null) => void;
  family: UnitFamily | null;
  amount: number;
  isLowest: boolean;
  /** Whether the pointer can hover, so the picture can open its enlarged copy. */
  canHover: boolean;
}

const ProductRow = memo(function ProductRow({
  row,
  index,
  measure,
  family,
  amount,
  isLowest,
  canHover,
}: ProductRowProps) {
  const { product, best, plan, unitCents } = row;
  const shop = shopById(best.shop).name;
  const out = !best.inStock;
  const size = sizeLabel(product);
  const flavour = flavourNote(product);
  const note = shopsNote(row);
  const others = product.shops.slice(1, 3);
  const costAt = (price: ShopPrice): number =>
    plan && product.packSize
      ? planFor(product.packSize.amount, price.priceCents, amount).costCents
      : price.priceCents;
  const picture = <PackPicture product={product} size={48} dimmed={out} />;
  const tag = isLowest && family ? <LowestTag amountLabel={formatAmount(amount, family)} /> : null;
  const shopLine = (
    <span className="flex min-w-0">
      <span className="truncate">{shop}</span>
      {note && <span className={cn("shrink-0", out && "font-semibold")}>{SEPARATOR + note}</span>}
    </span>
  );

  return (
    <TableRow
      ref={measure}
      data-index={index}
      className={cn("relative hover:bg-accent md:h-16", PHONE_ROW)}
    >
      <TableCell className={cn("p-0 whitespace-normal max-md:min-w-0 max-md:flex-1", PHONE_BLOCK)}>
        <div className="flex items-center gap-3">
          {canHover && hasPreview(product) ? (
            <PicturePreviewTrigger
              picture={product}
              shownAt={48}
              render={
                <ProductLink
                  product={product}
                  amount={amountValue(amount, family)}
                  origin="list"
                  {...PREVIEW_LINK}
                />
              }
            >
              {picture}
            </PicturePreviewTrigger>
          ) : (
            picture
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5">
              {product.brand && (
                <span className="shrink-0 type-meta text-muted-foreground max-2xl:hidden">
                  {product.brand}
                </span>
              )}
              <ProductLink
                product={product}
                amount={amountValue(amount, family)}
                origin="list"
                className={cn(
                  "type-name outline-none max-md:line-clamp-2 md:truncate after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
                  out && "text-muted-foreground",
                )}
                title={product.name}
              >
                {product.name}
              </ProductLink>
            </div>
            <div className="flex items-center gap-x-1.5 type-meta text-muted-foreground max-md:flex-wrap">
              <span className="flex min-w-0">
                {product.brand && <span className="truncate 2xl:hidden">{product.brand}</span>}
                {product.brand && size && <span className="shrink-0 2xl:hidden">{SEPARATOR}</span>}
                {size && <span className={cn("shrink-0", !out && "text-foreground")}>{size}</span>}
                {flavour && (
                  <span className="truncate max-2xl:hidden">
                    {(size ? SEPARATOR : "") + flavour}
                  </span>
                )}
              </span>
              <span className="shrink-0">{tag}</span>
            </div>
            <div className="flex flex-wrap gap-x-2 type-meta text-muted-foreground md:hidden">
              <span className="truncate">{shop}</span>
              {note && <span className={cn("shrink-0", out && "font-semibold")}>{note}</span>}
            </div>
          </div>
        </div>
      </TableCell>

      <TableCell className="py-0 pr-0 pl-4 text-muted-foreground max-2xl:hidden">
        <div className="truncate">{shop}</div>
        {note && (
          <div className={cn("type-meta text-muted-foreground", out && "font-semibold")}>
            {note}
          </div>
        )}
      </TableCell>

      {family && (
        <TableCell className="py-0 pr-0 pl-4 text-right text-muted-foreground max-md:hidden">
          <div className="flex items-center justify-end gap-2">
            <WasPrice price={best} />
            <span className={cn(!plan && "font-semibold text-foreground")}>
              {formatEuro(best.priceCents)}
            </span>
          </div>
          <div className="flex justify-end type-meta 2xl:hidden">{shopLine}</div>
        </TableCell>
      )}

      {family && (
        <TableCell className="py-0 pr-0 pl-4 text-right text-muted-foreground max-lg:hidden">
          {unitCents === null ? "-" : formatEuro(Math.round(unitCents))}
        </TableCell>
      )}

      <TableCell
        className={cn(
          "py-0 pr-0 pl-3 text-right max-md:shrink-0 max-md:pl-0 2xl:pl-6",
          PHONE_BLOCK,
        )}
      >
        <div
          className={cn(
            "flex flex-col items-end justify-center md:h-12 md:rounded-lg md:bg-muted md:px-3",
            out && "text-muted-foreground",
          )}
        >
          {family ? (
            <>
              <span className={cn("type-lead", !plan && "text-muted-foreground")}>
                {plan ? formatEuro(plan.costCents) : "-"}
              </span>
              {plan && product.packSize && (
                <span className="type-meta text-muted-foreground">
                  {makeUp(plan, product.packSize, product.form)}
                </span>
              )}
              <span className="flex items-center gap-1.5 type-meta text-muted-foreground md:hidden">
                <WasPrice price={best} compact />
                {formatEuro(best.priceCents)} each
              </span>
            </>
          ) : (
            <>
              <span className="type-lead">{formatEuro(best.priceCents)}</span>
              <span className="type-meta">
                <WasPrice price={best} />
              </span>
            </>
          )}
        </div>
      </TableCell>

      <TableCell className="py-0 pr-0 pl-3 max-md:hidden">
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={`View at ${shop}`}
          className="relative text-muted-foreground hover:bg-border hover:text-foreground"
          nativeButton={false}
          render={<a href={best.url} target="_blank" rel="noreferrer" />}
        >
          <IconExternalLink stroke={1.5} />
        </Button>
      </TableCell>

      <TableCell className="hidden py-0 pr-0 pl-8 type-meta text-muted-foreground ultra:table-cell vast:hidden">
        {others.length === 0 && "-"}
        {others.map((other) => (
          <div key={other.shop} className="flex justify-between gap-3">
            <span className="truncate">
              {shopById(other.shop).name}
              {!other.inStock && " · Out of stock"}
            </span>
            <span>{formatEuro(costAt(other))}</span>
          </div>
        ))}
      </TableCell>

      {SHOPS.map(({ id }) => {
        const price = product.shops.find((entry) => entry.shop === id);
        return (
          <TableCell key={id} className="hidden py-0 pr-0 pl-4 text-right vast:table-cell">
            {price ? (
              <a
                href={price.url}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  "relative rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring",
                  price.shop === best.shop ? "font-semibold" : "text-muted-foreground",
                )}
              >
                {formatEuro(costAt(price))}
              </a>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
            {price && !price.inStock && (
              <div className="type-unit text-muted-foreground">Out of stock</div>
            )}
          </TableCell>
        );
      })}
    </TableRow>
  );
});

interface ProductTableProps {
  rows: ListRow[];
  /** Null for a list that is not ranked by amount. Its pack price is then the lead figure. */
  family: UnitFamily | null;
  amount: number;
  sort: Sort;
  /** Key of the product that carries the green tag, or null. */
  lowestKey: string | null;
  onSort: (sort: Sort) => void;
}

/** The results as a table, one product and pack size per row. Only rows near the viewport are rendered. */
export function ProductTable({
  rows,
  family,
  amount,
  sort,
  lowestKey,
  onSort,
}: ProductTableProps): React.ReactNode {
  const isDesktop = useMediaQuery("(min-width: 48rem)");
  const canHover = useCanHover();
  const height = isDesktop ? ROW_HEIGHT.desktop : ROW_HEIGHT.phone;
  const { ref, measure, items, before, after } = useVirtualRows<HTMLTableSectionElement>(
    rows.length,
    height,
  );
  const head = "h-9 px-0 type-meta font-normal text-muted-foreground";

  return (
    <>
      <Table className={cn("table-fixed", PHONE_BLOCK)}>
        <TableHeader className="max-md:hidden">
          <TableRow className="hover:bg-transparent">
            <SortHead label="Product" sortKey="name" sort={sort} onSort={onSort} className={head} />
            <TableHead className={cn(head, "w-43 pl-4 max-2xl:hidden")}>Shop</TableHead>
            {family ? (
              <>
                <SortHead
                  label="Pack price"
                  sortKey="pack"
                  sort={sort}
                  onSort={onSort}
                  align="end"
                  className={cn(head, "w-50 pl-4")}
                />
                <SortHead
                  label={`Per ${AMOUNT_PRESETS[family].unitLabel}`}
                  sortKey="unit"
                  sort={sort}
                  onSort={onSort}
                  align="end"
                  className={cn(head, "w-27 pl-4 max-lg:hidden")}
                />
                <SortHead
                  label={`For ${formatAmount(amount, family)}`}
                  sortKey="cost"
                  sort={sort}
                  onSort={onSort}
                  align="end"
                  className={cn(head, "w-46 pr-3 2xl:w-50")}
                />
              </>
            ) : (
              <SortHead
                label="Pack price"
                sortKey="pack"
                sort={sort}
                onSort={onSort}
                align="end"
                className={cn(head, "w-50 pr-3")}
              />
            )}
            <TableHead className={cn(head, "w-12")} />
            <TableHead className={cn(head, "hidden w-80 pl-8 ultra:table-cell vast:hidden")}>
              Other shops
            </TableHead>
            {SHOPS.map(({ id, name }) => (
              <TableHead
                key={id}
                className={cn(head, "hidden w-40 pl-4 text-right vast:table-cell")}
              >
                {name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody ref={ref} className={PHONE_BLOCK}>
          {before > 0 && (
            <tr aria-hidden="true" className={PHONE_BLOCK}>
              <td style={{ height: before }} className={PHONE_BLOCK} />
            </tr>
          )}
          {items.map(({ index }) => {
            const row = rows[index];
            return (
              <ProductRow
                key={row.product.key}
                row={row}
                index={index}
                measure={measure}
                family={family}
                amount={amount}
                isLowest={row.product.key === lowestKey}
                canHover={canHover}
              />
            );
          })}
          {after > 0 && (
            <tr aria-hidden="true" className={PHONE_BLOCK}>
              <td style={{ height: after }} className={PHONE_BLOCK} />
            </tr>
          )}
        </TableBody>
      </Table>
    </>
  );
}
