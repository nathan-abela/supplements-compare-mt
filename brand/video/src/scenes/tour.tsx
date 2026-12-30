import { Img, staticFile } from "remotion";

import { across, clamp, mix, move } from "../ease.ts";
import type { Ease } from "../ease.ts";
import { START } from "../video.ts";
import screens from "../data/screens.json";
import { TABLE_GAP } from "./shops.tsx";

/** The categories the tour stops at, in the order the site has them, then back to the start. */
const STOPS = ["pre-workout", "vitamins", "snacks", "drinks", "all"] as const;
type Stop = (typeof STOPS)[number];

const SCALE = 2.3;
const TOP = 330;
const WIDTH = 417;
/** The frame each stop after the first is reached on. */
export const SWAPS = [52, 87, 122, 157];
const SWAP = 17;
/** How far the full list races down at the end, past everything the site has up to there. */
const SCROLL = screens.all.rows[screens.all.landing].y - screens.all.rows[0].y;
export const RACE = SWAPS[3] + 26;
export const RACE_LENGTH = 84;
/** Up to speed, past the rows at an even pace, then a longer landing. */
export const race: Ease = (t) => {
  const s = t ** 0.85;
  return s ** 3 * (s * (s * 6 - 15) + 10);
};
/** When the list has come to rest. */
export const RESTED = START.tour + RACE + RACE_LENGTH;
/** When the site's name comes up, with the full list. */
export const NAME = START.tour + SWAPS[3] + 4;

/** Where the row of categories is scrolled to, with the active one in the middle where there is room. */
const scrolledTo = (stop: Stop): number => {
  const { full, active } = screens[stop].chips;
  return Math.min(Math.max(active - WIDTH / 2, 0), full - WIDTH);
};

/** The whole row of categories as one stop shows it, from captures side by side. */
function Chips({
  stop,
  left,
  opacity,
}: {
  stop: Stop;
  left: number;
  opacity: number;
}): React.ReactNode {
  const { chips, tiles } = screens[stop];
  return (
    <div style={{ position: "absolute", left: -left * SCALE, top: 5 * SCALE, opacity }}>
      {tiles.map((x, i) => (
        <Img
          key={x}
          src={staticFile(`screens/${stop}-chips${i}.png`)}
          style={{
            position: "absolute",
            left: x * SCALE,
            top: 0,
            width: chips.width * SCALE,
            height: chips.height * SCALE,
            maxWidth: "none",
          }}
        />
      ))}
    </div>
  );
}

interface RowsProps {
  stop: Stop;
  /** Sideways place of each row, in the site's own pixels. */
  shift: (row: number) => number;
  /** How far down the list is, in the same pixels. */
  scroll?: number;
}

function Rows({ stop, shift, scroll = 0 }: RowsProps): React.ReactNode {
  const { rows, sheets } = screens[stop];
  return rows.map(({ y, height: tall, sheet }, i) => {
    const x = shift(i);
    const top = 68 + y - rows[0].y - scroll;
    if (Math.abs(x) >= WIDTH || top > 460 || top + tall < 0) return null;
    return (
      <div
        key={y}
        style={{
          position: "absolute",
          left: x * SCALE,
          top: top * SCALE,
          width: WIDTH * SCALE,
          height: tall * SCALE,
          overflow: "hidden",
          background: "#fff",
        }}
      >
        <Img
          src={staticFile(`screens/${stop}-rows${sheet}.png`)}
          style={{
            position: "absolute",
            left: 0,
            top: (sheets[sheet].y - y) * SCALE,
            width: WIDTH * SCALE,
            height: sheets[sheet].height * SCALE,
            maxWidth: "none",
          }}
        />
      </div>
    );
  });
}

/** The site's real lists go by, category after category. */
export function Tour({ frame: at }: { frame: number }): React.ReactNode {
  const frame = at - START.tour;
  /** The shop table makes way for the first list on the same sheet. */
  const enter = move(frame, 0, SWAP + 2, across);
  const stop = SWAPS.filter((swap) => frame >= swap).length;
  const swap = stop ? SWAPS[stop - 1] : 0;
  const [now, before] = [STOPS[stop], stop ? STOPS[stop - 1] : null];
  /** The last move goes back to the first category, so everything runs the other way. */
  const way = now === "all" ? -1 : 1;
  const slide = before ? move(frame, swap, now === "all" ? SWAP + 6 : SWAP, across) : 1;
  const left = before ? mix(scrolledTo(before), scrolledTo(now), slide) : scrolledTo(now);
  const turn = (row: number): number =>
    move(frame, swap + (before ? 0 : 3) + Math.min(row, 8) * 1.5, SWAP, across);
  return (
    <div
      style={{
        position: "absolute",
        left: (1080 - WIDTH * SCALE) / 2,
        top: TOP,
        width: WIDTH * SCALE,
        height: 1080,
        overflow: "hidden",
        borderRadius: "28px 28px 0 0",
        background: "#fff",
        boxShadow: "0 24px 60px rgb(0 15 80 / 0.45)",
      }}
    >
      {before && slide < 1 && <Rows stop={before} shift={(row) => -way * WIDTH * turn(row)} />}
      {!before && enter < 1 && (
        <Img
          src={staticFile("screens/shops.png")}
          style={{
            position: "absolute",
            left: -enter * WIDTH * SCALE,
            top: (TABLE_GAP - screens.shops.table) * SCALE,
            width: WIDTH * SCALE,
            height: screens.shops.height * SCALE,
            maxWidth: "none",
          }}
        />
      )}
      <Rows
        stop={now}
        shift={(row) => way * WIDTH * (1 - turn(row))}
        scroll={now === "all" ? move(frame, RACE, RACE_LENGTH, race) * SCROLL : 0}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "100%",
          height: 67 * SCALE,
          background: "#fff",
          borderBottom: "2px solid #dfe3e8",
          transform: `translateX(${before ? 0 : (1 - enter) * 100}%)`,
        }}
      >
        {before && frame < swap + 2 && <Chips stop={before} left={left} opacity={1} />}
        <Chips stop={now} left={left} opacity={before ? clamp((frame - swap) / 2) : 1} />
      </div>
    </div>
  );
}
