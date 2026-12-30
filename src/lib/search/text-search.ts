import type { Product } from "../catalogue/catalogue.ts";
import type { CategoryId } from "../model/categories.ts";
import { inFlavours } from "../products/flavour-prices.ts";
import type { Form, PackSize } from "../model/units.ts";

/** Words that say nothing about a product, ex. the "and" of "cookies and cream", or the "l" of "l-carnitine". */
const IGNORED = new Set(["and", "n", "l", "the", "a", "of", "for", "with", "x"]);

/** What a form is also called. */
const FORM_WORDS: Partial<Record<Form, string>> = {
  powder: "powder",
  capsules: "capsules vcaps pills",
  tablets: "tablets pills",
  softgels: "softgels capsules pills",
  gummies: "gummies gummy",
  bar: "bars",
  drink: "drinks cans",
  liquid: "liquid",
};

/** The kinds of product a name often leaves out, ex. "Critical Whey" is a protein. */
const CATEGORY_WORDS: Partial<Record<CategoryId, string>> = {
  protein: "protein",
  "mass-gainers": "protein mass weight gainer",
  creatine: "creatine",
  "pre-workout": "pre workout",
  "amino-acids": "amino acids",
};

/** How many of the pack size's base unit each written unit is, and what it can measure. */
const UNITS: [pattern: RegExp, base: number, families: PackSize["family"][]][] = [
  [/^(?:kgs?|kilos?)$/, 1000, ["weight"]],
  [/^(?:g|gr|gm|gms|grams?)$/, 1, ["weight"]],
  [/^lbs?$/, 453.592, ["weight"]],
  [/^(?:l|ltr|litres?|liters?)$/, 1000, ["volume"]],
  [/^ml$/, 1, ["volume"]],
  [/^(?:v?caps?|v?capsules?|tabs?|tablets?|softgels?|gummies|pills)$/, 1, ["count"]],
  [/^bars?$/, 1, ["bars"]],
  [/^(?:drinks?|cans?)$/, 1, ["drinks"]],
];
const AMOUNT =
  /(?<![\w.])(\d+(?:\.\d+)?)\s?(kgs?|kilos?|grams?|gms?|gr|g|lbs?|litres?|liters?|ltr|l|ml|v?capsules?|v?caps?|tablets?|tabs?|softgels?|gummies|pills|bars?|drinks?|cans?)(?!\w)/g;
/** How far a typed size may be from the pack, ex. "5lb" is a 2.27kg tub. */
const SIZE_TOLERANCE = 0.01;

/**
 * Evens out how people and shops write the same words: case, accents,
 * apostrophes, dashes and decimal commas.
 */
function clean(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f'\u2019`\u00b4]/g, "")
    .replace(/\b(?:[a-z]\.){2,}/g, (initials) => `${initials.replaceAll(".", "")} `)
    .replace(/(\d),(\d{3})(?!\d)/g, "$1$2")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/\b100\s?%/g, " ")
    .replace(/(\d)\s?(mg|mcg|iu)\b/g, "$1$2")
    .replace(/(?<!\d)\.|\.(?!\d)/g, " ")
    .replace(/[^\p{L}\p{N}.]+/gu, " ")
    .trim();
}

function wordsOf(text: string): string[] {
  return text.split(" ").filter((word) => word && !IGNORED.has(word));
}

/** Text prepared for looking words up in. */
interface Index {
  /** With a space before every word. */
  text: string;
  /** Every word, and every two neighbours as one, so "iso100" finds "ISO 100". */
  words: Set<string>;
}

function indexOf(text: string): Index {
  const words = wordsOf(clean(text));
  const pairs = words.slice(1).map((word, index) => words[index] + word);
  return { text: ` ${words.join(" ")}`, words: new Set([...words, ...pairs]) };
}

/** Whether two words are a typing slip apart: one letter added, missing, changed or swapped with the next. */
export function isTypo(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  let end = 0;
  const shorter = Math.min(a.length, b.length);
  while (end < shorter - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  const [left, right] = [a.slice(start, a.length - end), b.slice(start, b.length - end)];
  if (left.length <= 1 && right.length <= 1) return true;
  return left.length === 2 && right.length === 2 && left[0] === right[1] && left[1] === right[0];
}

/** Shorter words have too many neighbours, ex. "whey" and "when". */
const MIN_TYPO_LENGTH = 6;
/** Up to this length a word has to begin one, so "mens" does not find "womens". */
const MAX_BEGINNING = 4;

/**
 * A word of one or two letters has to be a whole word, or one followed by
 * figures, so "vitamin d" finds D3 and not every name with a d in it. Figures
 * have to be a whole number. Long words are found inside others too.
 */
function hasWord({ text, words }: Index, word: string, allowTypos: boolean): boolean {
  if (/^[\d.]+$/.test(word)) {
    return [...words].some((other) => other.split(/[^\d.]+/).includes(word));
  }
  if (word.length <= 2) {
    return [...words].some(
      (other) => other.startsWith(word) && !/\D/.test(other.slice(word.length)),
    );
  }
  const isWritten = (form: string): boolean =>
    words.has(form) || text.includes(form.length <= MAX_BEGINNING ? ` ${form}` : form);
  if (isWritten(word)) return true;
  if (word.length > 3 && word.endsWith("s") && isWritten(word.slice(0, -1))) return true;
  return (
    allowTypos &&
    word.length >= MIN_TYPO_LENGTH &&
    [...words].some((other) => other.length >= MIN_TYPO_LENGTH - 1 && isTypo(other, word))
  );
}

interface Amount {
  value: number;
  unit: string;
}

function isSize(packSize: PackSize | null, { value, unit }: Amount): boolean {
  const known = UNITS.find(([pattern]) => pattern.test(unit));
  if (!packSize || !known) return false;
  const [, base, families] = known;
  const amount = value * base;
  const isClose = (size: number): boolean => Math.abs(size - amount) <= size * SIZE_TOLERANCE;
  if (families.includes(packSize.family)) return isClose(packSize.amount);
  const { each } = packSize;
  return Boolean(
    each && families.includes(each.unit === "g" ? "weight" : "volume") && isClose(each.value),
  );
}

/** A search as its words and the sizes it names. */
export interface SearchQuery {
  words: string[];
  amounts: Amount[];
}

/** Reads what was typed, ex. "Critical Whey 2 kg" as two words and a size. */
export function parseQuery(text: string): SearchQuery {
  const amounts: Amount[] = [];
  const rest = clean(text).replace(AMOUNT, (_, value: string, unit: string) => {
    amounts.push({ value: Number(value), unit });
    return " ";
  });
  return { words: wordsOf(rest), amounts };
}

interface ProductIndex {
  title: Index;
  flavours: Index[];
}

const INDEXES = new WeakMap<Product, ProductIndex>();

function indexOfProduct(product: Product): ProductIndex {
  const known = INDEXES.get(product);
  if (known) return known;
  const { brand, name, titleWords, form, category, packSize, flavours } = product;
  const initials = clean(brand ?? "").split(" ");
  const title = [
    brand,
    name,
    initials.length > 1 && initials.map((word) => word[0]).join(""),
    titleWords,
    form && FORM_WORDS[form],
    category && CATEGORY_WORDS[category],
    packSize && `${packSize.amount}`,
  ];
  const index = {
    title: indexOf(title.filter(Boolean).join(" ")),
    flavours: flavours.map(indexOf),
  };
  INDEXES.set(product, index);
  return index;
}

/**
 * How many of a query's words and sizes a product has, in its brand, name,
 * form, pack size or one of its flavours. Words of two flavours do not add up.
 */
function countFound(
  product: Product,
  { words, amounts }: SearchQuery,
  allowTypos: boolean,
): number {
  const { title, flavours } = indexOfProduct(product);
  const missing = words.filter((word) => !hasWord(title, word, allowTypos));
  const inFlavour = flavours.map(
    (flavour) => missing.filter((word) => hasWord(flavour, word, allowTypos)).length,
  );
  const sizes = amounts.filter(
    (amount) =>
      isSize(product.packSize, amount) || title.words.has(`${amount.value}${amount.unit}`),
  );
  return words.length - missing.length + Math.max(0, ...inFlavour) + sizes.length;
}

/** Whether a product has every word and size of a query. */
export function matchesQuery(product: Product, query: SearchQuery, allowTypos = false): boolean {
  return countFound(product, query, allowTypos) === query.words.length + query.amounts.length;
}

/**
 * The product at the price of the flavours a query names, ex. "critical whey
 * vanilla", or as it is when the query names none. A word its title has says
 * nothing about the flavour.
 */
function inSearchedFlavours(
  product: Product,
  { words }: SearchQuery,
  allowTypos: boolean,
): Product {
  const { title, flavours } = indexOfProduct(product);
  const missing = words.filter((word) => !hasWord(title, word, allowTypos));
  const counts = flavours.map(
    (flavour) => missing.filter((word) => hasWord(flavour, word, allowTypos)).length,
  );
  const most = Math.max(0, ...counts);
  if (most === 0) return product;
  return inFlavours(
    product,
    product.flavours.filter((_, index) => counts[index] === most),
  );
}

const TEXTS = new Map<string, Index>();

/** Whether a line of text, ex. a bundle's title, has a word. */
export function textHasWord(text: string, word: string): boolean {
  const index = TEXTS.get(text) ?? indexOf(text);
  TEXTS.set(text, index);
  return hasWord(index, word, false);
}

/** What a search found. */
export interface SearchResult {
  /** Each at the price of the flavour searched for, when the search names one. */
  products: Product[];
  /** False when no product has every word, so these are the ones that come closest. */
  isExact: boolean;
}

/** The share of a query's words a product needs to count as close. */
const CLOSE = 0.6;

/** A query with each two neighbouring words as one in turn, so "my protein" finds MyProtein. */
function joinedQueries(query: SearchQuery): SearchQuery[] {
  return query.words.slice(1).map((word, index) => ({
    ...query,
    words: query.words.toSpliced(index, 2, query.words[index] + word),
  }));
}

/**
 * The products that have every word of a search. When there are none, two words
 * are tried as one, and then a last word of one or two letters is taken as not
 * typed out yet and left out. Then a typing slip is let through, and then the
 * products with the most of the words are taken, as long as they have more than
 * half.
 */
export function searchProducts(products: Product[], text: string): SearchResult {
  const query = parseQuery(text);
  const matches = (wanted: SearchQuery): Product[] =>
    products
      .filter((product) => matchesQuery(product, wanted))
      .map((product) => inSearchedFlavours(product, wanted, false));
  const exact = matches(query);
  if (exact.length > 0) return { products: exact, isExact: true };
  for (const joined of joinedQueries(query)) {
    const written = matches(joined);
    if (written.length > 0) return { products: written, isExact: true };
  }
  if (query.words.length > 1 && (query.words.at(-1) ?? "").length <= 2) {
    const typedOut = matches({ ...query, words: query.words.slice(0, -1) });
    if (typedOut.length > 0) return { products: typedOut, isExact: true };
  }
  const wanted = query.words.length + query.amounts.length;
  const counts = products.map((product) => countFound(product, query, true));
  const most = counts.reduce((highest, count) => Math.max(highest, count), 0);
  if (most < wanted * CLOSE) return { products: [], isExact: true };
  return {
    products: products
      .filter((_, index) => counts[index] === most)
      .map((product) => inSearchedFlavours(product, query, true)),
    isExact: false,
  };
}

/** The share of the found products one category needs to be worth offering on its own. */
const MAIN_SHARE = 0.7;

/** The category most of the found products are in, ex. creatine for "creatine". Null when they are spread out. */
export function mainCategory(products: Product[]): CategoryId | null {
  const counts = new Map<CategoryId, number>();
  for (const { category } of products) {
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const [main] = [...counts].sort(([, a], [, b]) => b - a);
  return main && main[1] >= products.length * MAIN_SHARE ? main[0] : null;
}

/**
 * The words of the shops' titles that a product's brand, name and flavours do
 * not have, ex. "isolate" for ISO XP, so a shop's own title finds the product.
 */
export function titleWordsOf(titles: string[], shown: (string | null)[]): string {
  const known = indexOf(shown.filter(Boolean).join(" "));
  const words = new Set(titles.flatMap((title) => wordsOf(clean(title))));
  return [...words]
    .filter((word) => word.length > 2 && !/\d/.test(word) && !known.text.includes(word))
    .join(" ");
}
