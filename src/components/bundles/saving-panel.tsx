import { IconExternalLink } from "@tabler/icons-react";
import { cn } from "cn";

import { BundlePicture, posterOf } from "#/components/bundles/bundle-parts";
import { PictureZoom } from "#/components/picture-zoom";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { useMediaQuery } from "#/hooks/use-media-query";
import { contentsNote } from "#/lib/bundles/bundles";
import type { PricedBundle } from "#/lib/bundles/bundles";
import { formatDate } from "#/lib/dates";
import { formatEuro } from "#/lib/money";
import { shopById } from "#/lib/model/shops";

/** The side of the picture, in CSS pixels: the panel's whole width where it stands beside the receipt. */
const POSTER_SIZE = { pinned: 312, stacked: 144 };

interface SavingPanelProps {
  priced: PricedBundle;
  /** The day of the latest crawl, as an ISO date. */
  checkedAt: string;
}

/** The bundle's verdict: its picture, what it saves, its price, the way out and what the saving is measured against. */
export function SavingPanel({ priced, checkedAt }: SavingPanelProps): React.ReactNode {
  const { bundle, lines, singlesCents, savingCents, savingPercent } = priced;
  const shop = shopById(bundle.shop).name;
  const isCompared = singlesCents !== null && savingCents !== null && savingPercent !== null;
  const saves = isCompared && savingCents > 0;
  const unpriced = lines.filter((line) => line.singleCents === null);
  const { anywhereCents } = priced;
  const isPinned = useMediaQuery("(min-width: 68.75rem)");
  const side = POSTER_SIZE[isPinned ? "pinned" : "stacked"];
  const gapCents = anywhereCents === null ? 0 : anywhereCents - bundle.priceCents;

  return (
    <aside aria-label="Saving" className="flex flex-col gap-4 rounded-xl bg-muted p-6 max-md:p-4">
      <div className="flex flex-wrap items-center gap-4">
        <PictureZoom picture={posterOf(bundle)} shownAt={side} className="rounded-lg">
          <BundlePicture bundle={bundle} size={side} />
        </PictureZoom>
        <div className="min-w-0">
          <p className="type-meta text-muted-foreground">
            {saves ? "Saving" : isCompared ? "More than the singles" : "Bundle price"}
          </p>
          <p
            className={cn(
              "type-verdict",
              saves && bundle.inStock && "text-good",
              !bundle.inStock && "text-muted-foreground",
            )}
          >
            {formatEuro(isCompared ? Math.abs(savingCents) : bundle.priceCents)}
          </p>
          {saves && bundle.inStock && <Badge variant="good">-{savingPercent}%</Badge>}
          {!bundle.inStock && <p className="font-semibold text-muted-foreground">Out of stock</p>}
        </div>
      </div>

      {isCompared && (
        <p className="flex items-baseline gap-2">
          <span className="type-lead">{formatEuro(bundle.priceCents)}</span>
          <s className="text-muted-foreground">{formatEuro(singlesCents)}</s>
        </p>
      )}

      <Button
        className="h-11 w-full gap-2 px-5 type-name font-semibold max-md:h-12"
        nativeButton={false}
        render={<a href={bundle.url} target="_blank" rel="noreferrer" />}
      >
        View at {shop}
        <IconExternalLink aria-hidden="true" />
      </Button>

      {isCompared && (
        <p className="type-meta text-pretty text-muted-foreground">
          Against buying the singles at {shop} on {formatDate(checkedAt)}.
          {unpriced.length > 0 && ` Not counted: ${contentsNote(unpriced)}.`}
          {anywhereCents !== null &&
            anywhereCents < singlesCents &&
            ` In their cheapest shops and sizes the same items come to ${formatEuro(anywhereCents)}, ${
              gapCents === 0
                ? "the same as the bundle"
                : `${formatEuro(Math.abs(gapCents))} ${gapCents > 0 ? "more" : "less"} than the bundle`
            }.`}
        </p>
      )}
      {!isCompared && unpriced.length > 0 && (
        <p className="type-meta text-pretty text-muted-foreground">
          Not compared. No single price at {shop} for: {contentsNote(unpriced)}.
        </p>
      )}
    </aside>
  );
}
