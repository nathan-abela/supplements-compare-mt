import { AbsoluteFill, Composition, Freeze, Still, useCurrentFrame } from "remotion";

import { move } from "./ease.ts";
import { Amount } from "./scenes/amount.tsx";
import { archivo, BLUE, LENGTH, SIZE, START } from "./video.ts";
import { Logo } from "./parts/logo.tsx";
import type { Glance } from "./parts/logo.tsx";
import { Opening, STRUCK } from "./scenes/opening.tsx";
import pile from "./data/pile.json";
import { Shops } from "./scenes/shops.tsx";
import { NAME, RACE, race, RACE_LENGTH, RESTED, SWAPS, Tour } from "./scenes/tour.tsx";
import { Words } from "./parts/words.tsx";
import type { Line } from "./parts/words.tsx";

/** Pictures taken while the shutter is open for one frame. `render.sh` averages them into motion blur. */
const SAMPLES = 10;
const SHUTTER = 0.45;
/** Shorter while the full list races by, so its products can still be made out. */
const RACE_SHUTTER = 0.1;
/** How long a page takes to fall out of the picture. */
const FALL = 12;

const LINES: Line[] = [
  { text: ["What does 1kg", "of creatine cost?"], from: -30, to: STRUCK - 12 },
  { text: ["1kg of creatine", ""], from: STRUCK - 6, to: START.list },
  { text: ["", `Lowest: €${pile.at(-1)!.price}`], from: STRUCK - 2, to: START.list },
  { text: ["Supplement prices", "in Malta"], from: START.list + 9, to: START.amount },
  { text: ["Pick an amount", ""], from: START.amount + 8, to: START.shops },
  { text: ["Same tub,", "different shops"], from: START.shops + 8, to: START.tour },
  { text: ["Vitamins, snacks,", "drinks and more"], from: START.tour + 8, to: NAME },
  { text: ["Supplement", "Prices Malta"], from: NAME + 8 },
];

/** Cards land below left, tubs roll in from the left, and lists slide sideways. */
const GLANCES: Glance[] = [
  [6, -3, 3],
  [STRUCK - 14, -2, -1],
  [STRUCK - 2, -3, 3],
  [START.list + 2, -2, 3.5],
  [START.list + 44, 0, 0],
  [START.amount, -3.5, 2],
  [START.amount + 24, -1, 3.5],
  [START.amount + 54, -3.5, 1.5],
  [START.amount + 98, -1, 3.5],
  [START.amount + 128, 0, 0],
  [START.shops, -3.5, 2],
  [START.shops + 24, -1, 3.5],
  [START.shops + 118, 0, 0],
  [START.tour, 2.5, 3],
  [START.tour + 10, -3, 3],
  ...SWAPS.slice(0, -1).flatMap((swap): Glance[] => [
    [START.tour + swap - 2, 2.5, 3],
    [START.tour + swap + 8, -3, 3],
  ]),
  [NAME - 4, -3, 3],
  [NAME + 6, 2.5, 3],
  [NAME + 14, 0, 0],
];

/** The eyes spin like slot machine reels with the last list. The left one stops first, the right one with the list. */
const TURNS = 4;
const turned = (frame: number, length: number): number =>
  TURNS * move(frame, START.tour + RACE, length, race);

function Video(): React.ReactNode {
  const frame = useCurrentFrame();
  const { amount, shops, tour } = START;
  return (
    <AbsoluteFill style={{ background: BLUE }}>
      <Words frame={frame} lines={LINES} />
      {frame < amount + FALL && <Opening frame={frame} />}
      {frame >= amount && frame < shops + FALL && <Amount frame={frame} />}
      {frame >= shops && frame < tour && <Shops frame={frame} />}
      {frame >= tour && <Tour frame={frame} />}
      <Logo
        frame={frame}
        blinks={[
          STRUCK + 8,
          START.list + 58,
          START.amount + 128,
          START.shops + 118,
          RESTED + 4,
          RESTED + 13,
        ]}
        glances={GLANCES}
        jump={STRUCK}
        turns={[turned(frame, RACE_LENGTH - 5), turned(frame, RACE_LENGTH)]}
      />
    </AbsoluteFill>
  );
}

function Samples(): React.ReactNode {
  const sample = useCurrentFrame();
  const frame = Math.floor(sample / SAMPLES);
  const racing = frame >= START.tour + RACE && frame < RESTED;
  // Sharp on the first frame, which a feed shows before the video plays.
  const shutter = frame === 0 ? 0 : racing ? RACE_SHUTTER : SHUTTER;
  return (
    <Freeze frame={frame + ((sample % SAMPLES) / SAMPLES) * shutter}>
      <Video />
    </Freeze>
  );
}

/** The heap at rest, with words that say what the site is to someone who has not seen the video. */
function Cover(): React.ReactNode {
  return (
    <AbsoluteFill style={{ background: BLUE }}>
      <div
        style={{
          position: "absolute",
          left: 60,
          top: 48,
          color: "#fff",
          ...archivo(700, 92, 85),
          letterSpacing: "-0.01em",
          lineHeight: "106px",
        }}
      >
        Compare supplement
        <br />
        prices in Malta
        <div style={{ ...archivo(500, 50, 88), lineHeight: "76px", letterSpacing: 0 }}>
          What 1kg of creatine costs
        </div>
      </div>
      <Opening frame={START.list - 6} />
      <Logo frame={0} blinks={[]} glances={[]} jump={-99} turns={[0, 0]} />
    </AbsoluteFill>
  );
}

/** The video twice, as it is for looking at and in samples for the final render, and its cover. */
export function Root(): React.ReactNode {
  return (
    <>
      <Composition id="Video" component={Video} durationInFrames={LENGTH} fps={30} {...SIZE} />
      <Still id="Cover" component={Cover} {...SIZE} />
      <Composition
        id="Video-samples"
        component={Samples}
        durationInFrames={LENGTH * SAMPLES}
        fps={300}
        {...SIZE}
      />
    </>
  );
}
