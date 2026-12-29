import { cn } from "cn";
import { useState } from "react";

import { Skeleton } from "#/components/ui/skeleton";
import { useIsClient } from "#/hooks/use-is-client";
import type { Product } from "#/lib/catalogue/catalogue";
import { thumbnailUrl } from "#/lib/catalogue/images";
import type { Form } from "#/lib/model/units";

/** What a picture is drawn from. A bundle passes its own picture and title. */
export type Pictured = Pick<Product, "imageUrl" | "brand" | "name" | "form">;

type Shape = "tub" | "bottle" | "bar" | "can" | "shaker" | "box";

const SHAPE_OF_FORM: Partial<Record<Form, Shape>> = {
  powder: "tub",
  capsules: "bottle",
  tablets: "bottle",
  softgels: "bottle",
  gummies: "bottle",
  bar: "bar",
  drink: "can",
  liquid: "can",
};

/** What a shaker or a drinking bottle is called. Shops give it no form of its own. */
const SHAKER_WORDS = /\b(?:shaker|bottle|flask|jug|tumbler)\b/i;

function shapeOf({ name, form }: Pictured): Shape {
  const shape = form && SHAPE_OF_FORM[form];
  return shape ?? (SHAKER_WORDS.test(name) ? "shaker" : "box");
}

interface ShapeArt {
  body: React.ReactNode;
  lid: React.ReactNode;
  /** The band the brand's initials are written on. */
  label: { x: number; y: number; width: number };
}

const SHAPES: Record<Shape, ShapeArt> = {
  tub: {
    lid: <rect x="11" y="8" width="26" height="6" rx="1.5" />,
    body: <rect x="13" y="14" width="22" height="26" rx="3" />,
    label: { x: 13, y: 21, width: 22 },
  },
  bottle: {
    lid: <rect x="18" y="6" width="12" height="6" rx="1.5" />,
    body: <path d="M20 12h8v2q6 2 6 7v17q0 3-3 3H17q-3 0-3-3V21q0-5 6-7z" />,
    label: { x: 14, y: 23, width: 20 },
  },
  bar: {
    lid: <path d="M5 18h4v12H5l2-3-2-3 2-3zM43 18h-4v12h4l-2-3 2-3-2-3z" />,
    body: <rect x="9" y="17" width="30" height="14" rx="1.5" />,
    label: { x: 9, y: 19, width: 30 },
  },
  can: {
    lid: <rect x="17" y="6" width="14" height="3" rx="1.5" />,
    body: <rect x="16" y="9" width="16" height="32" rx="3" />,
    label: { x: 16, y: 20, width: 16 },
  },
  shaker: {
    lid: <path d="M17 5h8v5h8q1 0 1 1v5H14v-5q0-1 1-1h2z" />,
    body: <path d="M14.5 16h19l-2.4 23q-.3 2-2.3 2h-9.6q-2 0-2.3-2z" />,
    label: { x: 16, y: 21, width: 16 },
  },
  box: {
    lid: <rect x="10" y="11" width="28" height="5" rx="1" />,
    body: <rect x="11" y="16" width="26" height="24" rx="1.5" />,
    label: { x: 11, y: 22, width: 26 },
  },
};

function hueOf(text: string): number {
  let hash = 0;
  for (const letter of text) hash = (hash * 31 + letter.charCodeAt(0)) % 360;
  return hash;
}

function initialsOf(text: string): string {
  const words = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  const letters = words.length > 1 ? words.map((word) => word[0]).join("") : (words[0] ?? "");
  return letters.slice(0, 3).toUpperCase();
}

/** A pack drawn from the product's brand, name and form, for when no picture can be shown. */
function PackArt({ product }: { product: Pictured }): React.ReactNode {
  const label = product.brand ?? product.name;
  const hue = hueOf(label);
  const { body, lid, label: band } = SHAPES[shapeOf(product)];
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-full">
      <g fill={`hsl(${hue} 50% 38%)`}>{body}</g>
      <g fill={`hsl(${hue} 55% 24%)`}>{lid}</g>
      <rect x={band.x} y={band.y} width={band.width} height="10" fill={`hsl(${hue} 60% 94%)`} />
      <text
        x="24"
        y={band.y + 7.4}
        textAnchor="middle"
        fontSize="7"
        fontWeight="800"
        fill={`hsl(${hue} 60% 20%)`}
        style={{ fontStretch: "75%" }}
      >
        {initialsOf(label)}
      </text>
    </svg>
  );
}

interface PackPictureProps {
  product: Pictured;
  /** The side of the square tile, in CSS pixels. */
  size: number;
  /** Greys the picture out, for a product no shop has in stock. */
  dimmed?: boolean;
  /**
   * The side of a smaller copy the page already shows, in CSS pixels. That
   * copy stands in while this one loads, so an enlarged picture opens without
   * an empty tile.
   */
  placeholderSize?: number;
  className?: string;
}

const IMAGE = "absolute inset-0 size-full object-contain p-0.5 dark:mix-blend-multiply";

/**
 * A product's picture on a white tile. A skeleton holds the tile while the
 * shop's picture loads. The prerendered page has none, since nothing could take
 * it off before React runs, so a picture there shows as soon as it arrives. The
 * drawn pack is for a product with no picture, or one whose picture fails.
 */
export function PackPicture({
  product,
  size,
  dimmed,
  placeholderSize,
  className,
}: PackPictureProps): React.ReactNode {
  const src = thumbnailUrl(product.imageUrl, size);
  const placeholder = placeholderSize ? thumbnailUrl(product.imageUrl, placeholderSize) : null;
  const isClient = useIsClient();
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");
  return (
    <span
      className={cn(
        "relative block shrink-0 overflow-hidden rounded-lg bg-tile ring-1 ring-border ring-inset dark:ring-0",
        dimmed && "[&>:is(img,svg)]:opacity-55 [&>:is(img,svg)]:grayscale",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {src &&
        isClient &&
        status === "loading" &&
        (placeholder ? (
          <img src={placeholder} alt="" referrerPolicy="no-referrer" className={IMAGE} />
        ) : (
          <Skeleton className="absolute inset-0 rounded-none" />
        ))}
      {(!src || status === "failed") && <PackArt product={product} />}
      {src && status !== "failed" && (
        <img
          ref={(image) => {
            if (image?.complete && image.naturalWidth > 0) setStatus("loaded");
          }}
          src={src}
          alt=""
          width={size}
          height={size}
          loading={placeholder ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("failed")}
          className={cn(IMAGE, isClient && status !== "loaded" && "invisible")}
        />
      )}
    </span>
  );
}
