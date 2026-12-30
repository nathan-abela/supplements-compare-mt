import { archivo, GREEN, INK } from "../video.ts";
import { clamp, mix } from "../ease.ts";
import { toX, toY } from "./sheet.tsx";
import type { View } from "./sheet.tsx";

export interface Pose {
  /** Centre of the card, its size and its lean in radians. */
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
}

export interface Card {
  price: string;
  label: string;
  /** The lowest price of its group. */
  lowest?: boolean;
  pose: Pose;
  /** Size of the figures. */
  size: number;
}

const LABEL = 0.32;

/** A price on a card. In this video a box is always a price. */
export function PriceCard({
  price,
  label,
  lowest = false,
  pose: { x, y, w, h, angle },
  size,
}: Card): React.ReactNode {
  return (
    <div
      style={{
        position: "absolute",
        left: -w / 2,
        top: -h / 2,
        width: w,
        height: h,
        borderRadius: 14,
        background: lowest ? GREEN : "#fff",
        color: INK,
        transform: `translate(${x}px, ${y}px) rotate(${angle}rad)`,
        boxShadow: "0 14px 30px rgb(0 20 95 / 0.32)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <div style={{ ...archivo(800, size, 76), lineHeight: `${size * 0.92}px` }}>€{price}</div>
      <div
        style={{
          ...archivo(500, size * LABEL, 92),
          lineHeight: `${size * 0.42}px`,
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </div>
    </div>
  );
}

interface PageText {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  size: number;
  weight: number;
  stretch: number;
  color: string;
}

export interface Target {
  price: PageText;
  /** What the page writes under the price, if anything. */
  packs: PageText | null;
}

interface LandingProps {
  card: Card;
  /** 0 is the card, 1 is the price in its place on the page. */
  t: number;
  to: Target;
  view: View;
}

/** A card on its way into the page: the box falls away and its figures become the page's own. */
export function Landing({
  card: { price, label, lowest, pose, size },
  t,
  to,
  view,
}: LandingProps): React.ReactNode {
  const box = Math.max(0, 1 - t * 1.25);
  const angle = pose.angle * (1 - t);
  const right = toX(view, to.price.x + to.price.width);
  const priceY = toY(view, to.price.y + to.price.height / 2);
  const packs = to.packs;
  const labelY = packs ? toY(view, packs.y + packs.height / 2) : priceY + size * 0.3;
  const labelSize = mix(size * LABEL, (packs?.size ?? 13) * view.scale, t);
  /** A line starts where it sits on the leaning card, `dy` under the middle, and ends against the right edge of the page's column. */
  const line = (dy: number, y: number): React.CSSProperties => ({
    position: "absolute",
    whiteSpace: "nowrap",
    lineHeight: 1,
    fontVariantNumeric: "tabular-nums",
    transform: `translate(${mix(pose.x - dy * Math.sin(pose.angle), right, t)}px, ${mix(pose.y + dy * Math.cos(pose.angle), y, t)}px) translate(${mix(-50, -100, t)}%, -50%) rotate(${angle}rad)`,
  });
  const w = mix(pose.w, (to.price.width + 12) * view.scale, t);
  const h = mix(pose.h, 44 * view.scale, t);
  const ground = lowest
    ? `color-mix(in oklab, #fff ${clamp(t * 1.6 - 0.6) * 100}%, ${GREEN})`
    : "#fff";
  return (
    <>
      {t < 0.995 && (
        <div
          style={{
            position: "absolute",
            left: -w / 2,
            top: -h / 2,
            width: w,
            height: h,
            borderRadius: 14,
            background: ground,
            transform: `translate(${mix(pose.x, right - w / 2, t)}px, ${mix(pose.y, priceY + (packs ? 10 : 0) * view.scale, t)}px) rotate(${angle}rad)`,
            boxShadow: `0 ${14 * box}px ${30 * box}px rgb(0 20 95 / ${0.32 * box})`,
          }}
        />
      )}
      <div
        style={{
          ...line(-size * 0.21, priceY),
          color: INK,
          ...archivo(
            mix(800, to.price.weight, t),
            mix(size, to.price.size * view.scale, t),
            mix(76, to.price.stretch, t),
          ),
        }}
      >
        €{price}
      </div>
      <div
        style={{
          ...line(size * 0.46, labelY),
          color: INK,
          opacity: clamp(1 - t * 2.2),
          ...archivo(500, labelSize, 92),
        }}
      >
        {label}
      </div>
      {packs && (
        <div
          style={{
            ...line(size * 0.46, labelY),
            color: packs.color,
            opacity: clamp(t * 2.2 - 0.9),
            ...archivo(mix(500, packs.weight, t), labelSize),
          }}
        >
          {packs.text}
        </div>
      )}
    </>
  );
}
