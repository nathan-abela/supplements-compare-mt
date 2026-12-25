/** Supplement packs drawn as SVG for the share image. They carry no brand names or logos. */

interface Label {
  ground: string;
  ink: string;
  /** The product's name, one entry per line. */
  name: string[];
  nameSize: number;
  /** Baseline of the name's first line. */
  nameY: number;
  nameInk?: string;
  slanted?: boolean;
  /** Small line over the name. */
  over: string;
  overY: number;
  strip: { y: number; ground: string; ink: string; text: string };
  sizeInk?: string;
  /** Shapes under the text. */
  art?: string;
}

interface Tub extends Label {
  jar: string;
  cap: string;
  /** Half the cap's width. The jar is always 180 wide. */
  capRadius: number;
  /** Where the shoulder ends and the straight side begins. */
  shoulderY: number;
  /** Top and bottom edge of the wrapped label. */
  labelY: [number, number];
  height: number;
}

const CENTRE = 100;
const JAR_RADIUS = 90;
/** How far a line round a tub sags in the middle, as seen from slightly above. */
const SAG = 7;
const POUCH_HEIGHT = 264;

let ids = 0;
const nextId = (): string => `pack${ids++}`;

function arc(radius: number, y: number, sag: number): string {
  return `M${CENTRE - radius} ${y}Q${CENTRE} ${y + sag * 2} ${CENTRE + radius} ${y}`;
}

function band(top: number, bottom: number): string {
  return `${arc(JAR_RADIUS, top, SAG)}V${bottom}Q${CENTRE} ${bottom + SAG * 2} ${CENTRE - JAR_RADIUS} ${bottom}Z`;
}

/** Light falling on a round pack from the left. */
function shading(id: string, strength: number): string {
  const stops: [number, string, number][] = [
    [0, "#000", 0.5],
    [0.07, "#000", 0.2],
    [0.16, "#fff", 0.1],
    [0.24, "#fff", 0.3],
    [0.31, "#fff", 0.1],
    [0.45, "#fff", 0],
    [0.62, "#000", 0.04],
    [0.84, "#000", 0.34],
    [0.95, "#000", 0.46],
    [1, "#000", 0.3],
  ];
  return `<linearGradient id="${id}">${stops
    .map(
      ([offset, colour, opacity]) =>
        `<stop offset="${offset}" stop-color="${colour}" stop-opacity="${opacity * strength}" />`,
    )
    .join("")}</linearGradient>`;
}

interface Type {
  y: number;
  sag: number;
  size: number;
  ink: string;
  weight: number;
  stretch: number;
  spacing?: number;
  slanted?: boolean;
}

function type(text: string, style: Type): string {
  const id = nextId();
  const { y, sag, size, ink, weight, stretch, spacing = 0, slanted } = style;
  return `<path id="${id}" d="${arc(JAR_RADIUS, y, sag)}" fill="none" />
    <text font-size="${size}" font-weight="${weight}" fill="${ink}" letter-spacing="${spacing}" text-anchor="middle"
      style="font-stretch: ${stretch}%${slanted ? "; font-style: oblique 12deg" : ""}"
    ><textPath href="#${id}" startOffset="50%">${text}</textPath></text>`;
}

function labelText(label: Label, sag: number, sizeY: number): string {
  const { ink, name, nameSize, nameY, nameInk = ink, slanted, over, overY, strip } = label;
  return [
    type(over, { y: overY, sag, size: 10, ink, weight: 700, stretch: 100, spacing: 2 }),
    ...name.map((line, index) =>
      type(line, {
        y: nameY + index * nameSize * 0.78,
        sag,
        size: nameSize,
        ink: nameInk,
        weight: 900,
        stretch: 68,
        slanted,
      }),
    ),
    type(strip.text, {
      y: strip.y + 13,
      sag,
      size: 11,
      ink: strip.ink,
      weight: 700,
      stretch: 92,
      spacing: 1,
    }),
    type("1kg", {
      y: sizeY,
      sag,
      size: 21,
      ink: label.sizeInk ?? ink,
      weight: 800,
      stretch: 80,
    }),
  ].join("");
}

/** The cap's ridges, closer together towards its sides. */
function ridges(radius: number): string {
  const count = 41;
  return Array.from({ length: count }, (_, index) => {
    const angle = ((index * 2) / (count - 1) - 1) * 1.45;
    const x = CENTRE + radius * Math.sin(angle);
    const facing = Math.cos(angle);
    const sag = 6 * facing;
    return `<path d="M${x} ${15 + sag}V${47 + sag}" stroke="#000" stroke-opacity=".3" stroke-width="${1.7 * facing + 0.3}" />`;
  }).join("");
}

function frame(height: number, drawnHeight: number, body: string): string {
  const shadow = nextId();
  return `<svg viewBox="0 0 200 ${height}" height="${drawnHeight}" width="${(drawnHeight * 200) / height}" overflow="visible">
    <filter id="${shadow}" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="5" /></filter>
    <ellipse cx="100" cy="${height - 10}" rx="90" ry="7" opacity=".35" filter="url(#${shadow})" />
    ${body}
  </svg>`;
}

function tub(pack: Tub, drawnHeight: number): string {
  const { jar, cap, capRadius, shoulderY, height, ground, strip, art = "" } = pack;
  const [labelTop, labelBottom] = pack.labelY;
  const [light, capLight, clip] = [nextId(), nextId(), nextId()];
  const neck = capRadius - 12;
  const base = height - 28;
  const body = `M${100 - neck} 56C${100 - neck} ${shoulderY - 20} 10 ${shoulderY - 22} 10 ${shoulderY}V${base}Q10 ${base + 10} 18 ${base + 13}Q100 ${base + 32} 182 ${base + 13}Q190 ${base + 10} 190 ${base}V${shoulderY}C190 ${shoulderY - 22} ${100 + neck} ${shoulderY - 20} ${100 + neck} 56Z`;
  const neckRing = `M${100 - neck} 46H${100 + neck}V60Q100 74 ${100 - neck} 60Z`;
  const [left, right] = [100 - capRadius, 100 + capRadius];
  const capSide = `M${left} 14V48Q${left} 52 ${left + 4} 53Q100 68 ${right - 4} 53Q${right} 52 ${right} 48V14Z`;
  const label = band(labelTop, labelBottom);
  return frame(
    height,
    drawnHeight,
    `<defs>${shading(light, 1)}${shading(capLight, 0.9)}<clipPath id="${clip}"><path d="${label}" /></clipPath></defs>
    <path d="${body}" fill="${jar}" /><path d="${body}" fill="url(#${light})" />
    <path d="${neckRing}" fill="${jar}" /><path d="${neckRing}" opacity=".45" />
    <g clip-path="url(#${clip})">
      <rect width="200" height="${height}" fill="${ground}" />${art}
      <path d="${band(strip.y, strip.y + 18)}" fill="${strip.ground}" />
      ${labelText(pack, SAG, labelBottom - 7)}
      <rect width="200" height="${height}" fill="url(#${light})" />
    </g>
    <path d="${capSide}" fill="${cap}" />${ridges(capRadius)}<path d="${capSide}" fill="url(#${capLight})" />
    <ellipse cx="100" cy="13" rx="${capRadius}" ry="9" fill="${cap}" />
    <ellipse cx="100" cy="13" rx="${capRadius}" ry="9" fill="#fff" opacity=".16" />
    <ellipse cx="100" cy="13.5" rx="${capRadius - 10}" ry="6.6" opacity=".12" />`,
  );
}

function pouch(pack: Label, drawnHeight: number): string {
  const { ground, strip, art = "" } = pack;
  const [light, clip, soft] = [nextId(), nextId(), nextId()];
  const body =
    "M20 6H180L181 40C186 80 183 130 191 238Q192 252 180 254Q100 262 20 254Q8 252 9 238C17 130 14 80 19 40Z";
  const seal = [9, 12, 15, 18, 21]
    .map(
      (y) =>
        `<path d="M0 ${y}H200" stroke="#fff" stroke-opacity=".16" /><path d="M0 ${y + 1.2}H200" stroke="#000" stroke-opacity=".25" />`,
    )
    .join("");
  return frame(
    POUCH_HEIGHT,
    drawnHeight,
    `<defs>${shading(light, 0.55)}<clipPath id="${clip}"><path d="${body}" /></clipPath>
      <filter id="${soft}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" /></filter></defs>
    <g clip-path="url(#${clip})">
      <rect width="200" height="${POUCH_HEIGHT}" fill="${ground}" />${art}
      <rect x="40" y="${strip.y}" width="120" height="19" rx="2" fill="${strip.ground}" />
      ${labelText(pack, 0, 222)}
      <g filter="url(#${soft})">
        <path d="M24 44C34 100 20 160 26 226L36 226C32 160 44 100 34 44Z" fill="#fff" opacity=".4" />
        <path d="M168 50C158 110 176 170 162 236L176 240C186 170 172 110 180 50Z" opacity=".34" />
        <path d="M10 232Q100 206 190 232V264H10Z" opacity=".3" />
        <path d="M40 240Q100 222 160 240" stroke="#fff" stroke-opacity=".4" stroke-width="4" fill="none" />
      </g>
      <rect width="200" height="${POUCH_HEIGHT}" fill="url(#${light})" />
      <rect width="200" height="25" opacity=".12" />${seal}
      <path d="M0 37H200" stroke="#000" stroke-opacity=".4" stroke-width="1.5" />
      <path d="M0 39H200" stroke="#fff" stroke-opacity=".35" />
      <path d="M17 27l6 3-6 3zM183 27l-6 3 6 3z" opacity=".5" />
    </g>`,
  );
}

/** Each takes the height to draw at, in pixels. */
export const PACKS = {
  /** A straight-sided white canister with a blue label. */
  bulkGainer: (height: number) =>
    tub(
      {
        jar: "#f4f6f9",
        cap: "#eef0f4",
        capRadius: 86,
        shoulderY: 74,
        labelY: [76, 262],
        height: 296,
        ground: "#f4f6f9",
        art: `<path d="M10 122Q100 136 190 122V280H10Z" fill="#1d6fc4" />`,
        ink: "#17467f",
        nameInk: "#fff",
        name: ["BULK", "GAINER"],
        nameSize: 47,
        nameY: 168,
        over: "MUSCLE MASS",
        overY: 104,
        strip: { y: 213, ground: "#17467f", ink: "#fff", text: "CHOCOLATE" },
        sizeInk: "#fff",
      },
      height,
    ),
  /** A tall black jar with a silver cap. */
  whey: (height: number) =>
    tub(
      {
        jar: "#17181b",
        cap: "#c9ced6",
        capRadius: 72,
        shoulderY: 92,
        labelY: [104, 282],
        height: 322,
        ground: "#0f1012",
        art: `<path d="M190 176V282H112Z" fill="#fff" opacity=".12" />`,
        ink: "#fff",
        name: ["WHEY"],
        nameSize: 68,
        nameY: 190,
        slanted: true,
        over: "PROTEIN BLEND",
        overY: 128,
        strip: { y: 208, ground: "#fff", ink: "#0f1012", text: "CHOCOLATE" },
      },
      height,
    ),
  /** A white tub with navy lettering and a leaf. */
  peaProtein: (height: number) =>
    tub(
      {
        jar: "#f4f6f9",
        cap: "#eef0f4",
        capRadius: 74,
        shoulderY: 90,
        labelY: [96, 244],
        height: 282,
        ground: "#f4f6f9",
        art: `<path d="M150 122C146 100 162 88 184 88C188 110 174 124 150 122Z" fill="#5bb531" /><path d="M10 186Q100 200 190 186V260H10Z" fill="#0f3d4c" />`,
        ink: "#0f3d4c",
        name: ["PEA"],
        nameSize: 76,
        nameY: 174,
        over: "PLANT BASED",
        overY: 114,
        strip: { y: 186, ground: "#5bb531", ink: "#0b2c37", text: "CHOCOLATE" },
        sizeInk: "#fff",
      },
      height,
    ),
  /** A white pouch with yellow top and foot. */
  dietWhey: (height: number) =>
    pouch(
      {
        ground: "#fbfaf4",
        art: `<path d="M0 0H200V46Q100 58 0 46Z" fill="#f6c915" /><path d="M0 186C50 164 130 206 200 174V264H0Z" fill="#f6c915" />`,
        ink: "#123a7a",
        name: ["DIET", "WHEY"],
        nameSize: 56,
        nameY: 116,
        over: "HIGH PROTEIN",
        overY: 72,
        strip: { y: 170, ground: "#123a7a", ink: "#fff", text: "VANILLA" },
      },
      height,
    ),
};
