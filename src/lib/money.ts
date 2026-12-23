/** Whole cents as a euro price, ex. 1799 becomes "€17.99". */
export function formatEuro(cents: number): string {
  return `${cents < 0 ? "-" : ""}€${(Math.abs(cents) / 100).toFixed(2)}`;
}

/** A price difference with its sign always shown, ex. "+€2.00" or "-€4.00". */
export function formatEuroChange(cents: number): string {
  return `${cents < 0 ? "-" : "+"}€${(Math.abs(cents) / 100).toFixed(2)}`;
}
