import { clamp } from "../ease.ts";
import { archivo, INK } from "../video.ts";

/** A tub seen from above. In this video a circle is always a tub, and its area is the weight inside. */
export interface Tub {
  x: number;
  y: number;
  r: number;
  /** What the lid says, and how much of it is there. */
  label?: string;
  shown?: number;
  /** How far the tub has rolled, in pixels. */
  roll?: number;
}

/** The radius of `parts` equal tubs that together weigh as much as one of radius `whole`. */
export const share = (whole: number, parts: number): number => whole / Math.sqrt(parts);

/** Tubs that run together where they touch, so one can split into several. */
export function Tubs({ tubs, opacity = 1 }: { tubs: Tub[]; opacity?: number }): React.ReactNode {
  return (
    <svg
      viewBox="0 0 1080 1350"
      style={{ position: "absolute", inset: 0, overflow: "visible", opacity }}
    >
      <filter id="goo" x="-200" y="0" width="1480" height="1350" filterUnits="userSpaceOnUse">
        <feGaussianBlur stdDeviation="8" />
        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -12" />
      </filter>
      <g style={{ filter: "drop-shadow(0 10px 14px rgb(0 20 95 / 0.32))" }}>
        <g filter="url(#goo)">
          {tubs.map(({ x, y, r }, i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" />
          ))}
        </g>
      </g>
      {tubs.map(({ x, y, r, label, shown = 1, roll = 0 }, i) =>
        label && shown > 0 && r > 0 ? (
          <g
            key={i}
            opacity={clamp(shown)}
            transform={`translate(${x} ${y}) rotate(${((roll / r) * 180) / Math.PI})`}
          >
            <circle r={r * 0.84} fill="none" stroke="#8fb0ff" strokeWidth={Math.max(3, r * 0.04)} />
            <text textAnchor="middle" y={r * 0.19} fill={INK} style={archivo(800, r * 0.56, 76)}>
              {label}
            </text>
          </g>
        ) : null,
      )}
    </svg>
  );
}
