/** Lower case letters and digits only, so "Be Keto" and "BeKeto" compare equal. */
export function squash(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * How many single-letter edits turn one text into the other. Swapping two
 * neighbouring letters counts as one edit.
 */
export function editDistance(a: string, b: string): number {
  let twoBack: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, twoBack[j - 2] + 1);
      }
      current.push(best);
    }
    twoBack = previous;
    previous = current;
  }
  return previous[b.length];
}

const LATIN_LOOKALIKES: Record<string, string> = {
  А: "A",
  В: "B",
  Е: "E",
  І: "I",
  К: "K",
  М: "M",
  Н: "H",
  О: "O",
  Р: "P",
  С: "C",
  Т: "T",
  У: "Y",
  Х: "X",
  а: "a",
  е: "e",
  і: "i",
  о: "o",
  р: "p",
  с: "c",
  у: "y",
  х: "x",
};

/** Cyrillic letters that look like a Latin one, turned into it, ex. a Cyrillic "С" in "L-Сarnitine". */
export function foldLookalikes(text: string): string {
  return text.replace(/\p{Script=Cyrillic}/gu, (letter) => LATIN_LOOKALIKES[letter] ?? letter);
}

/**
 * A deal bolted onto a title, ex. "+ FREE Shaker". What it gives away is not
 * the product. A word that ends in "-free", ex. "Gluten-Free", is no deal.
 */
export const FREE_GIFT = /(?<![a-z0-9])[-–+]\s*free\b.*$/i;
