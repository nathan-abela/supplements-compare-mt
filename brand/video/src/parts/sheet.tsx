import { Img, staticFile } from "remotion";

import screens from "../data/screens.json";

export type ScreenName = keyof typeof screens;

/** A window onto a captured page: which part of the page is in the picture, where, and how large. */
export interface View {
  screen: ScreenName;
  /** Picture pixels to one of the site's own. */
  scale: number;
  x: number;
  y: number;
  height: number;
  /** The first of the page's pixels to show. */
  from: number;
  radius: string;
}

const PAGE_SCALE = 2.3;
/** A page that runs on below the picture. */
export const pageView = (screen: ScreenName, from: number): View => ({
  screen,
  from,
  scale: PAGE_SCALE,
  x: (1080 - screens[screen].width * PAGE_SCALE) / 2,
  y: 330,
  height: 1080,
  radius: "28px 28px 0 0",
});

export const toX = ({ x, scale }: View, at: number): number => x + at * scale;
export const toY = ({ y, scale, from }: View, at: number): number => y + (at - from) * scale;

interface SheetProps {
  view: View;
  /** How far below its place the page is, in picture pixels. */
  drop: number;
  /** The page's own prices are left out while cards are on their way to them. */
  bare?: boolean;
  /** Drawn over the page and cut off with it. */
  children?: React.ReactNode;
}

/** A real page of the site, from a capture. */
export function Sheet({ view, drop, bare = false, children }: SheetProps): React.ReactNode {
  const { screen, scale, x, y, height, from, radius } = view;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: screens[screen].width * scale,
        height,
        transform: `translateY(${drop}px)`,
        overflow: "hidden",
        borderRadius: radius,
        background: "#fff",
        boxShadow: "0 24px 60px rgb(0 15 80 / 0.45)",
      }}
    >
      <PageImage name={bare ? `${screen}-bare` : screen} view={view} top={-from * scale} />
      {children}
    </div>
  );
}

export function PageImage({
  name,
  view: { screen, scale },
  top,
}: {
  name: string;
  view: View;
  top: number;
}): React.ReactNode {
  const { width, height } = screens[screen];
  return (
    <Img
      src={staticFile(`screens/${name}.png`)}
      style={{
        position: "absolute",
        left: 0,
        top,
        width: width * scale,
        height: height * scale,
        maxWidth: "none",
      }}
    />
  );
}
