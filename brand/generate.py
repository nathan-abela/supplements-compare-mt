"""Writes every file in this directory except the README, and the icons in `public`, from the numbers below.

    pip install fonttools brotli uharfbuzz resvg-py pillow
    python brand/generate.py

Needs `pnpm install` to have run, because the wordmark is outlined from the site's own Archivo file. The mark is
also drawn by hand in `src/components/logo.tsx`, so a change to the numbers here has to be made there too.
"""

from __future__ import annotations

import io
import re
from pathlib import Path

import resvg_py
import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "brand"
PUBLIC = ROOT / "public"
FONT = ROOT / "node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2"

# The mark, on a 48 unit grid. Every edge is on an even number, so at 24px each one lands on a whole pixel.
# Rectangles are (x, y, width, height, corner radius).
GRID = 48
TILE = "M16 2h16c10 0 14 4 14 14v16c0 10-4 14-14 14H16C6 46 2 42 2 32V16C2 6 6 2 16 2Z"
TILE_BOX = (2, 2, 44, 44)
LID = (14, 6, 20, 6, 2)
BODY = "M18 14h12a8 8 0 0 1 8 8v16a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V22a8 8 0 0 1 8-8Z"
BODY_BOX = (10, 14, 28, 28)
EYES = [(18, 22, 4, 8, 2), (26, 22, 4, 8, 2)]
GLINTS = [(21, 24, 0.75), (29, 24, 0.75)]
RIBS = [15, 19, 23, 27, 31]
RIB_WIDTH = 2
SHADOW_DROP = 2

COLOURS = {
    "tile_top": "#5b9bff",
    "tile_middle": "#1667ff",
    "tile_bottom": "#0440c4",
    "tub_top": "#ffffff",
    "tub_bottom": "#cddcff",
    "shadow": "#042f9c",
    "eyes": "#0a2a78",
    "rim_shade": "#001a66",
    "ink": "#0f1115",
    "ink_on_dark": "#f2f3f5",
    "label": "#5b616e",
    "ground": "#ffffff",
    "ground_dark": "#0e0f12",
    "raised": "#f3f4f6",
    "raised_dark": "#17191e",
    "line": "#e5e7eb",
    "line_dark": "#262a31",
    "site_blue": "#0b5cff",
}
C = COLOURS

# The wordmark, as the top bar sets it: 16px Archivo at 88% width on a 20px line, 10px from a 24px mark.
TEXT_SIZE, LINE_HEIGHT, MARK_SIZE, GAP, WIDTH_AXIS = 16, 20, 24, 10, 88
NAME, NAME_WEIGHT = "Supplement Prices ", 700
PLACE, PLACE_WEIGHT = "Malta", 400

PNG_SIZES = (16, 32, 48, 180, 192, 512)
FAVICON_PNG_SIZE = 48
TOUCH_ICON_SIZE = 180

LABEL_FONT = 'font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Helvetica, Arial, sans-serif"'


def n(value: float) -> str:
    return f"{value:.2f}".rstrip("0").rstrip(".")


def rect(x, y, w, h, r=0, **attrs) -> str:
    extra = "".join(f' {key.replace("_", "-")}="{value}"' for key, value in attrs.items())
    radius = f' rx="{n(r)}"' if r else ""
    return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}"{radius}{extra}/>'


def rect_path(x, y, w, h, r) -> str:
    return (
        f"M{n(x + r)} {n(y)}h{n(w - 2 * r)}a{n(r)} {n(r)} 0 0 1 {n(r)} {n(r)}v{n(h - 2 * r)}"
        f"a{n(r)} {n(r)} 0 0 1 -{n(r)} {n(r)}h-{n(w - 2 * r)}a{n(r)} {n(r)} 0 0 1 -{n(r)} -{n(r)}v-{n(h - 2 * r)}"
        f"a{n(r)} {n(r)} 0 0 1 {n(r)} -{n(r)}Z"
    )


def label(x, y, text, fill=None, anchor="start", size=11) -> str:
    colour = fill or C["label"]
    return f'<text x="{n(x)}" y="{n(y)}" {LABEL_FONT} font-size="{size}" fill="{colour}" text-anchor="{anchor}">{text}</text>'


def svg(w, h, body, defs="", view=None) -> str:
    view = view or f"0 0 {n(w)} {n(h)}"
    head = f"<defs>\n{defs}\n</defs>\n" if defs else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" width="{n(w)}" height="{n(h)}">\n'
        f"{head}{body}\n</svg>\n"
    )


def png(svg_text: str, size: int) -> Image.Image:
    sized = re.sub(r' width="[\d.]+" height="[\d.]+"', f' width="{size}" height="{size}"', svg_text, count=1)
    return Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=sized)))).convert("RGBA")


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


# The mark


def gradients() -> str:
    def stops(*pairs) -> str:
        return "".join(
            f'<stop offset="{offset}" stop-color="{colour}"' + (f' stop-opacity="{opacity}"' if opacity else "") + "/>"
            for offset, colour, opacity in pairs
        )

    def gradient(name: str, *pairs) -> str:
        return f'<linearGradient id="{name}" x1="0" y1="0" x2="0" y2="1">{stops(*pairs)}</linearGradient>'

    return "\n".join(
        [
            gradient("tile", ("0", C["tile_top"], ""), (".5", C["tile_middle"], ""), ("1", C["tile_bottom"], "")),
            gradient("gloss", ("0", "#fff", ".42"), ("1", "#fff", "0")),
            gradient("rim", ("0", "#fff", ".7"), (".45", "#fff", "0"), ("1", C["rim_shade"], ".35")),
            gradient("tub", ("0", C["tub_top"], ""), ("1", C["tub_bottom"], "")),
            f'<clipPath id="clip"><path d="{TILE}"/></clipPath>',
        ]
    )


GLOSS = '<ellipse cx="24" cy="3" rx="31" ry="19" fill="url(#gloss)"/>'


def tub() -> str:
    shape = f'{rect(*LID)}<path d="{BODY}"/>'
    ribs = "".join(rect(x, LID[1], RIB_WIDTH, LID[3]) for x in RIBS)
    eyes = "".join(rect(*eye) for eye in EYES)
    glints = "".join(f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}"/>' for x, y, r in GLINTS)
    return "\n".join(
        [
            f'<g fill="{C["shadow"]}" opacity=".45" transform="translate(0 {n(SHADOW_DROP)})">{shape}</g>',
            f'<g fill="url(#tub)">{shape}</g>',
            f'<g fill="{C["tile_middle"]}" opacity=".16">{ribs}</g>',
            f'<g fill="{C["eyes"]}">{eyes}</g>',
            f'<g fill="#fff" opacity=".9">{glints}</g>',
        ]
    )


def mark() -> str:
    rim = f'<path d="{TILE}" fill="none" stroke="url(#rim)" stroke-width="1.6"/>'
    return f'<path d="{TILE}" fill="url(#tile)"/>\n<g clip-path="url(#clip)">{GLOSS}{rim}</g>\n{tub()}'


def mark_svg() -> str:
    return svg(GRID, GRID, mark(), gradients())


def full_square_svg() -> str:
    """The mark with the tile run out to a full square and no rim, for a phone that cuts its own corners."""
    x, y, w, h = TILE_BOX
    return svg(w, h, f"{rect(x, y, w, h, fill='url(#tile)')}\n{GLOSS}\n{tub()}", gradients(), view=f"{x} {y} {w} {h}")


def one_colour_path() -> str:
    """The tile with the tub punched out and the eyes left in. Fill it with the even-odd rule."""
    return TILE + rect_path(*LID) + BODY + "".join(rect_path(*eye) for eye in EYES)


def symbol() -> str:
    """The mark as a symbol, so a sheet can place it many times with `use_mark`."""
    return f'{gradients()}\n<symbol id="mark" viewBox="0 0 {GRID} {GRID}">\n{mark()}\n</symbol>'


def use_mark(x, y, size) -> str:
    return f'<use href="#mark" x="{n(x)}" y="{n(y)}" width="{n(size)}" height="{n(size)}"/>'


# The wordmark


def load_face() -> hb.Face:
    font = TTFont(FONT)
    font.flavor = None
    unpacked = io.BytesIO()
    font.save(unpacked)
    return hb.Face(unpacked.getvalue())


FACE = load_face()
SCALE = TEXT_SIZE / FACE.upem


def outline(text: str, weight: int, x: float, baseline: float) -> tuple[str, float]:
    """The text as one path, starting at `x` on the baseline. Returns the path and where the text ends."""
    font = hb.Font(FACE)
    font.set_variations({"wght": weight, "wdth": WIDTH_AXIS})
    buffer = hb.Buffer()
    buffer.add_str(text)
    buffer.guess_segment_properties()
    hb.shape(font, buffer)
    pen = SVGPathPen(None, ntos=n)
    for info, position in zip(buffer.glyph_infos, buffer.glyph_positions):
        place = (SCALE, 0, 0, -SCALE, x + position.x_offset * SCALE, baseline - position.y_offset * SCALE)
        font.draw_glyph_with_pen(info.codepoint, TransformPen(pen, place))
        x += position.x_advance * SCALE
    return pen.getCommands(), x


def baseline_in_line() -> float:
    """How far below the top of its line box the baseline falls, by the font's own ascent and descent."""
    extents = hb.Font(FACE).get_font_extents("ltr")
    ascent, descent = extents.ascender * SCALE, -extents.descender * SCALE
    return (LINE_HEIGHT - (ascent + descent)) / 2 + ascent


def wordmark(x: float, top: float, fill: str) -> tuple[str, float]:
    """The wordmark's paths with its line box starting at (`x`, `top`), and where the text ends."""
    baseline = top + baseline_in_line()
    name, x = outline(NAME, NAME_WEIGHT, x, baseline)
    place, end = outline(PLACE, PLACE_WEIGHT, x, baseline)
    return f'<path fill="{fill}" d="{name}"/>\n<path fill="{fill}" d="{place}"/>', end


# Files


def write_logos() -> None:
    write(OUT / "logo/icon.svg", mark_svg())
    for ground, ink in (("on-light", C["ink"]), ("on-dark", C["ink_on_dark"])):
        one_colour = f'<path fill="{ink}" fill-rule="evenodd" d="{one_colour_path()}"/>'
        write(OUT / f"logo/icon-one-colour-{ground}.svg", svg(GRID, GRID, one_colour))

        line_top = (MARK_SIZE - LINE_HEIGHT) / 2
        text, end = wordmark(MARK_SIZE + GAP, line_top, ink)
        scaled_mark = f'<g transform="scale({n(MARK_SIZE / GRID)})">\n{mark()}\n</g>'
        write(OUT / f"logo/lockup-{ground}.svg", svg(end, MARK_SIZE, f"{scaled_mark}\n{text}", gradients()))

        text, end = wordmark(0, line_top, ink)
        write(OUT / f"logo/wordmark-{ground}.svg", svg(end, MARK_SIZE, text))


def write_pngs() -> None:
    (OUT / "png").mkdir(parents=True, exist_ok=True)
    for size in PNG_SIZES:
        png(mark_svg(), size).save(OUT / f"png/icon-{size}.png", optimize=True)
    png(full_square_svg(), TOUCH_ICON_SIZE).convert("RGB").save(OUT / "png/apple-touch-icon.png", optimize=True)


def write_public() -> None:
    PUBLIC.mkdir(exist_ok=True)
    write(PUBLIC / "favicon.svg", mark_svg())
    for source, target in ((f"icon-{FAVICON_PNG_SIZE}.png", "favicon.png"), ("apple-touch-icon.png",) * 2):
        (PUBLIC / target).write_bytes((OUT / "png" / source).read_bytes())


def write_construction() -> None:
    unit, margin, overhang = 10, 56, 18
    side = GRID * unit
    total = side + 2 * margin
    start, end = margin - overhang, total - margin + overhang
    tile_x, tile_y, tile_w, tile_h = TILE_BOX
    xs = sorted({tile_x, tile_x + tile_w, LID[0], LID[0] + LID[2], BODY_BOX[0], BODY_BOX[0] + BODY_BOX[2]}
                | {edge for eye in EYES for edge in (eye[0], eye[0] + eye[2])})
    ys = sorted({tile_y, tile_y + tile_h, LID[1], LID[1] + LID[3], BODY_BOX[1], BODY_BOX[1] + BODY_BOX[3]}
                | {edge for eye in EYES for edge in (eye[1], eye[1] + eye[3])})

    parts = [rect(0, 0, total, total, fill=C["ground"])]
    for i in range(GRID + 1):
        at = margin + i * unit
        opacity = 0.9 if i % 4 == 0 else 0.45
        lines = f"M{at} {margin}v{side}M{margin} {at}h{side}"
        parts.append(f'<path d="{lines}" stroke="{C["line"]}" stroke-width="1" opacity="{opacity}"/>')

    blue = C["site_blue"]
    ribs = "".join(rect(x, LID[1], RIB_WIDTH, LID[3]) for x in RIBS)
    shapes = (
        f'<path d="{TILE}" fill="{blue}" fill-opacity=".1" stroke="{blue}" stroke-width=".25"/>'
        f'<g fill="{blue}" fill-opacity=".22" stroke="{blue}" stroke-width=".25">{rect(*LID)}<path d="{BODY}"/></g>'
        f'<g fill="{blue}" fill-opacity=".5">{ribs}</g>'
        f'<g fill="{C["eyes"]}">{"".join(rect(*eye) for eye in EYES)}</g>'
    )
    parts.append(f'<g transform="translate({margin} {margin}) scale({unit})">{shapes}</g>')

    dotted = f'stroke="{C["ink"]}" stroke-width="1" stroke-dasharray="1 4" stroke-linecap="round"'
    raised, previous = False, None
    for x in xs:
        at = margin + x * unit
        # A label too close to the one before it moves up a row.
        raised = previous is not None and at - previous < 26 and not raised
        previous = at
        top = start - (14 if raised else 0)
        parts.append(f'<path d="M{n(at)} {top}V{end}" {dotted}/>')
        parts.append(label(at, top - 8, n(x), anchor="middle", size=10))
    for y in ys:
        at = margin + y * unit
        parts.append(f'<path d="M{start} {n(at)}H{end}" {dotted}/>')
        parts.append(label(start - 6, at + 3.5, n(y), anchor="end", size=10))

    centre = margin + GRID / 2 * unit
    parts.append(
        f'<path d="M{n(centre)} {start}V{end}M{start} {n(centre)}H{end}" '
        f'stroke="{blue}" stroke-width="1" stroke-dasharray="6 4"/>'
    )
    parts.append(label(centre, end + 16, n(GRID / 2), fill=blue, anchor="middle", size=10))
    parts.append(label(end + 4, centre + 3.5, n(GRID / 2), fill=blue, size=10))
    write(OUT / "sheets/construction.svg", svg(total, total, "\n".join(parts)))


def write_colours() -> None:
    swatches = [
        ("Tile, top", C["tile_top"]),
        ("Tile, middle", C["tile_middle"]),
        ("Tile, bottom", C["tile_bottom"]),
        ("Tub, top", C["tub_top"]),
        ("Tub, bottom", C["tub_bottom"]),
        ("Eyes", C["eyes"]),
        ("Wordmark on light", C["ink"]),
        ("Wordmark on dark", C["ink_on_dark"]),
    ]
    w, h, gap, per_row, text_room = 132, 96, 12, 4, 44
    rows = (len(swatches) + per_row - 1) // per_row
    total_w, total_h = per_row * w + (per_row + 1) * gap, rows * (h + text_room) + gap
    parts = [rect(0, 0, total_w, total_h, fill=C["ground"])]
    for i, (name, colour) in enumerate(swatches):
        x, y = gap + (i % per_row) * (w + gap), gap + (i // per_row) * (h + text_room)
        parts.append(rect(x, y, w, h, 6, fill=colour, stroke=C["line"]))
        parts.append(label(x, y + h + 16, name, fill=C["ink"]))
        parts.append(label(x, y + h + 31, colour))
    write(OUT / "sheets/colours.svg", svg(total_w, total_h, "\n".join(parts)))


def write_sizes_and_versions() -> None:
    w, h, pad, largest = 720, 372, 24, 128
    parts = [rect(0, 0, w, h, fill=C["ground"])]
    x = pad
    for size in (16, 20, 24, 32, 48, 64, largest):
        parts.append(use_mark(x, pad + largest - size, size))
        parts.append(label(x + size / 2, pad + largest + 18, str(size), anchor="middle"))
        x += size + 36

    versions = [
        ("Colour", C["ground"], None),
        ("Colour", C["ground_dark"], None),
        ("One colour", C["ground"], C["ink"]),
        ("One colour", C["ground_dark"], C["ink_on_dark"]),
    ]
    gap, tile_h, shown = 12, 124, 72
    tile_w = (w - pad * 2 - gap * (len(versions) - 1)) / len(versions)
    for i, (name, ground, ink) in enumerate(versions):
        tile_x, tile_y = pad + i * (tile_w + gap), 200
        parts.append(rect(tile_x, tile_y, tile_w, tile_h, 6, fill=ground, stroke=C["line"]))
        x, y = tile_x + (tile_w - shown) / 2, tile_y + (tile_h - shown) / 2
        if ink:
            place = f"translate({n(x)} {n(y)}) scale({n(shown / GRID)})"
            parts.append(f'<path transform="{place}" fill="{ink}" fill-rule="evenodd" d="{one_colour_path()}"/>')
        else:
            parts.append(use_mark(x, y, shown))
        parts.append(label(tile_x, tile_y + tile_h + 18, name))
    write(OUT / "sheets/sizes-and-versions.svg", svg(w, h, "\n".join(parts), symbol()))


def top_bar(x, y, w, h, dark: bool, phone: bool = False) -> str:
    """The site's top bar: the mark, the wordmark when not on a phone, and the search field as a plain block."""
    ground, line, raised = (C["ground"], C["line"], C["raised"])
    if dark:
        ground, line, raised = (C["ground_dark"], C["line_dark"], C["raised_dark"])
    pad, field_h = (16 if phone else 20), 36
    mark_top = y + (h - MARK_SIZE) / 2
    parts = [rect(x, y, w, h, 6, fill=ground, stroke=line), use_mark(x + pad, mark_top, MARK_SIZE)]
    field_x = x + pad + MARK_SIZE + 12
    if not phone:
        ink = C["ink_on_dark"] if dark else C["ink"]
        text, _ = wordmark(x + pad + MARK_SIZE + GAP, mark_top + (MARK_SIZE - LINE_HEIGHT) / 2, ink)
        parts.append(text)
        field_x = x + 264
    parts.append(rect(field_x, y + (h - field_h) / 2, x + w - 12 - field_x, field_h, 6, fill=raised))
    return "\n".join(parts)


def write_in_use() -> None:
    w, h = 720, 300
    parts = [rect(0, 0, w, h, fill=C["ground"])]
    parts.append(top_bar(24, 24, 520, 56, dark=False))
    parts.append(top_bar(556, 26, 140, 52, dark=False, phone=True))
    parts.append(top_bar(24, 92, 520, 56, dark=True))
    parts.append(top_bar(556, 94, 140, 52, dark=True, phone=True))

    tab_text_scale = 0.75
    parts.append(rect(24, 176, 320, 100, 6, fill=C["raised"]))
    parts.append(f'<path d="M48 276v-52a8 8 0 0 1 8-8h196a8 8 0 0 1 8 8v52Z" fill="{C["ground"]}"/>')
    parts.append(use_mark(62, 238, 16))
    text, _ = wordmark(0, 0, C["ink"])
    text_top = 246 - LINE_HEIGHT * tab_text_scale / 2
    parts.append(f'<g transform="translate(88 {n(text_top)}) scale({tab_text_scale})">{text}</g>')

    parts.append(rect(356, 176, 340, 100, 6, fill=C["raised_dark"]))
    for i in range(4):
        x = 386 + i * 76
        parts.append(use_mark(x, 198, 56) if i == 1 else rect(x, 198, 56, 56, 15, fill=C["line_dark"]))
    write(OUT / "sheets/in-use.svg", svg(w, h, "\n".join(parts), symbol()))


if __name__ == "__main__":
    write_logos()
    write_pngs()
    write_public()
    write_construction()
    write_colours()
    write_sizes_and_versions()
    write_in_use()
    print(f"wrote {OUT.relative_to(ROOT)} and the icons in {PUBLIC.relative_to(ROOT)}")
