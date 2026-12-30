import { AbsoluteFill } from "remotion";

import { across, into, mix, move, out } from "../ease.ts";
import { START } from "../video.ts";
import heap from "../data/heap.json";
import pile from "../data/pile.json";
import { Landing, PriceCard } from "../parts/price-card.tsx";
import type { Card, Pose } from "../parts/price-card.tsx";
import screens from "../data/screens.json";
import { pageView, Sheet } from "../parts/sheet.tsx";

/** Keeps the heap clear of the controls a feed draws over the bottom edge. */
const LIFT = 40;
const FLOOR = 1324 - LIFT;
/** How close the picture is on the first card. */
const CLOSE = 2.05;
const FLIGHT = 18;
/** The first card is already this far into its fall when the video starts, clear of the words, and lands on `FALLEN`. */
const AHEAD = 2;
const FALLEN = 14;
const PAGE = screens["list-1kg"];
const VIEW = pageView("list-1kg", PAGE.from);

/** The frame the last card, the cheapest, hits the heap. */
export const STRUCK = heap.struck;

const firstFall = (frame: number): number =>
  Math.max(frame, AHEAD + (frame * (FALLEN - AHEAD)) / FALLEN);

/** The card's place at any moment, between two baked poses. */
function poseAt(index: number, frame: number): Pose {
  const { track, w, h } = heap.cards[index];
  const now = index === 0 ? firstFall(frame) : Math.max(frame, 0);
  const at = Math.min(now * heap.perFrame, track.length - 1);
  const [a, b, t] = [track[Math.floor(at)], track[Math.ceil(at)], at % 1];
  return { x: mix(a[0], b[0], t), y: mix(a[1], b[1], t) - LIFT, angle: mix(a[2], b[2], t), w, h };
}

const cards = pile.map(({ price, brand, packs, lands }, index) => ({
  price,
  label: `${brand} ${packs}`,
  lowest: index === pile.length - 1,
  lands,
  index,
  size: index === pile.length - 1 ? 142 : 112,
}));
/** The cards with a row on the page, from its top. */
const landing = cards.filter(({ lands }) => lands).toReversed();

/** Prices for 1kg of creatine fall onto a heap, then take their rows on the real list. */
export function Opening({ frame }: { frame: number }): React.ReactNode {
  const back = move(frame, 9, 19, across);
  const zoom = CLOSE ** (1 - back);
  const middle = 540 - mix(poseAt(0, Math.min(frame, FALLEN)).x, 540, back) * zoom;
  const page = frame - START.list;
  const landed = page >= 6 + (landing.length - 1) * 4 + FLIGHT + 1;
  const cardAt = (card: (typeof cards)[number], at: number): Card => ({
    ...card,
    pose: poseAt(card.index, at),
  });
  return (
    <>
      <AbsoluteFill
        style={{
          transformOrigin: "0 0",
          transform: `translate(${middle}px, ${FLOOR * (1 - zoom)}px) scale(${zoom})`,
        }}
      >
        {cards.map((card) =>
          card.lands && page >= 0 ? null : <PriceCard key={card.index} {...cardAt(card, frame)} />,
        )}
      </AbsoluteFill>
      {page >= 0 && (
        <Sheet
          view={VIEW}
          drop={
            (1 - move(page, 0, 24, out(6))) * 1100 + move(frame, START.amount, 11, into(3)) * 1100
          }
          bare={!landed}
        />
      )}
      {page >= 0 &&
        !landed &&
        landing
          .map((card, i) => {
            const to = PAGE.targets.find(({ price }) => price.text === `€${card.price}`)!;
            return (
              <Landing
                key={card.index}
                card={cardAt(card, Math.min(frame, heap.exit - 1))}
                t={move(page, 6 + i * 4, FLIGHT, across)}
                to={to}
                view={VIEW}
              />
            );
          })
          .toReversed()}
    </>
  );
}
