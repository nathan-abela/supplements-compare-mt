import { across, between, clamp, into, mix, move, out } from "../ease.ts";
import { BLUE, START } from "../video.ts";
import screens from "../data/screens.json";
import { PageImage, pageView, Sheet, toX, toY } from "../parts/sheet.tsx";
import type { ScreenName } from "../parts/sheet.tsx";
import { share, Tubs } from "../parts/tubs.tsx";
import type { Tub } from "../parts/tubs.tsx";

const [FROM, TO]: [ScreenName, ScreenName] = ["list-1kg", "list-250g"];
const [{ tabs, rows: before }, { rows: after }] = [screens["list-1kg"], screens["list-250g"]];
const VIEW = pageView(FROM, tabs[0].y - 10);
/** Where the rows start, under the amounts and the filters. */
const LIST = before[0].y;

const SPLIT = 24;
const GATHER = 55;
const PAGE = 54;
const TAP = 82;
const R = 230;

const tap = {
  x: toX(VIEW, tabs[0].x + tabs[0].width / 2),
  y: toY(VIEW, tabs[0].y + tabs[0].height / 2),
};

interface StripProps {
  screen: ScreenName;
  y: number;
  height: number;
  /** Where on the page the piece is now. */
  at: number;
  opacity?: number;
  lift?: number;
}

/** A piece of a captured page, moved somewhere else on it. */
function Strip({ screen, y, height, at, opacity = 1, lift = 0 }: StripProps): React.ReactNode {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: (at - VIEW.from) * VIEW.scale,
        height: height * VIEW.scale,
        overflow: "hidden",
        opacity,
        background: "#fff",
        boxShadow:
          lift > 0 ? `0 ${10 * lift}px ${34 * lift}px rgb(0 20 95 / ${0.28 * lift})` : undefined,
      }}
    >
      <PageImage name={screen} view={VIEW} top={-y * VIEW.scale} />
    </div>
  );
}

/** The rows trade places: some stay and get a new price, some drop out below, and others come up from there. */
function Rows({ frame }: { frame: number }): React.ReactNode {
  const swap = move(frame, 0, 20, between);
  const staying = before.filter(({ key }) => after.some((row) => row.key === key));
  const leaving = before.filter((row) => !staying.includes(row));
  const coming = after.filter(({ key }) => !staying.some((row) => row.key === key));
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: (LIST - VIEW.from) * VIEW.scale,
          bottom: 0,
          background: "#fff",
        }}
      />
      {leaving.map(({ key, y, height }, i) => (
        <Strip
          key={key}
          screen={FROM}
          y={y}
          height={height}
          at={y + move(frame, Math.max(0, 2 - i) * 2, 15, into(2.4)) * 560}
        />
      ))}
      {coming.map(({ key, y, height }, i) => (
        <Strip
          key={key}
          screen={TO}
          y={y}
          height={height}
          at={y + (1 - move(frame, 3 + i * 2, 22, out(5))) * 620}
        />
      ))}
      {staying.toReversed().map((row) => {
        const now = after.find(({ key }) => key === row.key)!;
        const at = mix(row.y, now.y, swap);
        const lift = now.y < row.y ? Math.sin(Math.PI * swap) : 0;
        const fresh = clamp(swap * 4 - 1.4);
        const height = mix(row.height, now.height, fresh);
        return (
          <div
            key={row.key}
            style={{ position: "absolute", inset: 0, zIndex: lift > 0 ? 1 : undefined }}
          >
            {fresh < 1 && <Strip screen={FROM} y={row.y} height={height} at={at} lift={lift} />}
            {fresh > 0 && (
              <Strip
                screen={TO}
                y={now.y}
                height={Math.min(height, now.height)}
                at={at}
                opacity={fresh}
                lift={fresh === 1 ? lift : 0}
              />
            )}
          </div>
        );
      })}
    </>
  );
}

/** One tub splits into four, they gather on the smaller amount, and the real list is ranked again for it. */
export function Amount({ frame: at }: { frame: number }): React.ReactNode {
  const frame = at - START.amount;
  const roll = (1 - move(frame, 3, 22, out(5))) * -900;
  const split = move(frame, SPLIT, 17, between);
  const go = move(frame, GATHER, 19, across);
  /** Only one tub does the tapping. The other three shrink away before the page is up. */
  const spare = (t: number): number =>
    t < 1 ? mix(2, 1, t) : 1 - move(frame, GATHER - 5, 9, into(2));
  const four: Tub[] = Array.from({ length: 4 }, (_, i) => {
    const x = mix(mix(540, 540 + (i - 1.5) * 246, split), i ? 540 + (i - 1.5) * 246 : tap.x, go);
    return {
      x: x + roll,
      y: mix(820, i ? 820 : tap.y, go),
      r: i ? share(R, 4) * spare(split) : mix(mix(R, share(R, 4), split), 40, go),
      roll,
      label: "250g",
      shown: Math.min(clamp((split - 0.62) / 0.25), 1 - clamp(go * 3)),
    };
  });
  const [{ y, r }] = four;
  const whole: Tub = { x: 540 + roll, y, r, roll, label: "1kg", shown: clamp(1 - split / 0.4) };
  const tubs = split < 0.45 ? [...four.map((tub) => ({ ...tub, shown: 0 })), whole] : four;
  const finger = clamp((go - 0.7) / 0.3);
  const press = 1 - 0.22 * Math.sin(Math.PI * clamp((frame - TAP + 3) / 8));
  const gone = move(frame, TAP + 5, 8, out(3));
  const tapped = move(frame, TAP, 3, between);
  return (
    <>
      {frame >= PAGE && (
        <Sheet
          view={VIEW}
          drop={
            (1 - move(frame, PAGE, 22, out(6))) * 1100 + move(at, START.shops, 11, into(3)) * 1100
          }
        >
          {frame >= TAP && <Rows frame={frame - TAP - 2} />}
          {tapped > 0 && (
            <Strip
              screen={TO}
              y={VIEW.from}
              height={LIST - VIEW.from}
              at={VIEW.from}
              opacity={tapped}
            />
          )}
        </Sheet>
      )}
      {finger < 1 && <Tubs tubs={tubs} opacity={1 - finger} />}
      {finger > 0 && gone < 1 && (
        <div
          style={{
            position: "absolute",
            left: tap.x - 40,
            top: tap.y - 40,
            width: 80,
            height: 80,
            borderRadius: 40,
            background: `color-mix(in oklab, ${BLUE} 30%, transparent)`,
            border: `4px solid ${BLUE}`,
            opacity: finger * (1 - gone),
            transform: `scale(${press + gone * 0.9})`,
          }}
        />
      )}
    </>
  );
}
