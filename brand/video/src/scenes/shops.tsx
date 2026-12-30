import { Img, staticFile } from "remotion";

import { across, clamp, mix, move, out } from "../ease.ts";
import { START } from "../video.ts";
import { Landing, PriceCard } from "../parts/price-card.tsx";
import type { Card } from "../parts/price-card.tsx";
import screens from "../data/screens.json";
import { pageView, Sheet, toX, toY } from "../parts/sheet.tsx";
import { Tubs } from "../parts/tubs.tsx";

const { from, photo, table, names, targets } = screens.shops;
/** The white left above the table once the page has scrolled to it. */
export const TABLE_GAP = 12;
const PAGE = 27;
const BURST = 52;
const SCROLL = 84;
const FLIGHT = 20;
const R = 235;

/** Where the five prices come to rest beside the tub, before the page takes them. */
const SPREAD = [
  [262, 892, -0.08],
  [806, 872, 0.06],
  [272, 1064, 0.05],
  [818, 1050, -0.05],
  [545, 1232, 0.03],
];

/** One tub rolls in, turns into the real one on its page, and the price at each shop comes out of it. */
export function Shops({ frame: at }: { frame: number }): React.ReactNode {
  const frame = at - START.shops;
  const scroll = move(frame, SCROLL, 26, across) * (table - from - TABLE_GAP);
  const view = pageView("shops", from + scroll);
  const roll = (1 - move(frame, 3, 22, out(5))) * -960;
  const fly = move(frame, PAGE + 1, 20, across);
  /** The tub turns over once, from its lid to its front. */
  const turn = move(frame, 17, 11, across);
  const front = turn > 0.5;
  const home = {
    x: toX(view, photo.x + photo.width / 2),
    y: toY(view, photo.y + photo.height / 2),
  };
  const disc = {
    x: mix(540, home.x, fly) + roll,
    y: mix(830, home.y, fly),
    r: mix(R, (photo.width * view.scale) / 2, fly),
  };
  /** The page under the photo steps back while the cards are over it. */
  const veil = move(frame, BURST - 4, 9, across) - move(frame, SCROLL + 10, 14, across);
  const landed = frame >= SCROLL + 4 + (targets.length - 1) * 3 + FLIGHT + 1;
  const cards: Card[] = targets.map(({ price }, i) => {
    const t = move(frame, BURST + i * 1.6, 15, out(6));
    const [x, y, angle] = SPREAD[i];
    return {
      price: price.text.slice(1),
      label: names[i],
      lowest: i === 0,
      size: mix(20, 96, t),
      pose: {
        x: mix(home.x, x, t),
        y: mix(home.y, y, t),
        w: mix(80, 372, t),
        h: mix(34, 150, t),
        angle: angle * t,
      },
    };
  });
  return (
    <>
      {frame >= PAGE && (
        <Sheet view={view} drop={(1 - move(frame, PAGE, 22, out(6))) * 1100} bare={!landed}>
          {fly < 1 && (
            <div
              style={{
                position: "absolute",
                left: photo.x * view.scale,
                top: (photo.y - view.from) * view.scale,
                width: photo.width * view.scale,
                height: photo.height * view.scale,
                background: "#fff",
              }}
            />
          )}
          {veil > 0 && (
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                top: (photo.y + photo.height + 4 - view.from) * view.scale,
                background: "#fff",
                opacity: veil * 0.85,
              }}
            />
          )}
        </Sheet>
      )}
      {fly < 1 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            transformOrigin: `${disc.x}px ${disc.y}px`,
            transform: `scaleX(${Math.abs(Math.cos(Math.PI * turn))})`,
          }}
        >
          {front ? (
            <div
              style={{
                position: "absolute",
                left: disc.x - disc.r,
                top: disc.y - disc.r,
                width: disc.r * 2,
                height: disc.r * 2,
                borderRadius: mix(disc.r, 12 * view.scale, clamp(fly * 1.6 - 0.6)),
                overflow: "hidden",
                background: "#fff",
                boxShadow: `0 ${12 * (1 - fly)}px ${28 * (1 - fly)}px rgb(0 20 95 / 0.32)`,
              }}
            >
              <Img
                src={staticFile("screens/photo.png")}
                style={{ width: "100%", height: "100%", transform: `scale(${mix(0.86, 1, fly)})` }}
              />
            </div>
          ) : (
            <Tubs tubs={[{ ...disc, roll, label: "2kg" }]} />
          )}
        </div>
      )}
      {frame >= BURST &&
        !landed &&
        cards
          .map((card, i) => {
            const t = move(frame, SCROLL + 4 + i * 3, FLIGHT, across);
            return t > 0 ? (
              <Landing key={i} card={card} t={t} to={targets[i]} view={view} />
            ) : (
              <PriceCard key={i} {...card} />
            );
          })
          .toReversed()}
    </>
  );
}
