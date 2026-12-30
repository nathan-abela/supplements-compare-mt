import type { Form, PackSize, PackSizeFlag, UnitFamily } from "./units.ts";

/** A pack size read from text, with the doubts about it. */
export interface ParsedPackSize {
  size: PackSize;
  flags: PackSizeFlag[];
  /** Set when the text names the form, ex. "90 softgels". */
  detectedForm?: Form;
}

interface Measure {
  value: number;
  unit: "g" | "ml";
}

interface Multipack {
  count: number;
  each: Measure;
}

interface WeightCandidate {
  grams: number;
  isNutrient: boolean;
}

const GRAMS_PER_UNIT: Record<string, number> = {
  kg: 1000,
  kgs: 1000,
  kilo: 1000,
  kilos: 1000,
  g: 1,
  gr: 1,
  grms: 1,
  gm: 1,
  gms: 1,
  gram: 1,
  grams: 1,
  lb: 453.592,
  lbs: 453.592,
  oz: 28.3495,
};

const ML_PER_UNIT: Record<string, number> = {
  ml: 1,
  cl: 10,
  l: 1000,
  ltr: 1000,
  lit: 1000,
  litre: 1000,
  litres: 1000,
  liter: 1000,
  liters: 1000,
};

const COUNT_NOUN_FORMS: [RegExp, Form][] = [
  [/^(?:soft|gel)/, "softgels"],
  [/^gumm/, "gummies"],
  [/^(?:tab|tbl|chew|lozenge|pill)/, "tablets"],
  [/^(?:cap|vcap)/, "capsules"],
];

/** Plausible pack sizes per family. Anything outside is flagged, not dropped. */
const RANGES: Record<UnitFamily, [min: number, max: number]> = {
  weight: [20, 25_000],
  count: [10, 1000],
  bars: [1, 100],
  drinks: [1, 100],
  volume: [5, 5000],
};

const NUMBER = String.raw`(\d+(?:\.\d+)?)`;
/** Keeps a number from matching in the middle of a word or a decimal. */
const START = String.raw`(?<![\w.])`;
const END = String.raw`(?![\w-])`;
const WEIGHT_UNIT = "(kilos?|kgs?|grams?|grms|gms?|gr|g|lbs?|oz)";
const VOLUME_UNIT = "(litres?|liters?|ltr|lit|ml|cl|l)";
const MEASURE_UNIT = "(kilos?|kgs?|grams?|grms|gms?|gr|g|litres?|liters?|ltr|lit|ml|cl|l)";
/** The dose of each item, written as a multiplier, ex. the "x 50 mg" of "100 tabs x 50 mg". */
const DOSE_MULTIPLIER = /\bx\s?\d+(?:[.,]\d+)?\s?(?:mg|mcg|iu)\b/g;
/** Before a kilo or a litre, a comma and three digits is a decimal, ex. "1,815 kg", not a thousand. */
const DECIMAL_COMMA = /(\d),(\d{3})(?=\s*(?:kilos?|kgs?|litres?|liters?|ltr|lit|l)(?![a-z]))/g;
/** A size typed straight onto the previous word, ex. "Vanilla6Kg". */
const GLUED_MEASURE = new RegExp(`([a-z])(?=\\d+(?:\\.\\d+)?\\s*${MEASURE_UNIT}${END})`, "g");

const MULTIPACK = new RegExp(`${START}(\\d+)\\s*x\\s*${NUMBER}\\s*${MEASURE_UNIT}${END}`, "g");
const MULTIPACK_REVERSED = new RegExp(
  `${START}${NUMBER}\\s*${MEASURE_UNIT}\\)?\\s*x\\s*(\\d+)${END}`,
  "g",
);
const COUNT_NOUN =
  "(capsules?|caps?|v-?caps?|tablets?|tabs?|tbl|soft\\s?gels?|gel\\s?caps?|gummies|gummy|chewables?|chews|lozenges?|pills?)";
/** A count, also when written as a multiplier, ex. "x90 caps". In "3 x 60 caps" the 3 stays a multiplier. */
const COUNT = new RegExp(
  `(?<![\\w.-])(?:(?<!\\d\\s?)x\\s?)?(\\d+)\\s*(?:(?:veg(?:e|gie|an|etarian|etable)?\\.?|chewing|chewable)\\s*)?${COUNT_NOUN}${END}`,
  "g",
);
/** The count written after the noun, ex. "Tablets 60s". */
const COUNT_AFTER_NOUN = new RegExp(`\\b${COUNT_NOUN}\\s+(?:(\\d+)s|x\\s?(\\d+))${END}`, "g");
/**
 * A count without a noun, ex. "(90s)" or a title's last word "90s". Anywhere
 * else it may be a time or a decade, and after "over" it is an age.
 */
export const BARE_COUNT =
  /(?<=\(\s*)(\d{2,3})s(?=\s*\))|(?<![\w.]|\b(?:over|the)\s+)(\d{2,3})s(?=\s*$)/g;
/** Forms that are never sold by a bare count, ex. a powder's "30s" is not 30 capsules. */
const NOT_COUNTED: ReadonlySet<Form> = new Set(["powder", "bar", "drink", "liquid", "other"]);
const PACK_OF = new RegExp(`(?:box|pack|case|tray)\\s+of\\s+(\\d+)${END}`, "g");
const PACK_COUNT = new RegExp(
  `${START}(\\d{1,3})\\s*-?\\s*(?:bars?|cans?|bottles?|shots?|ampoules?|vials?|packs?|pk)${END}`,
  "g",
);
const VOLUME = new RegExp(`${START}${NUMBER}\\s*${VOLUME_UNIT}${END}`, "g");
const WEIGHT = new RegExp(
  `${START}${NUMBER}\\s*${WEIGHT_UNIT}${END}(\\s*(?:of\\s+)?(?:protein|carbs?|sugars?|fat|fibre|fiber|bcaas?|eaas?|caffeine|collagen|per\\b|/\\s*serving))?`,
  "g",
);
/** A multiplier with no unit, ex. "x2" or "30x". */
const BARE_MULTIPLIER = new RegExp(
  `${START}x\\s?(\\d{1,2})(?![\\w.])|${START}(\\d{1,2})\\s?x(?![\\w.])`,
  "g",
);

const BAR_WORD = /\bbars?\b/;
const DRINK_WORD = /\b(?:cans?|bottles?|rtd|drinks?|shots?|waters?|kombucha|tea)\b/;
const GEL_WORD = /\bgels?\b/;
/** A tub with extra in it, ex. "900+100 gr" or "500g + 250 g FREE". Only at the end, since elsewhere it is a gift. */
const WITH_EXTRA = /(?<![\w.])(\d+)\s*(?:gr?)?\s*\+\s*(\d+)\s*gr?(?:\s*(?:free|extra))?\s*$/;
/** Product names that look like a size, ex. Applied Nutrition's "Pump 3G". */
const NAMES_LIKE_SIZES = /\bpump 3g\b/g;
/** A weight followed by a nutrient word is a serving fact up to this size, ex. "35g protein". */
const NUTRIENT_MAX_GRAMS = 100;

/**
 * What a title says a product sold by the item is. A volume counts as a drink
 * word, ex. "Collagen Vibe 330ml", except on a gel. Only for a product known
 * to be sold by the item, since a tub of powder can state a volume too.
 */
export function itemFormOf(text: string): Extract<Form, "bar" | "drink"> | null {
  const normalised = normalise(text);
  if (BAR_WORD.test(normalised)) return "bar";
  if (GEL_WORD.test(normalised)) return null;
  VOLUME.lastIndex = 0;
  return DRINK_WORD.test(normalised) || VOLUME.test(normalised) ? "drink" : null;
}

/** Lower-cases the text and evens out the ways shops write numbers and multipliers. */
function normalise(text: string): string {
  return text
    .toLowerCase()
    .replaceAll("×", "x")
    .replace(/\s*\*\s*(?=\d)/g, " x")
    .replace(/\bg\.\s?c\.?(?![a-z])/g, " softgels")
    .replace(DOSE_MULTIPLIER, " ")
    .replace(DECIMAL_COMMA, "$1.$2")
    .replace(/(\d),(\d{3})(?!\d)/g, "$1$2")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(GLUED_MEASURE, "$1 ")
    .replace(WITH_EXTRA, (_, tub: string, extra: string) => `${Number(tub) + Number(extra)}g`)
    .replace(NAMES_LIKE_SIZES, (name) => " ".repeat(name.length));
}

function toMeasure(value: number, unit: string): Measure {
  const mlPerUnit = ML_PER_UNIT[unit];
  if (mlPerUnit !== undefined) return { value: Math.round(value * mlPerUnit), unit: "ml" };
  return { value: Math.round(value * (GRAMS_PER_UNIT[unit] ?? 1)), unit: "g" };
}

function formOfCountNoun(noun: string): Form {
  const compact = noun.replace(/[\s-]/g, "");
  return COUNT_NOUN_FORMS.find(([pattern]) => pattern.test(compact))?.[1] ?? "capsules";
}

function largest(values: number[]): number {
  return Math.max(...values);
}

/** How far two sizes may differ and still be one size in two units, ex. "2.2lbs (1kg)". */
const SAME_SIZE_RATIO = 1.02;

/** Whether the text states sizes too far apart to be one size written twice. */
function isAmbiguous(values: number[]): boolean {
  return Math.max(...values) > Math.min(...values) * SAME_SIZE_RATIO;
}

/** Forms that can be a liquid sold by the bottle. A powder that states a volume is saying what it makes. */
function canBeLiquid(form: Form | null | undefined): boolean {
  return !form || form === "liquid" || form === "other";
}

/**
 * Reads a pack size out of a product or variant title. Dosages (mg, IU) and
 * serving counts are ignored. Returns null when the text holds no usable size.
 *
 * @param allowVolume Also reads a volume as the size of a liquid, ex. "500ml",
 *   when the text states no weight or count. Off by default, since a shaker and
 *   a serving state a volume too.
 */
export function parsePackSize(
  text: string,
  form?: Form | null,
  allowVolume = false,
): ParsedPackSize | null {
  let rest = normalise(text);
  const flags = new Set<PackSizeFlag>();

  const take = (pattern: RegExp, onMatch: (groups: (string | undefined)[]) => void): void => {
    rest = rest.replace(pattern, (match: string, ...args: unknown[]) => {
      onMatch([match, ...args.slice(0, -2)] as (string | undefined)[]);
      return " ".repeat(match.length);
    });
  };

  const multipacks: Multipack[] = [];
  take(MULTIPACK, ([, count, value, unit]) => {
    multipacks.push({ count: Number(count), each: toMeasure(Number(value), unit ?? "g") });
  });
  take(MULTIPACK_REVERSED, ([, value, unit, count]) => {
    multipacks.push({ count: Number(count), each: toMeasure(Number(value), unit ?? "g") });
  });

  const counts: number[] = [];
  let detectedForm: Form | undefined;
  take(COUNT_AFTER_NOUN, ([, noun, plural, multiplied]) => {
    const count = plural ?? multiplied;
    counts.push(Number(count));
    detectedForm ??= formOfCountNoun(noun ?? "");
  });
  take(COUNT, ([, count, noun]) => {
    counts.push(Number(count));
    detectedForm ??= formOfCountNoun(noun ?? "");
  });

  const packCounts: number[] = [];
  take(PACK_OF, ([, count]) => packCounts.push(Number(count)));
  take(PACK_COUNT, ([, count]) => packCounts.push(Number(count)));

  const volumes: number[] = [];
  take(VOLUME, ([, value, unit]) => volumes.push(toMeasure(Number(value), unit ?? "ml").value));

  const weights: WeightCandidate[] = [];
  take(WEIGHT, ([, value, unit, nutrientWord]) => {
    const grams = toMeasure(Number(value), unit ?? "g").value;
    if (grams === 0) return;
    weights.push({ grams, isNutrient: Boolean(nutrientWord) && grams <= NUTRIENT_MAX_GRAMS });
  });

  let bareMultiplier = 1;
  take(BARE_MULTIPLIER, ([, before, after]) => {
    bareMultiplier = Math.max(1, Number(before ?? after));
  });

  const realWeights = weights.filter((weight) => !weight.isNutrient).map((weight) => weight.grams);
  const packWeights = realWeights.length > 0 ? realWeights : weights.map((weight) => weight.grams);
  const gramMultipack = multipacks.find((pack) => pack.each.unit === "g");
  const mlMultipack = multipacks.find((pack) => pack.each.unit === "ml");
  const normalised = normalise(text);
  const isBar = form ? form === "bar" : BAR_WORD.test(normalised);
  const isDrink = form ? form === "drink" : DRINK_WORD.test(normalised) || Boolean(mlMultipack);

  const finish = (size: PackSize, multiplier = 1): ParsedPackSize => {
    const amount = size.amount * multiplier;
    if (multiplier > 1) flags.add("multiplier");
    const [min, max] = RANGES[size.family];
    if (amount < min || amount > max) flags.add("out-of-range");
    return { size: { ...size, amount }, flags: [...flags], detectedForm };
  };

  if (isBar) {
    if (gramMultipack) {
      return finish({ family: "bars", amount: gramMultipack.count, each: gramMultipack.each });
    }
    const each: Measure | undefined =
      packWeights.length > 0 ? { value: largest(packWeights), unit: "g" } : undefined;
    if (packCounts.length > 0) {
      return finish({ family: "bars", amount: largest(packCounts), each }, bareMultiplier);
    }
    if (each || bareMultiplier > 1) return finish({ family: "bars", amount: bareMultiplier, each });
    return null;
  }

  if (isDrink) {
    if (mlMultipack) {
      return finish({ family: "drinks", amount: mlMultipack.count, each: mlMultipack.each });
    }
    const each: Measure | undefined =
      volumes.length > 0 ? { value: largest(volumes), unit: "ml" } : undefined;
    if (packCounts.length > 0) {
      return finish({ family: "drinks", amount: largest(packCounts), each }, bareMultiplier);
    }
    if (each || bareMultiplier > 1) {
      return finish({ family: "drinks", amount: bareMultiplier, each });
    }
  }

  const multiplier = bareMultiplier * (packCounts.length > 0 ? largest(packCounts) : 1);
  const prefersWeight = form === "powder" && (packWeights.length > 0 || Boolean(gramMultipack));

  if (counts.length > 0 && !prefersWeight) {
    const [min, max] = RANGES.count;
    const plausible = counts.filter((count) => count >= min && count <= max);
    const candidates = plausible.length > 0 ? plausible : counts;
    if (isAmbiguous(candidates)) flags.add("ambiguous");
    return finish({ family: "count", amount: largest(candidates) }, multiplier);
  }

  if (gramMultipack) {
    return finish(
      {
        family: "weight",
        amount: gramMultipack.count * gramMultipack.each.value,
        each: gramMultipack.each,
      },
      multiplier,
    );
  }

  if (packWeights.length > 0) {
    if (isAmbiguous(packWeights) || realWeights.length === 0) flags.add("ambiguous");
    return finish({ family: "weight", amount: largest(packWeights) }, multiplier);
  }

  const bareCount = [...rest.matchAll(BARE_COUNT)].at(-1);
  const hasVolume = volumes.length > 0 || Boolean(mlMultipack);
  if (bareCount && !hasVolume && !(form && NOT_COUNTED.has(form))) {
    return finish({ family: "count", amount: Number(bareCount[1] ?? bareCount[2]) }, multiplier);
  }

  if (!allowVolume || !canBeLiquid(form)) return null;

  if (mlMultipack) {
    return finish(
      {
        family: "volume",
        amount: mlMultipack.count * mlMultipack.each.value,
        each: mlMultipack.each,
      },
      multiplier,
    );
  }

  if (volumes.length > 0) {
    if (isAmbiguous(volumes)) flags.add("ambiguous");
    const millilitres = largest(volumes);
    const each: Measure | undefined =
      multiplier > 1 ? { value: millilitres, unit: "ml" } : undefined;
    return finish({ family: "volume", amount: millilitres, each }, multiplier);
  }

  return null;
}
