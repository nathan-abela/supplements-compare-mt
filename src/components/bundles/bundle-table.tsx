import { IconExternalLink } from "@tabler/icons-react";
import { cn } from "cn";

import { BundleLink, BundleThumb, posterOf, Saving } from "#/components/bundles/bundle-parts";
import {
  hasPreview,
  PicturePreviewTrigger,
  PREVIEW_LINK,
  useCanHover,
} from "#/components/picture-preview";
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
import { contentsNote } from "#/lib/bundles";
import type { BundleSort, PricedBundle } from "#/lib/bundles";
import { formatEuro } from "#/lib/money";
import { shopById } from "#/lib/shops";

const HEAD = "h-9 px-0 type-meta font-normal text-muted-foreground";
/** How many items the contents column lists before it counts the rest. */
const LISTED_ITEMS = 4;
/** An item, its single price and the shop that asks less. */
const CONTENTS_LINE = "grid grid-cols-[minmax(0,1fr)_4.5rem_13rem] gap-x-3";

interface BundleTableProps {
  /** In the order to show them. */
  bundles: PricedBundle[];
  /** The order the bundles are in. With it the headers sort, without it they are plain. */
  sorting?: { sort: BundleSort; onSort: (sort: BundleSort) => void };
  /** For a narrow column: the singles total moves under the bundle price. */
  compact?: boolean;
}

/**
 * Bundles as rows: what each holds, what the singles cost, the saving and the
 * bundle's price. Short of room, on a phone or beside a pinned panel, a row is
 * the bundle and its price only.
 */
export function BundleTable({ bundles, sorting, compact }: BundleTableProps): React.ReactNode {
  const savingKey = sorting?.sort.key === "percent" ? "percent" : "saving";
  const canHover = useCanHover();
  return (
    <div className="@container">
      <Table className="table-fixed">
        <TableHeader className="tight:hidden">
          <TableRow className="hover:bg-transparent">
            {sorting ? (
              <SortHead label="Bundle" sortKey="name" {...sorting} className={HEAD} />
            ) : (
              <TableHead className={HEAD}>Bundle</TableHead>
            )}
            {!compact && (
              <TableHead className={cn(HEAD, "hidden w-176 pl-8 ultra:table-cell")}>
                Contents
              </TableHead>
            )}
            {!compact &&
              (sorting ? (
                <SortHead
                  label="Bought separately"
                  sortKey="singles"
                  {...sorting}
                  align="end"
                  className={cn(HEAD, "w-36")}
                />
              ) : (
                <TableHead className={cn(HEAD, "w-36 text-right")}>Bought separately</TableHead>
              ))}
            {sorting ? (
              <>
                <SortHead
                  label={savingKey === "percent" ? "Saving %" : "Saving"}
                  sortKey={savingKey}
                  {...sorting}
                  descendingFirst
                  align="end"
                  className={cn(HEAD, "w-24")}
                />
                <SortHead
                  label="Bundle price"
                  sortKey="price"
                  {...sorting}
                  align="end"
                  className={cn(HEAD, "w-32")}
                />
              </>
            ) : (
              <>
                <TableHead className={cn(HEAD, "w-24 text-right")}>Saving</TableHead>
                <TableHead className={cn(HEAD, "w-28 text-right")}>Bundle price</TableHead>
              </>
            )}
            <TableHead className={cn(HEAD, "w-12")} />
          </TableRow>
        </TableHeader>
        <TableBody className="tight:border-t">
          {bundles.map((priced) => {
            const { bundle, lines, singlesCents } = priced;
            const shop = shopById(bundle.shop).name;
            const note = contentsNote(lines);
            const thumb = <BundleThumb priced={priced} size={48} />;
            const poster = posterOf(bundle);
            return (
              <TableRow key={bundle.id} className="relative hover:bg-accent active:bg-accent">
                <TableCell className="py-2 pr-0 pl-0 whitespace-normal">
                  <div className="flex items-center gap-3">
                    {canHover && hasPreview(poster) ? (
                      <PicturePreviewTrigger
                        picture={poster}
                        render={<BundleLink bundle={bundle} {...PREVIEW_LINK} />}
                      >
                        {thumb}
                      </PicturePreviewTrigger>
                    ) : (
                      thumb
                    )}
                    <div className="min-w-0">
                      <BundleLink
                        bundle={bundle}
                        title={bundle.title}
                        className={cn(
                          "line-clamp-2 type-name outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
                          !bundle.inStock && "text-muted-foreground",
                        )}
                      >
                        {bundle.title}
                      </BundleLink>
                      <div className="type-meta text-muted-foreground roomy:truncate">
                        <span className="tight:block tight:truncate">
                          {shop}
                          {!bundle.inStock && (
                            <span className="font-semibold"> · Out of stock</span>
                          )}
                        </span>
                        {note && (
                          <span className={cn("tight:line-clamp-2", !compact && "ultra:hidden")}>
                            <span className="tight:hidden"> · </span>
                            {note}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </TableCell>
                {!compact && (
                  <TableCell className="hidden py-2 pr-0 pl-8 type-meta text-muted-foreground ultra:table-cell">
                    {lines.length === 0 && "-"}
                    {lines.slice(0, LISTED_ITEMS).map((line) => (
                      <div key={line.label} className={CONTENTS_LINE}>
                        <span className="truncate">
                          {line.quantity} × {line.label}
                        </span>
                        <span className="text-right">
                          {line.singleCents === null ? "-" : formatEuro(line.singleCents)}
                        </span>
                        <span className="truncate">
                          {line.cheaper &&
                            `${formatEuro(line.cheaper.priceCents)} at ${shopById(line.cheaper.shop).name}`}
                        </span>
                      </div>
                    ))}
                    {lines.length > LISTED_ITEMS && <div>+{lines.length - LISTED_ITEMS} more</div>}
                  </TableCell>
                )}
                {!compact && (
                  <TableCell className="py-2 pr-0 pl-4 text-right text-muted-foreground tight:hidden">
                    {singlesCents === null ? "-" : <s>{formatEuro(singlesCents)}</s>}
                  </TableCell>
                )}
                <TableCell className="py-2 pr-0 pl-4 text-right tight:hidden">
                  <Saving priced={priced} />
                </TableCell>
                <TableCell className="py-2 pr-0 pl-4 text-right tight:w-23 tight:pl-3">
                  <div className={cn("type-lead", !bundle.inStock && "text-muted-foreground")}>
                    {formatEuro(bundle.priceCents)}
                  </div>
                  {compact && singlesCents !== null && (
                    <s className="type-meta text-muted-foreground tight:hidden">
                      {formatEuro(singlesCents)}
                    </s>
                  )}
                  {priced.savingCents !== null && priced.savingPercent !== null && (
                    <div
                      className={cn(
                        "type-meta roomy:hidden",
                        priced.savingCents > 0 && bundle.inStock
                          ? "font-semibold text-good"
                          : "text-muted-foreground",
                      )}
                    >
                      {priced.savingPercent > 0 ? "-" : "+"}
                      {Math.abs(priced.savingPercent)}%
                    </div>
                  )}
                </TableCell>
                <TableCell className="py-2 pr-0 pl-3 text-right tight:hidden">
                  <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label={`View at ${shop}`}
                    className="relative text-muted-foreground hover:bg-border touch:after:absolute touch:after:-inset-y-1 touch:after:right-0 touch:after:-left-2 hover:text-foreground"
                    nativeButton={false}
                    render={<a href={bundle.url} target="_blank" rel="noreferrer" />}
                  >
                    <IconExternalLink stroke={1.5} />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
