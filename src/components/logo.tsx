import { cn } from "cn";
import { useId } from "react";

const TILE = "M16 2h16c10 0 14 4 14 14v16c0 10-4 14-14 14H16C6 46 2 42 2 32V16C2 6 6 2 16 2Z";

const LID_RIBS = [15, 19, 23, 27, 31];

function Tub(props: React.SVGProps<SVGGElement>): React.ReactNode {
  return (
    <g {...props}>
      <rect x="14" y="6" width="20" height="6" rx="2" />
      <path d="M18 14h12a8 8 0 0 1 8 8v16a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V22a8 8 0 0 1 8-8Z" />
    </g>
  );
}

/**
 * The site's mark: a supplement tub on an app-icon tile. The tile is `primary` with light and shade laid over it,
 * so it follows the theme. It is drawn on a 48 unit grid with every edge on an even number, so at 24px each edge
 * lands on a whole pixel. Sized by `className`, 24px unless told otherwise. `brand/generate.py` writes
 * `public/favicon.svg`, the same drawing with fixed colours.
 */
export function Logo({ className }: { className?: string }): React.ReactNode {
  const id = useId();
  const url = (name: string): string => `url(#${id}-${name})`;

  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn("size-6 shrink-0", className)}>
      <defs>
        <linearGradient id={`${id}-depth`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity=".32" />
          <stop offset=".5" stopColor="white" stopOpacity=".04" />
          <stop offset=".5" stopColor="black" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity=".26" />
        </linearGradient>
        <linearGradient id={`${id}-gloss`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity=".42" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity=".7" />
          <stop offset=".45" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity=".3" />
        </linearGradient>
        <linearGradient id={`${id}-tint`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="[stop-color:var(--primary)]" stopOpacity="0" />
          <stop offset="1" className="[stop-color:var(--primary)]" stopOpacity=".22" />
        </linearGradient>
        <clipPath id={`${id}-tile`}>
          <path d={TILE} />
        </clipPath>
      </defs>

      <path d={TILE} className="fill-primary" />
      <path d={TILE} fill={url("depth")} />
      <g clipPath={url("tile")}>
        <ellipse cx="24" cy="3" rx="31" ry="19" fill={url("gloss")} />
        <path d={TILE} fill="none" stroke={url("rim")} strokeWidth="1.6" />
      </g>

      <Tub fill="black" opacity=".3" transform="translate(0 2)" />
      <Tub className="fill-primary-foreground" />
      <Tub fill={url("tint")} />
      <g className="fill-primary" opacity=".16">
        {LID_RIBS.map((x) => (
          <rect key={x} x={x} y="6" width="2" height="6" />
        ))}
      </g>

      <g className="fill-[color-mix(in_oklab,var(--primary),black_58%)]">
        <rect x="18" y="22" width="4" height="8" rx="2" />
        <rect x="26" y="22" width="4" height="8" rx="2" />
      </g>
      <g className="fill-primary-foreground" opacity=".9">
        <circle cx="21" cy="24" r=".75" />
        <circle cx="29" cy="24" r=".75" />
      </g>
    </svg>
  );
}
