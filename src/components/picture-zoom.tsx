import { cn } from "cn";

import { PackPicture } from "#/components/pack-picture";
import type { Pictured } from "#/components/pack-picture";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "#/components/ui/dialog";
import { isOnImageNetwork, thumbnailUrl } from "#/lib/images";

/** The side of the enlarged picture on a screen with room for it, in CSS pixels. */
const ZOOM_SIZE = 560;

/**
 * Whether a larger copy of the picture exists. Only a platform's image network
 * resizes on request. A shop's own server is never asked for more than its
 * thumbnail, which the page shows already.
 */
function canEnlarge({ imageUrl }: Pictured): boolean {
  return isOnImageNetwork(imageUrl) && thumbnailUrl(imageUrl, ZOOM_SIZE) !== null;
}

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
 * Opens a picture enlarged on a click or a tap. A picture with no larger copy
 * is shown as it is, with nothing to open.
 */
export function PictureZoom({
  picture,
  shownAt,
  className,
  children,
}: PictureZoomProps): React.ReactNode {
  if (!canEnlarge(picture)) return <div className={cn("shrink-0", className)}>{children}</div>;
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
      <DialogContent className="w-auto max-w-none overflow-hidden p-0 sm:max-w-none">
        <DialogTitle className="sr-only">{picture.name}</DialogTitle>
        <PackPicture
          key={picture.imageUrl}
          product={picture}
          size={ZOOM_SIZE}
          placeholderSize={shownAt}
          className="h-auto! w-[min(calc(100vw-2rem),calc(100svh-2rem),35rem)]! rounded-none ring-0 aspect-square"
        />
      </DialogContent>
    </Dialog>
  );
}
