const WEIGHT_OR_VOLUME = String.raw`\d+(?:[.,]\d+)?\s*(?:kg|g|grams?|ml|l|lbs?)`;
const ITEMS = String.raw`\d+\s*(?:veg(?:e|an|gie|etarian)?\s*)?(?:capsules?|caps|v-?caps|tablets?|tabs|soft\s?gels?|gummies|lozenges|chewables?)`;
/** A size and nothing else. Doses, servings and "18g Protein" do not match. */
const BARE_SIZE = new RegExp(`^(?:${WEIGHT_OR_VOLUME}|${ITEMS})$`, "i");
const SIZE = new RegExp(`(?:${WEIGHT_OR_VOLUME}|${ITEMS})(?![\\w-])`, "i");
/** A size labelled as the pack's own, ex. "Packaging: 90 capsules". A serving size is not one. */
const LABELLED_SIZE = new RegExp(
  `(?<!serving )\\b(?:packaging|size|content)\\s*:\\s*((?:${WEIGHT_OR_VOLUME}|${ITEMS}))(?![\\w-])`,
  "i",
);
const CONTAINER = String.raw`(?:bottle|tub|jar|pack|package|container|bag|pouch)`;
/** A size said of the container in running text, ex. "one 390g tub" or "120 capsules per bottle". */
const CONTAINER_SIZES = [
  new RegExp(`\\b(${WEIGHT_OR_VOLUME})\\s+${CONTAINER}s?\\b`, "gi"),
  new RegExp(`\\b(${ITEMS})\\s+(?:per|in (?:each|one|every))\\s+${CONTAINER}\\b`, "gi"),
  new RegExp(`\\b${CONTAINER} contains\\s+(${ITEMS})(?![\\w-])`, "gi"),
];
/** What shops put between the facts of a spec line, ex. "300g | 30 Servings". */
const SPEC_SEPARATOR = /\s*[|•·]\s*/;
const LINE_BREAK = /<(?:br|\/p|\/li|\/h\d|\/div|\/tr|\/td)[^>]*>/gi;
/** Spec lines sit at the top of a description. Further down, sizes are doses and recipes. */
const SPEC_LINES = 10;
/** Only the opening lines repeat the product's name with its size. */
const HEADING_LINES = 3;

function toLines(html: string): string[] {
  return html
    .replace(LINE_BREAK, "\n")
    .replace(/<[^>]+>|&nbsp;|&#160;/g, " ")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** The size in a heading that repeats the title, ex. "Collagen Peptides 300g", or stands alone. */
function headingSize(line: string, titleWords: Set<string>): string | null {
  const match = SIZE.exec(line);
  if (!match) return null;
  const before = toWords(line.slice(0, match.index));
  const after = toWords(line.slice(match.index + match[0].length));
  const repeatsTitle = before.length > 0 && before.every((word) => titleWords.has(word));
  const standsAlone = before.length === 0 && after.length <= 1;
  return repeatsTitle || standsAlone ? match[0] : null;
}

/** The one size a text gives its container. Null when it gives none, or two that differ. */
function containerSize(text: string): string | null {
  const sizes = CONTAINER_SIZES.flatMap((pattern) =>
    [...text.matchAll(pattern)].map((match) => match[1] ?? ""),
  );
  const distinct = new Set(sizes.map((size) => size.toLowerCase().replace(/\s+/g, "")));
  return distinct.size === 1 ? (sizes[0] ?? null) : null;
}

/** The heading of a nutrition table with one column per 100 ml and one per item, ex. "100 ml | 25 ml". */
const PER_ITEM_HEADING = /\b100 ?ml\s+(\d+ ?ml)\b/i;

/**
 * The volume of one item, ex. "25 ml", for a liquid sold as a "monodose": a
 * vial drunk whole, so the serving its nutrition table states is the item.
 */
export function monodoseSize(description: string | null | undefined): string | null {
  if (!description || !/\bmonodose\b/i.test(description)) return null;
  return PER_ITEM_HEADING.exec(toLines(description).join(" "))?.[1] ?? null;
}

/**
 * The pack sizes a description states as plain facts, joined into one text for
 * the pack-size parser, ex. "90 TABLETS 97G" from "90 TABLETS | 97G | 90 SERVINGS".
 * Only spec lines and headings near the top are read, since the rest of a
 * description is full of doses, serving sizes and mixing instructions. When
 * those state nothing, a size the description labels as the pack's is taken,
 * then the one size it gives the tub, jar or bottle.
 */
export function specSizes(description: string | null | undefined, title: string): string | null {
  if (!description) return null;
  const titleWords = new Set(toWords(title));
  const lines = toLines(description);
  const sizes = lines.slice(0, SPEC_LINES).flatMap((line, index) => {
    const facts = line.split(SPEC_SEPARATOR).filter(Boolean);
    if (facts.length > 1) return facts.filter((fact) => BARE_SIZE.test(fact.trim()));
    return index < HEADING_LINES ? (headingSize(line, titleWords) ?? []) : [];
  });
  if (sizes.length > 0) return sizes.join(" ");
  const text = lines.join("\n");
  return LABELLED_SIZE.exec(text)?.[1] ?? containerSize(text);
}
