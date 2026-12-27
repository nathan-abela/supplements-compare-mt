import { IconExternalLink } from "@tabler/icons-react";
import { cn } from "cn";
import { memo, useCallback } from "react";

import { FavouriteMark } from "#/components/favourite";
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
import { AMOUNT_PRESETS, formatAmount, makeUp, planFor } from "#/lib/products/amount";
import type { ShopPrice } from "#/lib/catalogue/catalogue";
import { amountValue } from "#/lib/search/list-search";
import { formatEuro } from "#/lib/money";
import { flavourNote, rowKey, shopsNote, sizeLabel, sizesNote } from "#/lib/products/product-list";
import type { ListRow, Sort } from "#/lib/products/product-list";
import { shopById } from "#/lib/model/shops";
import type { UnitFamily } from "#/lib/model/units";

/** A middle dot with spaces that survive at the edge of a flex item. */
const SEPARATOR = "\u00a0·\u00a0";
/** The same before a long text, which may start a new line. */
const BREAKING_SEPARATOR = "\u00a0· ";
/**
 * How many shops a very wide screen lists beside the cheapest one. Few products have more, and a list without
 * the amount columns has room for another. The product page lists them all.
 */
const OTHER_SHOPS_SHOWN = { ranked: 2, unranked: 3 };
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
  isFavourite: boolean;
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
  isFavourite,
  canHover,
}: ProductRowProps) {
  const { product, best, plan, unitCents } = row;
  const shop = shopById(best.shop).name;
  const out = !best.inStock;
  const size = sizeLabel(product);
  const sizes = sizesNote(row);
  const flavour = flavourNote(product);
  const note = shopsNote(row);
  const others = product.shops.filter((price) => price.shop !== best.shop);
  const costAt = (price: ShopPrice): number =>
    plan && product.packSize
      ? planFor(product.packSize.amount, price.priceCents, amount).costCents
      : price.priceCents;
  const picture = (
    <FavouriteMark isFavourite={isFavourite}>
      <PackPicture product={product} size={48} dimmed={out} />
    </FavouriteMark>
  );
  const unitPrice =
    family && unitCents !== null
      ? `${formatEuro(Math.round(unitCents))}/${AMOUNT_PRESETS[family].unitLabel}`
      : null;
  const showsEach = !plan || plan.packs > 1;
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
      className={cn("relative hover:bg-accent active:bg-accent md:h-16", PHONE_ROW)}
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
                <span className="shrink-0 type-meta text-muted-foreground max-2xl:hidden wide:hidden">
                  {product.brand}
                </span>
              )}
              <ProductLink
                product={product}
                amount={amountValue(amount, family)}
                origin="list"
                className={cn(
                  "type-name outline-none max-2xl:line-clamp-2 max-2xl:[overflow-wrap:anywhere] 2xl:max-ultra:truncate ultra:line-clamp-2 after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
                  out && "text-muted-foreground",
                )}
                title={product.name}
              >
                {product.name}
              </ProductLink>
            </div>
            <div className="flex items-center gap-x-1.5 type-meta text-muted-foreground max-md:flex-wrap">
              <span className="min-w-0 md:flex">
                {product.brand && <span className="md:truncate 2xl:hidden">{product.brand}</span>}
                {product.brand && size && <span className="shrink-0 2xl:hidden">{SEPARATOR}</span>}
                {size && <span className={cn("shrink-0", !out && "text-foreground")}>{size}</span>}
                {sizes && <span className="shrink-0">{SEPARATOR + sizes}</span>}
                {flavour && (
                  <span className={cn("md:truncate", !product.flavour && "max-2xl:hidden")}>
                    {(size ? BREAKING_SEPARATOR : "") + flavour}
                  </span>
                )}
              </span>
              <span className="shrink-0">{tag}</span>
            </div>
            <div className="flex flex-wrap gap-x-2 type-meta text-muted-foreground md:hidden">
              <span>{shop}</span>
              {note && <span className={cn("shrink-0", out && "font-semibold")}>{note}</span>}
            </div>
          </div>
        </div>
      </TableCell>

      <TableCell className="hidden truncate py-0 pr-0 pl-4 text-muted-foreground wide:table-cell">
        {product.brand}
      </TableCell>

      <TableCell
        className={cn(
          "py-0 pr-0 pl-4 text-muted-foreground",
          family ? "max-2xl:hidden" : "max-md:hidden",
        )}
      >
        <div className="truncate">{shop}</div>
        {note && (
          <div className={cn("type-meta text-muted-foreground", out && "font-semibold")}>
            {note}
          </div>
        )}
      </TableCell>

      {family && (
        <TableCell className="py-0 pr-0 pl-4 text-right text-muted-foreground max-md:hidden @max-4xl:py-2">
          <div className="flex items-center justify-end gap-2 ultra:flex-col-reverse ultra:items-end ultra:gap-0">
            <WasPrice price={best} />
            <span className={cn(!plan && "font-semibold text-foreground")}>
              {formatEuro(best.priceCents)}
            </span>
          </div>
          <div className="hidden justify-end type-meta max-2xl:@4xl:flex">{shopLine}</div>
          <div className="type-meta @4xl:hidden">
            <div className="truncate">{shop}</div>
            <div className="truncate">
              {note && <span className={cn(out && "font-semibold")}>{note}</span>}
              {note && unitPrice && SEPARATOR}
              {unitPrice}
            </div>
          </div>
        </TableCell>
      )}

      {family && (
        <TableCell className="py-0 pr-0 pl-4 text-right text-muted-foreground @max-4xl:hidden">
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
              {showsEach && (
                <span className="type-meta text-muted-foreground md:hidden">
                  {formatEuro(best.priceCents)} each
                </span>
              )}
              <span className="flex items-center gap-1.5 type-meta text-muted-foreground md:hidden">
                <WasPrice price={best} compact />
                {unitPrice}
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
          className="relative text-muted-foreground hover:bg-border touch:after:absolute touch:after:-inset-y-1 touch:after:right-0 touch:after:-left-2 hover:text-foreground"
          nativeButton={false}
          render={<a href={best.url} target="_blank" rel="noreferrer" />}
        >
          <IconExternalLink stroke={1.5} />
        </Button>
      </TableCell>

      <TableCell className="hidden py-0 pr-0 pl-8 ultra:table-cell">
        <div className={cn("grid gap-x-4", family ? "grid-cols-2" : "grid-cols-3")}>
          {others
            .slice(0, family ? OTHER_SHOPS_SHOWN.ranked : OTHER_SHOPS_SHOWN.unranked)
            .map((price) => (
              <a
                key={price.shop}
                href={price.url}
                target="_blank"
                rel="noreferrer"
                className="relative min-w-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="block truncate type-meta">{shopById(price.shop).name}</span>
                <span className="block truncate">
                  {formatEuro(costAt(price))}
                  {!price.inStock && <span className="type-meta">{SEPARATOR}Out of stock</span>}
                </span>
              </a>
            ))}
        </div>
      </TableCell>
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
  /** The rows that hold a favourite, by `rowKey`. */
  favourites: ReadonlySet<string>;
  onSort: (sort: Sort) => void;
}

/**
 * The results as a table, one product and pack size per row. Only rows near the
 * viewport are rendered. Its columns follow the table's own width, since the
 * sidebar takes its share of the screen: short of room, the unit price moves
 * under the pack price. On a very wide screen the name stops at the room it needs,
 * the other shops take what is left, and beside the filter column the brand gets a column.
 */
export function ProductTable({
  rows,
  family,
  amount,
  sort,
  lowestKey,
  favourites,
  onSort,
}: ProductTableProps): React.ReactNode {
  const isDesktop = useMediaQuery("(min-width: 48rem)");
  const canHover = useCanHover();
  const height = isDesktop ? ROW_HEIGHT.desktop : ROW_HEIGHT.phone;
  const { ref, measure, items, before, after } = useVirtualRows<HTMLTableSectionElement>(
    rows.length,
    height,
    0,
    useCallback((index: number) => rows[index].product.key, [rows]),
  );
  const head = "h-9 px-0 type-meta font-normal text-muted-foreground";

  return (
    <div className="@container">
      <Table className={cn("table-fixed", PHONE_BLOCK)}>
        <TableHeader className="max-md:hidden">
          <TableRow className="hover:bg-transparent">
            <SortHead
              label="Product"
              sortKey="name"
              sort={sort}
              onSort={onSort}
              className={cn(head, "ultra:w-128 wide:w-112")}
            />
            <TableHead className={cn(head, "hidden w-36 pl-4 wide:table-cell")}>Brand</TableHead>
            <TableHead
              className={cn(head, "w-43 pl-4", family ? "max-2xl:hidden" : "max-md:hidden")}
            >
              Shop
            </TableHead>
            {family ? (
              <>
                <SortHead
                  label="Pack price"
                  sortKey="pack"
                  sort={sort}
                  onSort={onSort}
                  align="end"
                  className={cn(head, "w-50 pl-4 max-2xl:@4xl:w-60 ultra:w-32")}
                />
                <SortHead
                  label={`Per ${AMOUNT_PRESETS[family].unitLabel}`}
                  sortKey="unit"
                  sort={sort}
                  onSort={onSort}
                  align="end"
                  className={cn(head, "w-27 pl-4 @max-4xl:hidden")}
                />
                <SortHead
                  label={`For ${formatAmount(amount, family)}`}
                  sortKey="cost"
                  sort={sort}
                  onSort={onSort}
                  align="end"
                  className={cn(head, "w-46 pr-3 2xl:w-50 wide:w-44")}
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
            <TableHead className={cn(head, "hidden pl-8 ultra:table-cell")}>Other shops</TableHead>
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
                isFavourite={favourites.has(rowKey(row.product))}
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
    </div>
  );
}
