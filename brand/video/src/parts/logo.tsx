import { across, clamp, mix, move } from "../ease.ts";
import { BLUE } from "../video.ts";

const TILE = "M16 2h16c10 0 14 4 14 14v16c0 10-4 14-14 14H16C6 46 2 42 2 32V16C2 6 6 2 16 2Z";
const TUB = "M18 14h12a8 8 0 0 1 8 8v16a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V22a8 8 0 0 1 8-8Z";
const DARK = `color-mix(in oklab, ${BLUE}, black 58%)`;
const SHADES: [string, [number, string, number][]][] = [
  [
    "depth",
    [
      [0, "white", 0.32],
      [0.5, "white", 0.04],
      [0.5, "black", 0],
      [1, "black", 0.26],
    ],
  ],
  [
    "gloss",
    [
      [0, "white", 0.42],
      [1, "white", 0],
    ],
  ],
  [
    "rim",
    [
      [0, "white", 0.7],
      [0.45, "white", 0],
      [1, "black", 0.3],
    ],
  ],
  [
    "tint",
    [
      [0, BLUE, 0],
      [1, BLUE, 0.22],
    ],
  ],
];

/** How far apart the eyes on a reel are, so that one leaves the tub just as the next comes in. */
const REEL = 36;

/** From a frame on, how far the eyes look right and down. */
export type Glance = [frame: number, right: number, down: number];

interface LogoProps {
  frame: number;
  blinks: number[];
  glances: Glance[];
  /** The frame the lid jumps on. */
  jump: number;
  /** How many times each eye has gone round, like the reels of a slot machine. */
  turns: [left: number, right: number];
}

/** The site's logo in the corner, drawn as in `src/components/logo.tsx`. Its eyes follow what happens in the video. */
export function Logo({ frame, blinks, glances, jump, turns }: LogoProps): React.ReactNode {
  const look = glances.reduce(
    ([x, y], [at, right, down]) => {
      const way = move(frame, at, 8, across);
      return [mix(x, right, way), mix(y, down, way)];
    },
    [0, 0],
  );
  const lid = -3 * Math.sin(Math.PI * clamp((frame - jump) / 12));
  const shut = Math.max(...blinks.map((at) => Math.sin(Math.PI * clamp((frame - at) / 7))));
  return (
    <svg
      viewBox="0 0 48 48"
      style={{
        position: "absolute",
        right: 60,
        top: 56,
        width: 100,
        height: 100,
        overflow: "visible",
      }}
    >
      <defs>
        {SHADES.map(([id, stops]) => (
          <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
            {stops.map(([offset, color, opacity], i) => (
              <stop key={i} offset={offset} stopColor={color} stopOpacity={opacity} />
            ))}
          </linearGradient>
        ))}
        <clipPath id="tile">
          <path d={TILE} />
        </clipPath>
        <clipPath id="tub">
          <path d={TUB} />
        </clipPath>
      </defs>
      <path
        d={TILE}
        fill={BLUE}
        style={{ filter: "drop-shadow(0 1.2px 2px rgb(0 15 80 / 0.4))" }}
      />
      <path d={TILE} fill="url(#depth)" />
      <g clipPath="url(#tile)">
        <ellipse cx="24" cy="3" rx="31" ry="19" fill="url(#gloss)" />
        <path d={TILE} fill="none" stroke="url(#rim)" strokeWidth="1.6" />
      </g>
      <path d={TUB} fill="black" opacity={0.3} transform="translate(0 2)" />
      <path d={TUB} fill="white" />
      <path d={TUB} fill="url(#tint)" />
      <g transform={`translate(0 ${lid})`}>
        <rect x="14" y="6" width="20" height="6" rx="2" fill="white" />
        <rect x="14" y="6" width="20" height="6" rx="2" fill="url(#tint)" />
        <g fill={BLUE} opacity={0.16}>
          {[15, 19, 23, 27, 31].map((x) => (
            <rect key={x} x={x} y="6" width="2" height="6" />
          ))}
        </g>
      </g>
      <g clipPath="url(#tub)">
        <g
          transform={`translate(${24 + look[0]} ${26 + look[1]}) scale(1 ${1 - shut * 0.92}) translate(-24 -26)`}
        >
          {turns.map((turn, eye) =>
            (turn % 1 ? [0, 1] : [0]).map((next) => (
              <g
                key={`${eye}-${next}`}
                transform={`translate(${eye * 8} ${(next - (turn % 1)) * REEL})`}
              >
                <rect x="18" y="22" width="4" height="8" rx="2" fill={DARK} />
                <circle cx="21" cy="24" r=".75" fill="white" opacity={0.9} />
              </g>
            )),
          )}
        </g>
      </g>
    </svg>
  );
}
