export type Ease = (t: number) => number;

/** Arrives: fastest at the start, then a long landing. A higher `k` lands sooner. */
export const out =
  (k: number): Ease =>
  (t) =>
    (1 - Math.exp(-k * t)) / (1 - Math.exp(-k));
/** Leaves: builds speed until it is cut. */
export const into =
  (k: number): Ease =>
  (t) =>
    (Math.exp(k * t) - 1) / (Math.exp(k) - 1);
/** Moves from one rest to another, with its speed early. */
export const across: Ease = (t) => {
  const s = t ** 0.8;
  return s < 0.5 ? 8 * s ** 4 : 1 - (-2 * s + 2) ** 4 / 2;
};
/** The same with an even middle, for a change that has to be followed. */
export const between: Ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export const clamp = (value: number): number => Math.min(1, Math.max(0, value));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** How far a move is at `frame`, from 0 to 1, eased. */
export const move = (frame: number, start: number, length: number, ease: Ease): number =>
  ease(clamp((frame - start) / length));
