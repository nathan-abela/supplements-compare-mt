/**
 * Product names that shops write differently, per brand slug: the name as
 * `identifyProduct` builds it, then the name it stands for. Add an entry when
 * the matching review lists two names that are one product.
 */
export const NAME_ALIASES: Record<string, Record<string, string>> = {
  "applied-nutrition": {
    "critical whey advanced protein": "critical whey",
    "critical whey protein": "critical whey",
    "essensial protein": "essential protein",
    "iso xp whey isolate": "iso xp",
    "iso xp whey protein isolate": "iso xp",
  },
  "leap-nutrition": {
    "cre ahead creatine": "cre ahead",
    "cre ahead creatine monohydrate": "cre ahead",
    "creahead creatine monohydrate": "cre ahead",
    "pea protein isolate": "pea protein",
  },
};
