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
  [/\bhydrol[iy][sz]ed\b/g, "hydrolysed"],
  [/\bforrest\b/g, "forest"],
  [/\bcookiesn ?(?=cream\b)/g, "cookies "],
  [/\bcookiesn\b/g, "cookies"],
  [/\bbrust\b/g, "burst"],
  [/\bblu\b/g, "blue"],
  [/\br+a+s+p?b+er+y\b/g, "raspberry"],
  [/\bfrap+uc+ino\b/g, "frappuccino"],
  [/\bcap+uc+ino\b/g, "cappuccino"],
  [/\bchoc(?:o|cy)?\b/g, "chocolate"],
  [/\bcookies? (?:and |n )?cr(?:ea|e)me?t?\b/g, "cookies cream"],
];

/** Words that say nothing about which product a listing is. */
export const NOISE = new Set([
  "all",
  "bcrs",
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
  "zan",
]);

/**
 * Words that open a flavour or colour, ex. "chocolate" in "Chocolate Brownie".
 * Nouns that are also products, ex. "brownie" or "coffee", are left out and
 * only count after one of these.
 */
export const FLAVOUR_STARTERS = new Set(
  `almond apple baddy banana banoffee bbq belgian berries berry biscoff bitter black blackcurrant blackcurrent blood
  blue blueberry bubble bubblegum bueno candy cappuccino caramel cherry chiquita chocolate chocotella
  cinnamon citrus cloudy coconut cola cool cotton cranberry creamy crunchy cucumber dark double
  dragonfruit dubai exotic
  fizzy forest frappuccino french fresh frozen fruit fruits fruity fudge golden grape grapefruit
  green guava
  gummy hawaiian hazelnut hazulnut iced icy juicy kinder kiwi lagoon lemon lemonade lime limeade
  lotus mandarin
  mango maple matcha melon millions mint mixed mocha mojito natural nougat nutella orange oreo
  passion passionfruit peach peaches peanut pear pineapple pink pistaccio pistachio pomegranate
  punch rainbow raspberry raz razz red salted sherbet slush slushie smooth sour speculoos
  strawberries
  strawberry summer sweet swizzles tigers tiramisu toffee triple tropical unflavoured vanilla vimberry
  watermelon white wild yellow`.split(/\s+/),
);

/** Words that carry on a flavour once it has started, ex. "cream" in "Vanilla Ice Cream". */
export const FLAVOUR_TAILS = new Set(
  `and basil batter bear biscuit blast bliss blondie bomb bombs bottles brownie brownies burst
  cake cheesecake chill
  chip chips cloud coffee cookie cookies cooler cream creme crisp crumble crunch crush custard
  delight
  dessert donut dough dream drumstick filling fizz flakes float fusion gelato ginger ginseng gum
  heaven ice iced in jelly juice latte laces macaroon
  milk milkshake mix muffin n nut nuts paradise pie pudding puppie rich ring rings ripple rush
  sensation shake smoothie soda
  splash spread squash sweets syrup tea twist twisted velvet vibes with yoghurt yogurt`.split(
    /\s+/,
  ),
);

/** Flavours made only of words that could not open one on their own. */
export const FLAVOUR_PHRASES = [
  "birthday cake",
  "cafe latte",
  "caffe latte",
  "carrot cake",
  "chai latte",
  "coffee latte",
  "cookie dough",
  "cookies cream",
  "custard cream",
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
  "oats so creamy",
  "peanut butter",
  "red rice",
  "white kidney",
].map((phrase) => phrase.split(" "));
