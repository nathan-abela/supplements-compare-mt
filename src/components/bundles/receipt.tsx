import { cn } from "cn";

import { PackPicture } from "#/components/pack-picture";
import {
  hasPreview,
  PicturePreviewTrigger,
  PREVIEW_LINK,
  useCanHover,
} from "#/components/picture-preview";
import { ProductLink } from "#/components/product-link";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "#/components/ui/table";
import { makeUp } from "#/lib/products/amount";
import type { BundleLine, PricedBundle } from "#/lib/bundles/bundles";
import { formatEuro } from "#/lib/money";
import { sizeLabel } from "#/lib/products/product-list";
import { shopById } from "#/lib/model/shops";

const HEAD = "h-9 px-0 type-meta font-normal text-muted-foreground";
const FIGURE = "py-2.5 pr-0 pl-4 text-right";
const LINK =
  "rounded-sm touch:after:absolute touch:after:inset-x-0 touch:after:-inset-y-1 font-semibold underline decoration-control-strong underline-offset-4 outline-none hover:text-link hover:decoration-link focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Hides the pack size column while the receipt is under 672px wide, ex. beside
 * the saving panel at 1280px. The size then follows the brand under the name,
 * so a long name has the column's room.
 */
const WIDE_RECEIPT_ONLY = "@max-2xl:hidden";

/** The side of an item's picture, in CSS pixels. */
const ITEM_PICTURE = 56;

function euro(cents: number | null): string {
  return cents === null ? "-" : formatEuro(cents);
}

interface ItemProps {
  line: BundleLine;
  /** Writes the quantity before the name, for the phone rows, which have no quantity column. */
  counted?: boolean;
}

const SEPARATOR = " · ";

/** Another pack size that gives as much for less, or else another shop with the item in stock for less than the bundle's shop asks. */
function Cheaper({ line: { cheaper, otherSize } }: { line: BundleLine }): React.ReactNode {
  if (otherSize?.product.packSize) {
    const { product, price, plan } = otherSize;
    return (
      <div className="type-meta text-muted-foreground">
        <span className="font-semibold text-foreground">{formatEuro(plan.costCents)}</span> as{" "}
        {makeUp(plan, otherSize.product.packSize, product.form)} at {shopById(price.shop).name}
      </div>
    );
  }
  if (!cheaper) return null;
  return (
    <div className="truncate type-meta text-muted-foreground">
      <span className="font-semibold text-foreground">{formatEuro(cheaper.priceCents)}</span> at{" "}
      {shopById(cheaper.shop).name}
    </div>
  );
}

/**
 * The item's picture, name and brand, and the shop that sells it for less if
 * one does. The name links to the product's page. An item without a single
 * price gets a drawn box and no link, and one the buyer picks lists the choices.
 */
function Item({ line, counted }: ItemProps): React.ReactNode {
  const { product, label } = line;
  const count = counted && line.quantity > 1 && `${line.quantity} × `;
  const size = product && sizeLabel(product);
  const canHover = useCanHover();
  const picture = (
    <PackPicture
      product={product ?? { imageUrl: null, brand: null, name: label, form: null }}
      size={ITEM_PICTURE}
    />
  );
  return (
    <div
      className={cn(
        "relative flex gap-3",
        line.choices.length > 0 ? "items-start" : "items-center",
      )}
    >
      {product && canHover && hasPreview(product) ? (
        <PicturePreviewTrigger
          picture={product}
          shownAt={ITEM_PICTURE}
          render={
            <ProductLink product={product} amount={undefined} origin="bundle" {...PREVIEW_LINK} />
          }
        >
          {picture}
        </PicturePreviewTrigger>
      ) : (
        picture
      )}
      <div className="min-w-0">
        {product ? (
          <ProductLink product={product} amount={undefined} origin="bundle" className={LINK}>
            {count}
            {product.name}
          </ProductLink>
        ) : (
          <span className="font-semibold">
            {count}
            {label}
          </span>
        )}
        {line.choices.length > 0 ? (
          <Choices line={line} />
        ) : (
          <div className="type-meta text-muted-foreground">
            {product ? product.brand : "No single price"}
            {size && (
              <span className={cn(!counted && "@2xl:hidden")}>
                {(product?.brand ? SEPARATOR : "") + size}
              </span>
            )}
            {product && !line.isSingleInStock && `${SEPARATOR}Single out of stock`}
          </div>
        )}
        <Cheaper line={line} />
      </div>
    </div>
  );
}

/** What the buyer picks from, each with the cheapest shop that sells it on its own. */
function Choices({ line: { quantity, choices } }: { line: BundleLine }): React.ReactNode {
  return (
    <div className="type-meta text-muted-foreground">
      {choices.length > 1 && `Pick ${quantity === 1 ? "one" : quantity}`}
      <ul className="mt-1 flex flex-col gap-1 touch:gap-2">
        {choices.map(({ label, product, price }) => (
          <li key={label} className="relative flex flex-wrap gap-x-2">
            {product ? (
              <ProductLink
                product={product}
                amount={undefined}
                origin="bundle"
                className={cn(LINK, "text-foreground")}
              >
                {label}
              </ProductLink>
            ) : (
              <span className="text-foreground">{label}</span>
            )}
            {price && (
              <span>
                {formatEuro(price.priceCents)} at {shopById(price.shop).name}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface TotalsProps {
  priced: PricedBundle;
  /** How a totals row is laid out: its label, its percent if any, and its figure. */
  row: (label: string, figure: string, className?: string, percent?: string) => React.ReactNode;
}

function Totals({ priced, row }: TotalsProps): React.ReactNode {
  const { bundle, singlesCents, savingCents, savingPercent, anywhereCents } = priced;
  if (singlesCents === null || savingCents === null || savingPercent === null) return null;
  const saves = savingCents > 0;
  const isCheaperElsewhere = anywhereCents !== null && anywhereCents < singlesCents;
  return (
    <>
      {row("Singles total", formatEuro(singlesCents))}
      {row("Bundle price", formatEuro(bundle.priceCents), "text-base font-bold")}
      {row(
        saves ? "Saving" : "More than the singles",
        `${saves ? "-" : "+"}${formatEuro(Math.abs(savingCents))}`,
        saves ? "font-bold text-good" : "text-muted-foreground",
        `${saves ? "-" : "+"}${Math.abs(savingPercent)}%`,
      )}
      {isCheaperElsewhere &&
        row("Cheapest without the bundle", formatEuro(anywhereCents), "text-muted-foreground")}
    </>
  );
}

/**
 * A bundle as a receipt: each item with its single price at the same shop, the
 * price it comes to inside the bundle, and the totals. Every figure shares one
 * right edge. Under 512px of room, on a phone or beside the saving panel at
 * 1100px, the table gives way to a list.
 */
export function Receipt({ priced }: { priced: PricedBundle }): React.ReactNode {
  const { lines } = priced;
  return (
    <div className="@container">
      <Table className="table-fixed @max-lg:hidden">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={cn(HEAD, "w-12")}>Qty</TableHead>
            <TableHead className={HEAD}>Product</TableHead>
            <TableHead className={cn(HEAD, "w-24 pl-4", WIDE_RECEIPT_ONLY)}>Pack size</TableHead>
            <TableHead className={cn(HEAD, "w-24 text-right")}>Single price</TableHead>
            <TableHead className={cn(HEAD, "w-24 text-right")}>In bundle</TableHead>
            <TableHead className={cn(HEAD, "w-24 text-right")}>Line total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line, index) => (
            <TableRow
              key={index}
              className={cn("hover:bg-transparent", line.choices.length > 0 && "[&>td]:align-top")}
            >
              <TableCell className="px-0 py-2.5 font-semibold">{line.quantity} ×</TableCell>
              <TableCell className="px-0 py-2.5 whitespace-normal">
                <Item line={line} />
              </TableCell>
              <TableCell className={cn("py-2.5 pr-0 pl-4", WIDE_RECEIPT_ONLY)}>
                {(line.product && sizeLabel(line.product)) ?? "-"}
              </TableCell>
              <TableCell className={FIGURE}>{euro(line.singleCents)}</TableCell>
              <TableCell className={cn(FIGURE, "text-muted-foreground")}>
                {euro(line.impliedCents)}
              </TableCell>
              <TableCell className={cn(FIGURE, "font-semibold")}>{euro(line.lineCents)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className="bg-transparent font-normal [&>tr:first-child>td]:pt-3">
          <Totals
            priced={priced}
            row={(label, figure, className, percent) => (
              <TableRow key={label} className={cn("border-0 hover:bg-transparent", className)}>
                <TableCell className="p-0" />
                <TableCell className="px-0 py-1.5">{label}</TableCell>
                <TableCell className={cn("p-0", WIDE_RECEIPT_ONLY)} />
                <TableCell className="p-0" />
                <TableCell className="py-1.5 pr-0 pl-4 text-right">{percent}</TableCell>
                <TableCell className="py-1.5 pr-0 pl-4 text-right">{figure}</TableCell>
              </TableRow>
            )}
          />
        </TableFooter>
      </Table>

      <ul className="border-t @lg:hidden">
        {lines.map((line, index) => (
          <li key={index} className="flex items-start gap-3 border-b py-3">
            <div className="min-w-0 flex-1">
              <Item line={line} counted />
              {line.singleCents !== null && (
                <div className="mt-1 type-meta text-muted-foreground">
                  {formatEuro(line.singleCents)} single
                  {line.impliedCents !== null && ` · ${formatEuro(line.impliedCents)} in bundle`}
                </div>
              )}
            </div>
            <div className="shrink-0 text-right font-semibold">{euro(line.lineCents)}</div>
          </li>
        ))}
      </ul>
      <dl className="pt-2 @lg:hidden">
        <Totals
          priced={priced}
          row={(label, figure, className, percent) => (
            <div key={label} className={cn("flex justify-between gap-4 py-1", className)}>
              <dt>{label}</dt>
              <dd className="flex gap-3">
                {percent && <span>{percent}</span>}
                {figure}
              </dd>
            </div>
          )}
        />
      </dl>
    </div>
  );
}
