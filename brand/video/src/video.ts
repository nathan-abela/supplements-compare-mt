import { continueRender, delayRender, staticFile } from "remotion";

export const BLUE = "#0b5cff";
export const INK = "#0f1115";
export const GREEN = "#4ade80";
export const SIZE = { width: 1080, height: 1350 };

/** The frame each part starts on. A part's shapes come in while the page before it falls away. */
export const START = { list: 126, amount: 206, shops: 346, tour: 512 };
export const LENGTH = 804;

const waiting = delayRender("Archivo");
new FontFace("Archivo", `url(${staticFile("archivo.woff2")})`, {
  weight: "100 900",
  stretch: "62% 125%",
})
  .load()
  .then((font) => {
    document.fonts.add(font);
    continueRender(waiting);
  });

/** Archivo at a weight, size and width. Long names, because React rewriting `font` alone would reset the width. */
export const archivo = (
  fontWeight: number,
  fontSize: number,
  stretch = 100,
): React.CSSProperties => ({
  fontFamily: "Archivo",
  fontWeight,
  fontSize,
  fontStretch: `${stretch}%`,
});
