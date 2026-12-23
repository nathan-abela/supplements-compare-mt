/**
 * Spellings brought into line before a title is split into words, so the same
 * product reads the same at every shop.
 */
export const REWRITES: [pattern: RegExp, replacement: string][] = [
  [/\bpre[ -]?workout\b/g, "preworkout"],
  [/\bpost[ -]?workout\b/g, "postworkout"],
  [/\bintra[ -]?workout\b/g, "intraworkout"],
  [/\bmulti[ -]?vitamins?\b/g, "multivitamin"],
  [/\bomega[ -]3\b/g, "omega3"],
  [/\b(?:vit|vitamins)\b/g, "vitamin"],
  [/\b([bdkq])[ -](\d{1,2})\b/g, "$1$2"],
  [/\bflavor/g, "flavour"],
  [/\bcookiesn\b/g, "cookies"],
  [/\bfrap+uc+ino\b/g, "frappuccino"],
  [/\bchoco?\b/g, "chocolate"],
  [/\bcookies? (?:and |n )?cr(?:ea|e)me?t?\b/g, "cookies cream"],
];

/** Words that say nothing about which product a listing is. */
export const NOISE = new Set([
  "all",
  "bcrs",
  "can",
  "cans",
  "date",
  "dated",
  "edition",
  "flavour",
  "flavoured",
  "flavours",
  "funky",
  "individual",
  "informed",
  "limited",
  "new",
  "offer",
  "powder",
  "rtd",
  "sale",
  "short",
  "single",
  "sport",
  "tested",
  "version",
]);

/**
 * Words that open a flavour or colour, ex. "chocolate" in "Chocolate Brownie".
 * Nouns that are also products, ex. "brownie" or "coffee", are left out and
 * only count after one of these.
 */
export const FLAVOUR_STARTERS = new Set(
  `almond apple banana banoffee bbq berries berry biscoff black blackcurrant blackcurrent blood
  blue blueberry bubble bubblegum bueno candy caramel cherry chiquita chocolate chocotella
  cinnamon citrus cloudy coconut cola cranberry creamy crunchy dark double dragonfruit exotic
  fizzy forest frappuccino fresh fruit fruits fruity fudge golden grape grapefruit green guava
  gummy hawaiian hazelnut hazulnut icy juicy kiwi lagoon lemon lemonade lime limeade mandarin
  mango maple matcha melon millions mint mixed mocha mojito natural nougat nutella orange oreo
  passion passionfruit peach peaches peanut pear pineapple pink pistaccio pistachio pomegranate
  punch rainbow raspberry raz razz red salted sherbet slush slushie smooth sour strawberries
  strawberry swizzles tigers tiramisu toffee triple tropical unflavoured vanilla vimberry
  watermelon white wild yellow`.split(/\s+/),
);

/** Words that carry on a flavour once it has started, ex. "cream" in "Vanilla Ice Cream". */
export const FLAVOUR_TAILS = new Set(
  `and batter bear biscuit blast bliss blondie bomb bombs brownie burst cake cheesecake chill
  chip chips coffee cookie cookies cream creme crisp crumble crunch crush custard delight
  dessert donut dough dream drumstick flakes gum heaven ice iced in jelly juice latte laces
  milk milkshake muffin n nut nuts paradise pie pudding puppie ripple rush shake smoothie soda
  splash squash sweets syrup tea twist twisted velvet vibes with yoghurt yogurt`.split(/\s+/),
);

/** Flavours made only of words that could not open one on their own. */
export const FLAVOUR_PHRASES = [
  "birthday cake",
  "cafe latte",
  "caffe latte",
  "carrot cake",
  "coffee latte",
  "cookie dough",
  "cookies cream",
  "ice cream",
  "ice tea",
  "iced coffee",
  "iced tea",
  "milk chocolate",
].map((phrase) => phrase.split(" "));

/** Product names whose words would otherwise be taken for a flavour. */
export const PROTECTED_PHRASES = [
  "apple cider",
  "black pepper",
  "black seed",
  "coconut oil",
  "coconut water",
  "egg white",
  "green coffee",
  "green tea",
  "hot chocolate",
  "peanut butter",
  "red rice",
  "white kidney",
].map((phrase) => phrase.split(" "));
