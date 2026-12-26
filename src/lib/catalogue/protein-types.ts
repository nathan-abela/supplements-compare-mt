/** What a protein is made from, in the order the filter lists them. "other" is also for a protein whose shops do not say. */
export const PROTEIN_TYPES = [
  { id: "whey", label: "Whey" },
  { id: "isolate", label: "Isolate" },
  { id: "clear", label: "Clear protein" },
  { id: "plant", label: "Plant" },
  { id: "casein", label: "Casein" },
  { id: "other", label: "Other" },
] as const;

export type ProteinType = (typeof PROTEIN_TYPES)[number]["id"];

export const PROTEIN_TYPE_IDS = PROTEIN_TYPES.map(({ id }) => id);

/**
 * The words that give a type away, checked in order: a soy isolate is a plant
 * protein, some beef is sold as "clear protein isolate", and a clear whey
 * isolate is a juice and not a milkshake. A whey with some isolate in it only
 * counts as an isolate when it is sold under that word.
 */
const TYPE_WORDS: [pattern: RegExp, type: ProteinType][] = [
  [/\bvegan\b|\bvege\b|\bplant\b|\bpea\b|\bsoy|\bsoja|\bhemp\b|\bpumpkin seed\b|\bchia\b/, "plant"],
  [/beef|\beggs?\b|\bgoat\b|\bmeal replac|\bmrp\b/, "other"],
  [/\bclear\b/, "clear"],
  [/\bisolate\b|\biso\b|\bhydro(?:lys|\b)|\bcfm\b/, "isolate"],
  [/\bcasein\b/, "casein"],
  [/whey|\bwpc\b/, "whey"],
];

function typeIn(text: string): ProteinType | null {
  const words = text.toLowerCase().replace(/[^a-z0-9]+/g, " ");
  return TYPE_WORDS.find(([pattern]) => pattern.test(words))?.[1] ?? null;
}

/**
 * The type a protein's name gives, or else the one most of its titles give.
 *
 * @param titles the titles of every pack size at every shop, so a tub and its
 *   bigger tub get the same type
 */
export function proteinTypeOf(name: string, titles: string[]): ProteinType {
  const named = typeIn(name);
  if (named) return named;
  const counts = new Map<ProteinType, number>();
  for (const title of titles) {
    const type = typeIn(title);
    if (type) counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return [...counts].sort(([, a], [, b]) => b - a)[0]?.[0] ?? "other";
}
