import { into, move, out } from "../ease.ts";
import { archivo } from "../video.ts";

export interface Line {
  /** Two rows. An empty one keeps its place for another line. */
  text: [string, string];
  from: number;
  /** The frame it starts to leave. */
  to?: number;
}

const SIZE = 105;
const HEIGHT = 112;

/** The big words at the top. Each line slides out of its own slot, the second just behind the first. */
export function Words({ frame, lines }: { frame: number; lines: Line[] }): React.ReactNode {
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        top: 48,
        color: "#fff",
        ...archivo(700, SIZE, 88),
        letterSpacing: "-0.01em",
        lineHeight: `${HEIGHT}px`,
      }}
    >
      {lines.map(({ text, from, to = Infinity }) =>
        frame < from || frame > to + 9 ? null : (
          <div key={text.join()} style={{ position: "absolute" }}>
            {text.map((row, i) => {
              const y = 1 - move(frame, from + i * 2, 12, out(7)) - move(frame, to + i, 7, into(3));
              return (
                <div
                  key={row}
                  style={{
                    height: HEIGHT + 16,
                    marginBottom: -16,
                    overflow: "hidden",
                    whiteSpace: "nowrap",
                  }}
                >
                  <div style={{ transform: `translateY(${y * 118}%)` }}>{row}</div>
                </div>
              );
            })}
          </div>
        ),
      )}
    </div>
  );
}
