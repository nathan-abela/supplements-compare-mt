import { IconExternalLink } from "@tabler/icons-react";
import { cn } from "cn";
import { Fragment } from "react";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "#/components/ui/table";
import { AMOUNT_PRESETS, formatAmount, makeUp } from "#/lib/products/amount";
import type { Product, ShopPrice } from "#/lib/catalogue/catalogue";
import { formatDate } from "#/lib/dates";
import { formatEuro } from "#/lib/money";
import { otherFlavours } from "#/lib/products/flavour-prices";
import { salePercent } from "#/lib/products/product-list";
import type { ShopRow } from "#/lib/products/product-page";
import { shopById } from "#/lib/model/shops";

const HEAD = "h-9 px-0 type-meta font-normal text-muted-foreground";

function StruckPrice({ price }: { price: ShopPrice }): React.ReactNode {
  if (!price.inStock || price.compareAtCents === null || salePercent(price) === null) return null;
  return (
    <s className="text-muted-foreground">
      <span className="sr-only">was </span>
      {formatEuro(price.compareAtCents)}
    </s>
  );
}

function signed(cents: number): string {
  return `${cents < 0 ? "-" : "+"}${formatEuro(Math.abs(cents))}`;
}

/** "+€3.92 +11%" against the first row's cost. A dash for the first row itself. */
function against({ extraCents, costCents }: ShopRow): string {
  if (!extraCents) return "-";
  const percent = Math.round((extraCents / (costCents - extraCents)) * 100);
  return `${signed(extraCents)}\u2002${percent < 0 ? "" : "+"}${percent}%`;
}

/**
 * The flavours a shop sells at another price than the row shows, one line per
 * price, ex. "€35.50 Cherry & Apple, Icy Blue Raz". A flavour on a listing of
 * its own links to it.
 */
function OtherFlavours({ price }: { price: ShopPrice }): React.ReactNode {
  const byPrice = Map.groupBy(
    otherFlavours(price),
    ({ priceCents, inStock }) => `${priceCents} ${inStock}`,
  );
  return [...byPrice].map(([key, flavours]) => (
    <div key={key} className="type-meta text-muted-foreground touch:leading-7">
      <span className={cn(flavours[0].inStock && "text-foreground")}>
        {formatEuro(flavours[0].priceCents)}
      </span>{" "}
      {flavours.map(({ name, url }, index) => (
        <Fragment key={name}>
          <span className="inline-block">
            {url === price.url ? (
              name
            ) : (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="relative rounded-sm underline decoration-control-strong underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring touch:after:absolute touch:after:-inset-x-0.5 touch:after:-inset-y-1.5"
              >
                {name}
              </a>
            )}
            {index < flavours.length - 1 ? "," : !flavours[0].inStock && "\u00a0·"}
          </span>{" "}
        </Fragment>
      ))}
      {!flavours[0].inStock && <span className="inline-block">out of stock</span>}
    </div>
  ));
}

/** How many of the product's flavours can be bought at a shop, ex. "9 of 15 flavours". Null when it does not say. */
function flavoursInStock({ flavours }: ShopPrice, product: Product): string | null {
  if (!flavours || product.flavours.length < 2) return null;
  const buyable = flavours.filter(({ inStock }) => inStock).length;
  return `${buyable} of ${product.flavours.length} flavours`;
}

interface ShopsTableProps {
  /** As every shop sells it, also when a flavour is picked. */
  product: Product;
  /** The shops that sell the picked flavour, or every shop. */
  rows: ShopRow[];
  /** The shops that do not say whether they sell the picked flavour. */
  unstated: ShopRow[];
  /** The picked flavour. Null for any. */
  flavour: string | null;
  amount: number;
  /** The day of the latest crawl, as an ISO date. */
  checkedAt: string;
}

/** Every shop that lists the product, cheapest with stock first, each with its way out. */
export function ShopsTable({
  product,
  rows,
  unstated,
  flavour,
  amount,
  checkedAt,
}: ShopsTableProps): React.ReactNode {
  const { packSize, form } = product;
  const unit = packSize && AMOUNT_PRESETS[packSize.family].unitLabel;
  const listed = [...rows, ...unstated];
  const several = listed.length > 1;
  const total = product.shops.length;

  return (
    <section>
      <div className="flex items-baseline gap-3 pb-2">
        <h2 className="type-name font-bold">
          {flavour
            ? `${rows.length} of ${total} ${total > 1 ? "shops" : "shop"} with ${flavour}`
            : `${total} ${total > 1 ? "shops" : "shop"}`}
        </h2>
        <p className="type-meta text-muted-foreground">checked {formatDate(checkedAt)}</p>
      </div>
      <Table className="table-fixed">
        <TableHeader className="max-md:hidden">
          <TableRow className="hover:bg-transparent">
            <TableHead className={HEAD}>Shop</TableHead>
            <TableHead className={cn(HEAD, "w-31 text-right")}>Pack price</TableHead>
            {several && (
              <TableHead className={cn(HEAD, "w-31 text-right")}>Against cheapest</TableHead>
            )}
            {packSize && (
              <TableHead className={cn(HEAD, "w-32 text-right")}>
                For {formatAmount(amount, packSize.family)}
              </TableHead>
            )}
            <TableHead className={cn(HEAD, "w-12 touch:w-14")} />
          </TableRow>
        </TableHeader>
        <TableBody className="max-md:border-t">
          {listed.map((row) => {
            const { price, plan, unitCents } = row;
            const shop = shopById(price.shop).name;
            const isUnstated = unstated.includes(row);
            const flavours = !flavour && price.inStock ? flavoursInStock(price, product) : null;
            const each = unitCents === null ? null : `${formatEuro(Math.round(unitCents))}/${unit}`;
            return (
              <TableRow key={price.shop} className="hover:bg-transparent">
                <TableCell className="px-0 py-2.5 whitespace-normal">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className={cn("font-medium", !price.inStock && "text-muted-foreground")}>
                      {shop}
                    </span>
                    {several && row.isCheapest && !isUnstated && (
                      <Badge variant="good">Cheapest</Badge>
                    )}
                  </div>
                  <div className="type-meta text-muted-foreground md:hidden">
                    <StruckPrice price={price} /> {formatEuro(price.priceCents)}
                    {each && ` · ${each}`}
                  </div>
                  <div className="type-meta text-muted-foreground">
                    <span className={cn(!price.inStock && "font-semibold")}>
                      {price.inStock ? "In stock" : "Out of stock"}
                    </span>
                    {isUnstated && " · Flavour not stated"}
                    {flavours && ` · ${flavours}`}
                    {!flavours && price.offerCount > 1 && ` · ${price.offerCount} listings`}
                  </div>
                  {!flavour && <OtherFlavours price={price} />}
                </TableCell>

                <TableCell className="py-2.5 pr-0 pl-4 text-right max-md:hidden">
                  <div className="flex flex-wrap items-center justify-end gap-x-2">
                    <StruckPrice price={price} />
                    {formatEuro(price.priceCents)}
                  </div>
                  {each && <div className="type-meta text-muted-foreground">{each}</div>}
                </TableCell>

                {several && (
                  <TableCell className="py-2.5 pr-0 pl-4 text-right text-muted-foreground max-md:hidden">
                    {isUnstated ? "-" : against(row)}
                  </TableCell>
                )}

                <TableCell
                  className={cn(
                    "py-2.5 pr-0 pl-4 text-right max-md:w-32 max-md:pl-2",
                    !packSize && "md:hidden",
                  )}
                >
                  <div className={cn("type-lead", !price.inStock && "text-muted-foreground")}>
                    {formatEuro(row.costCents)}
                  </div>
                  {plan && packSize && (
                    <div className="type-meta whitespace-normal text-muted-foreground">
                      {makeUp(plan, packSize, form)}
                    </div>
                  )}
                  {!isUnstated && !!row.extraCents && (
                    <div className="type-meta text-muted-foreground md:hidden">{against(row)}</div>
                  )}
                </TableCell>

                <TableCell className="w-12 py-2.5 pr-0 pl-3 touch:w-14">
                  <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label={`View at ${shop}`}
                    className="text-muted-foreground hover:text-foreground touch:size-11"
                    nativeButton={false}
                    render={<a href={price.url} target="_blank" rel="noreferrer" />}
                  >
                    <IconExternalLink stroke={1.5} />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}
