import { cn } from "cn";

import { PackPicture } from "#/components/pack-picture";
import type { Pictured } from "#/components/pack-picture";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "#/components/ui/dialog";
import { largestSide } from "#/lib/catalogue/images";

/** The side of the enlarged picture on a screen with room for it, in CSS pixels. */
const ZOOM_SIZE = 560;

interface PictureZoomProps {
  /** What to enlarge. */
  picture: Pictured;
  /** The side of the picture inside, in CSS pixels. It stands in while the large one loads. */
  shownAt: number;
  className?: string;
  /** The picture as the page shows it. */
  children: React.ReactNode;
}

/**
 * Opens a picture enlarged on a click or a tap, as large as its copy allows,
 * see `largestSide`. A picture that cannot be shown larger than the page
 * shows it has nothing to open.
 */
export function PictureZoom({
  picture,
  shownAt,
  className,
  children,
}: PictureZoomProps): React.ReactNode {
  const side = largestSide(picture.imageUrl, ZOOM_SIZE);
  if (side === null || side <= shownAt) {
    return <div className={cn("shrink-0", className)}>{children}</div>;
  }
  return (
    <Dialog>
      <DialogTrigger
        aria-label={`Enlarge the picture of ${picture.name}`}
        className={cn(
          "shrink-0 cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        {children}
      </DialogTrigger>
      <DialogContent
        className="w-auto max-w-none overflow-hidden p-0 sm:max-w-none"
        style={{ "--zoom-side": `${side}px` } as React.CSSProperties}
      >
        <DialogTitle className="sr-only">{picture.name}</DialogTitle>
        <PackPicture
          key={picture.imageUrl}
          product={picture}
          size={side}
          placeholderSize={shownAt}
          className="h-auto! w-[min(calc(100vw-2rem),calc(100svh-2rem),var(--zoom-side))]! rounded-none ring-0 aspect-square"
        />
      </DialogContent>
    </Dialog>
  );
}
