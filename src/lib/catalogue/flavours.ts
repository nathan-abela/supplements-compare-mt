/** Words shops write in more than one way, ex. "Choco Hazelnut" and "Chocolate Hazelnut". */
const SAME_WORDS: Record<string, string> = {
  choc: "chocolate",
  choco: "chocolate",
  creme: "cream",
  unflavored: "unflavoured",
};

const MISSPELT_WORDS: Record<string, string> = {
  blackcurrent: "blackcurrant",
  bluberry: "blueberry",
  cacoa: "cacao",
  cinammon: "cinnamon",
  forrest: "forest",
  hazulnut: "hazelnut",
  pistacchio: "pistachio",
  pistaccio: "pistachio",
};

const FILLER_WORDS = new Set(["and", "n", "flavour", "flavoured", "filling"]);

/** What a shop adds that does not change the taste. "(Caffeine Free)" does, so it stays. */
const FILLER_BRACKETS = /\((?:new|informed sport tested)\)/gi;

/**
 * Flavours that shops name differently from the pack, by product without its
 * size: the name on the pack, then what shops call it. A name goes in only when
 * the pack in the shop's picture says so. A brand often has two chocolates, so
 * a plain "Chocolate" is not a guess to make.
 */
const PACK_FLAVOURS: Record<string, Record<string, string[]>> = {
  "7nutrition-vegan-protein": {
    "Salted Almond": ["Almond"],
    "Vanilla Cream": ["Vanilla"],
  },
  "7nutrition-natural-peanut-butter": {
    Crunchy: ["Natural Crunchy"],
    Smooth: ["Natural Smooth"],
  },
  "applied-nutrition-abe-energy-drink": {
    "Grape Soda": ["American Grape Soda"],
    Mixed: ["Mix"],
    "Orange Burst": ["Orange"],
    "Slush Puppie Red & Blue Mix": ["Slush Puppie", "Slush Puppie Red Blue"],
    "Slush Puppie Twisted Citrus": ["Slush Puppie Citrus"],
  },
  "applied-nutrition-abe-preworkout": {
    "Bubblegum Crush": ["Bubblegum"],
    "Slush Puppie Red & Blue Mix": ["Slush Puppie", "Slush Puppie Red Blue"],
  },
  "applied-nutrition-abe-preworkout-gel": { "Tropical Vibes": ["Tropical"] },
  "applied-nutrition-abe-pump": {
    "Slush Puppie Red & Blue Mix": ["Slush Puppie", "Slush Puppie Red Blue"],
  },
  "applied-nutrition-abe-shot": { "Swizzels Drumstick": ["Drumstick", "Swizzles Drumstick"] },
  "applied-nutrition-amino-fuel-eaas": { "Millions Cola Blast": ["Cola Blast"] },
  "applied-nutrition-beef-xp": { "Orange & Mango": ["Orange Mango Juicy"] },
  "applied-nutrition-body-fuel-electrolyte-vitamin-water": { "Icy Blue Raz": ["Blue Raz"] },
  "applied-nutrition-creatine-gummies-300mg": { "Cola Blast": ["Cola"] },
  "applied-nutrition-critical-whey": {
    "Chiquita Banana Strawberry Smoothie": [
      "Chiquita Strawberry Banana",
      "Chiquita Strawberry Banana Milkshake",
    ],
    "Chocolate Hazelnut": ["Chocolate Hazelnut (Choco Bueno)"],
    "Chocolate Milkshake": ["Chocolate"],
    "Strawberry Milkshake": ["Strawberry"],
    "Vanilla Ice Cream": ["Vanilla"],
  },
  "applied-nutrition-diet-whey": {
    "Chocolate Dessert": ["Chocolate"],
    "Strawberry Milkshake": ["Strawberry"],
    "Vanilla Ice Cream": ["Vanilla"],
  },
  "applied-nutrition-endurance-elite-energy-gel": { "Orange Burst": ["Orange"] },
  "applied-nutrition-endurance-energy-hydration": { "Orange Burst": ["Orange"] },
  "applied-nutrition-essential-protein": {
    "Strawberry Milkshake": ["Strawberry"],
    "Vanilla Ice Cream": ["Vanilla"],
  },
  "applied-nutrition-hydration-electrolyte": { "Strawberry & Raspberry": ["Strawberry"] },
  "applied-nutrition-iso-xp": {
    "Chocolate Dessert": ["Chocolate"],
    "Chocolate Hazelnut": ["Chocolate Hazelnut (Choco Bueno)"],
  },
  "applied-nutrition-liquid-l-carnitine-3000": { "Slush Puppie Blue Raspberry": ["Slush"] },
  "applied-nutrition-magnesium-effervescent-tablets": { Lemon: ["Lemon & Lime"] },
  "applied-nutrition-micellar-casein-protein": {
    "Chocolate Cream": ["Chocolate"],
    "Strawberry Cream": ["Strawberry"],
    "Vanilla Cream": ["Vanilla"],
  },
  "applied-nutrition-protein": {
    "Choco Hazelnut": ["Cookie Dough Chocolate Hazelnut"],
    "White Chocolate Pistachio": ["Pistachio"],
  },
  "applied-nutrition-pump-3g-preworkout": { "Rainbow Unicorn": ["Rainbow"] },
  "applied-nutrition-shred-x": { "Sour Gummy Bear": ["Sour Gummy"] },
  "applied-nutrition-tri-magnesium": { "Lemon & Lime": ["Lemon"] },
  "bodyattack-low-in-sugar-cookies": {
    Almond: ["Almond Cookies"],
    "Chocolate Chip": ["Chocolate Chip Cookies"],
    Coconut: ["Coconut Cookies"],
    Hazelnut: ["Hazelnut Cookies"],
    "Peanut Chocolate": ["Peanut Chocolate Cookies"],
  },
  "bodyattack-protein-coffee": { "Coffee Latte": ["Latte"] },
  "ghost-legend-preworkout": {
    "Warheads Sour Watermelon": ["Sour Watermelon"],
    "Welch's Grape": ["Grape"],
  },
  "leap-nutrition-diet-f": { "Vanilla Cream": ["Vanilla"] },
  "leap-nutrition-pea-protein": { "Vanilla Cream": ["Vanilla"] },
  "leap-nutrition-whey-ahead": { "Chocolate Heaven": ["Chocolate"] },
  "nanosupps-protein-chips": { "Sour Cream & Onion": ["Sour Cream"] },
  "nanosupps-whey-protein": {
    "Chocolate Milkshake": ["Chocolate"],
    "Vanilla Milkshake": ["Vanilla"],
  },
  "nutrend-delicious-bar": {
    "Double Pistachio": ["Double Pistachio in Milk Chocolate"],
    "Dubai Chocolate": ["Dubai Chocolate in Milk Chocolate"],
    "Peanut Butter Caramel": ["Caramel", "Peanut Butter & Caramel in Milk Chocolate"],
    "Vanilla Caramel": ["Vanilla & Caramel in Milk Chocolate"],
  },
  "nutrend-micellar-casein": { "Chocolate & Cacao": ["Chocolate"] },
  "nutrend-n1-preworkout": { "Red Orange": ["Orange"] },
  "nutrend-voltage-energy-bar": { "Dark Chocolate": ["Dark Chocolate with Caffeine"] },
  "olimp-r-weiler-shot": { "Orange Juice": ["Orange"] },
  "qnt-creatine-sparkling-water": {
    "Orange Pulse": ["Orange"],
    "Raspberry Lingonberry": ["Raspberry"],
  },
  "qnt-kick-drink": { "Lemon & Lime": ["Lemon"] },
  "qnt-l-carnitine-drink": { "Cranberry Lemon": ["Cranberry"], "Lemon & Lime": ["Lime"] },
  "qnt-liife-protein-water": { "Blood Orange & Ginseng": ["Orange Ginseng"] },
  "qnt-liife-skinny-protein": { "Belgian Chocolate": ["Chocolate"] },
  "qnt-metapure": { "Belgian Chocolate": ["Chocolate"] },
  "qnt-milkii-protein-bar": { "Coconut Flakes": ["Chocolate & Coconut Flakes"] },
  "qnt-prime-whey": { "Belgian Chocolate Brownie": ["Belgian Chocolate"] },
  "qnt-protein-joy": { "Crunchy Vanilla Ice Cream": ["Crunchy Vanilla Ice"] },
  "qnt-vegan-protein": { "Red Fruits Party": ["Red Fruits"] },
  "smarter-snacks-protein-pancake": {
    "Red Velvet White Chocolate Cream": ["Red Velvet White Chocolate"],
  },
  "smarter-snacks-protein-waffle": { Tiramisu: ["Tiramisu Cream Filling"] },
};

function wordsOf(name: string): string[] {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/['’‘]n['’‘]/g, " ")
    .replace(/[\u0300-\u036f'’‘]/g, "")
    .replace(FILLER_BRACKETS, " ")
    .replace(/\bmilk shake/g, "milkshake")
    .replace(/\bpassion fruit/g, "passionfruit")
    .replace(/\bbubble gum/g, "bubblegum")
    .replace(/\bice[\s-]?cream/g, "icecream")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && !FILLER_WORDS.has(word));
}

function singular(word: string): string {
  return word.length > 3 && !word.endsWith("ss") ? word.replace(/s$/, "") : word;
}

/** What the spellings of one flavour share, whatever the order of its words. */
function spellingKey(name: string): string {
  return wordsOf(name)
    .map((word) => singular(MISSPELT_WORDS[word] ?? SAME_WORDS[word] ?? word))
    .sort()
    .join(" ");
}

/** Per product, the pack's name for a flavour by the spelling key of every name shops give it. */
const PACK_NAMES = Object.entries(PACK_FLAVOURS).map(([product, flavours]) => ({
  product,
  names: new Map(
    Object.entries(flavours).flatMap(([onPack, others]) =>
      [onPack, ...others].map((name) => [spellingKey(name), onPack] as const),
    ),
  ),
}));

/** @param productKey ends in the pack size, ex. "applied-nutrition-diet-whey-1-8kg" */
function packName(name: string, productKey: string): string | undefined {
  return PACK_NAMES.find(
    ({ product }) =>
      productKey.startsWith(product) && /^(?:$|-\d)/.test(productKey.slice(product.length)),
  )?.names.get(spellingKey(name));
}

/**
 * The same for every name shops give one flavour of a product, ex. "Chocolate"
 * and "Choco Dessert" of a tub that reads "Chocolate Dessert".
 */
export function flavourKey(name: string, productKey: string): string {
  return spellingKey(packName(name, productKey) ?? name);
}

/** Whether a name is written in full, without misspelt, shortened or filler words. */
function isWrittenInFull(name: string): boolean {
  return (
    name.replace(FILLER_BRACKETS, "") === name &&
    !/\bflavour/i.test(name) &&
    wordsOf(name).every((word) => !(word in MISSPELT_WORDS) && !(word in SAME_WORDS))
  );
}

/**
 * How to write a flavour that listings spell in several ways: as the pack does
 * when that is known. Otherwise one written in full comes first, then one with
 * "&", since a flavour read from a title has lost it, then the most used.
 */
export function flavourName(written: string[], productKey: string): string {
  const onPack = packName(written[0], productKey);
  if (onPack) return onPack;
  const uses = Map.groupBy(written, (name) => name);
  const rank = (name: string): number =>
    (isWrittenInFull(name) ? written.length * 2 : 0) +
    (name.includes("&") ? written.length : 0) +
    (uses.get(name)?.length ?? 0);
  return [...uses.keys()].sort(
    (a, b) => rank(b) - rank(a) || b.length - a.length || a.localeCompare(b),
  )[0];
}
