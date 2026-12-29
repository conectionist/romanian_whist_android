#!/usr/bin/env python3
"""Turn the desktop client's art and fonts into the app's resources.

    tools/.venv/bin/python tools/import_assets.py --desktop-commit 251288f [--desktop PATH]

It reads resources/ of the desktop client at that commit and writes the deck and the portraits as
WebP, the portraits drawn in SVG as vector drawables, the table's textures, the fonts with their
licences, and the launcher and splash icons, cut from the desktop's largest application icon.
--desktop names its checkout; without it, the one beside this repository. Needs Pillow, from
tools/requirements.txt.
"""
import io
import json
import sys
import xml.etree.ElementTree

from PIL import Image, ImageChops, ImageDraw

import import_common

MAIN = "app/src/main/res/drawable-nodpi"
DEBUG = "app/src/debug/res/drawable-nodpi"
FONTS_OUT = "app/src/main/res/font"
LICENCES_OUT = "app/src/main/assets/licences"

RANKS = {"3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9", "t": "10",
         "j": "jack", "q": "queen", "k": "king", "a": "ace"}
# In no deck, but the web app's sheet fixtures show one.
UNDEALT = {"2": "2"}
SUITS = {"c": "clubs", "d": "diamonds", "h": "hearts", "s": "spades"}

# The largest card drawn is the last trick's, 88 units wide, on a large tablet whose sheets are
# drawn at 4.6 pixels a unit: 407 pixels. The height follows the art's 500 by 726.
CARD_SIZE = (408, 592)
# The same for the largest portrait, a choice of 48 units.
PORTRAIT_WIDTH = 224
FONTS = {
    "alegreya_sans": ("alegreya-sans", ("Regular", "Medium", "Bold")),
    "belleza": ("belleza", ("Regular",)),
    "cinzel_decorative": ("cinzel-decorative", ("Bold",)),
}

# Sizes in pixels at xxxhdpi, 4 to a dp: an adaptive icon's canvas is 108 dp with a safe circle of
# 66, and the splash screen's is 288 dp with a circle of 192.
ICON, MEDAL = 432, 256
SPLASH, SPLASH_MEDAL = 1152, 768
# Smaller, so that the debug app's red ground shows as a wide ring.
DEBUG_MEDAL = 192

SVG = "{http://www.w3.org/2000/svg}"
# WebP's most careful way, which takes a second a picture. The tests use the quickest.
EFFORT = 6


def webp(image, **options):
    data = io.BytesIO()
    image.save(data, "WEBP", method=EFFORT, **options)
    return data.getvalue()


def picture(data):
    return Image.open(io.BytesIO(data))


def cards(desktop):
    files = {}
    for folder, ranks in ((MAIN, RANKS), (DEBUG, UNDEALT)):
        for rank, rank_name in ranks.items():
            for suit, suit_name in SUITS.items():
                source = f"resources/images/cards/png/{rank_name}_of_{suit_name}.png"
                card = picture(desktop.read(source)).convert("RGBA")
                card = card.resize(CARD_SIZE, Image.LANCZOS)
                files[f"{folder}/card_{rank}{suit}.webp"] = webp(card, quality=90)
    return files


def number(value):
    return f"{value:.3f}".rstrip("0").rstrip(".")


def attributes(element, *required, **optional):
    """The element's attributes, refusing one that would be left out without a word."""
    name = element.tag.removeprefix(SVG)
    missing = set(required) - set(element.attrib)
    unknown = set(element.attrib) - set(required) - set(optional)
    if missing or unknown:
        raise SystemExit(f"<{name}>: cannot convert it, missing {missing}, unknown {unknown}")
    return [element.get(key) for key in required] + [element.get(key, default)
                                                    for key, default in optional.items()]


def rounded_rect(x, y, width, height, radius):
    def corner(end_x, end_y):
        return f"a{number(radius)},{number(radius)} 0 0 1 {number(end_x)},{number(end_y)}"
    if not radius:
        return f"M{number(x)},{number(y)}h{number(width)}v{number(height)}h{number(-width)}z"
    straight_x, straight_y = width - 2 * radius, height - 2 * radius
    return (f"M{number(x + radius)},{number(y)}h{number(straight_x)}{corner(radius, radius)}"
            f"v{number(straight_y)}{corner(-radius, radius)}h{number(-straight_x)}"
            f"{corner(-radius, -radius)}v{number(-straight_y)}{corner(radius, -radius)}z")


def ellipse(cx, cy, rx, ry):
    half = f"a{number(rx)},{number(ry)} 0 1,0"
    return f"M{number(cx - rx)},{number(cy)}{half} {number(2 * rx)},0{half} {number(-2 * rx)},0z"


def path(data, fill, stroke=None, width=None, cap=None, opacity=None):
    lines = [f'android:pathData="{data}"']
    if fill != "none":
        lines.append(f'android:fillColor="{fill.upper()}"')
        if opacity:
            lines.append(f'android:fillAlpha="{opacity}"')
    if stroke:
        lines.append(f'android:strokeColor="{stroke.upper()}"')
        lines.append(f'android:strokeWidth="{width}"')
        if cap:
            lines.append(f'android:strokeLineCap="{cap}"')
        if opacity:
            lines.append(f'android:strokeAlpha="{opacity}"')
    return "    <path\n        " + "\n        ".join(lines) + " />\n"


def shaded(gradient, width, height):
    """The background: a rectangle filled with a radial gradient given as shares of its box. In a
    vector drawable a gradient is round, so it is drawn square and the group stretches it."""
    _, cx, cy, radius = attributes(gradient, "id", "cx", "cy", "r")
    share = [float(value.removesuffix("%")) / 100 for value in (cx, cy, radius)]
    stops = "".join(
        f'                    <item android:offset="{offset}" android:color="{colour.upper()}" />\n'
        for offset, colour in (attributes(stop, "offset", "stop-color") for stop in gradient))
    return (f'    <group android:scaleY="{number(height / width)}">\n'
            f'        <path android:pathData="{rounded_rect(0, 0, width, width, 0)}">\n'
            '            <aapt:attr name="android:fillColor">\n'
            f'                <gradient\n'
            f'                    android:type="radial"\n'
            f'                    android:centerX="{number(share[0] * width)}"\n'
            f'                    android:centerY="{number(share[1] * width)}"\n'
            f'                    android:gradientRadius="{number(share[2] * width)}">\n'
            f"{stops}"
            "                </gradient>\n"
            "            </aapt:attr>\n"
            "        </path>\n"
            "    </group>\n")


def vector(svg, source):
    """An Android vector drawable of the few shapes the desktop's drawn portraits are made of."""
    root = xml.etree.ElementTree.fromstring(svg)
    (box,) = attributes(root, "viewBox")
    left, top, width, height = map(float, box.split())
    if left or top:
        raise SystemExit(f"{source}: cannot convert a viewBox that starts elsewhere than at 0 0")
    gradients, shapes = {}, []
    for element in root:
        kind = element.tag.removeprefix(SVG)
        if kind == "defs":
            gradients.update({f"url(#{child.get('id')})": child for child in element})
        elif kind == "rect" and element.get("fill") in gradients:
            size = attributes(element, "width", "height", "fill")
            if (float(size[0]), float(size[1])) != (width, height):
                raise SystemExit(f"{source}: a gradient is converted only as the background")
            shapes.append(shaded(gradients[size[2]], width, height))
        elif kind == "rect":
            x, y, w, h, fill, rx = attributes(element, "x", "y", "width", "height", "fill", rx="0")
            data = rounded_rect(float(x), float(y), float(w), float(h), float(rx))
            shapes.append(path(data, fill))
        elif kind == "ellipse":
            cx, cy, rx, ry, fill = attributes(element, "cx", "cy", "rx", "ry", "fill")
            shapes.append(path(ellipse(float(cx), float(cy), float(rx), float(ry)), fill))
        elif kind == "path":
            data, fill, stroke, stroke_width, cap, opacity = attributes(
                element, "d", "fill", stroke=None, **{"stroke-width": None,
                                                      "stroke-linecap": None, "opacity": None})
            if stroke and not stroke_width:
                raise SystemExit(f"{source}: cannot convert a stroke without its width")
            shapes.append(path(data, fill, stroke, stroke_width, cap, opacity))
        else:
            raise SystemExit(f"{source}: cannot convert <{kind}>")
    return ('<?xml version="1.0" encoding="utf-8"?>\n'
            f"<!-- Written by tools/import_assets.py from {source}. -->\n"
            '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
            '    xmlns:aapt="http://schemas.android.com/aapt"\n'
            f'    android:width="{number(width)}dp"\n'
            f'    android:height="{number(height)}dp"\n'
            f'    android:viewportWidth="{number(width)}"\n'
            f'    android:viewportHeight="{number(height)}">\n'
            f"{''.join(shapes)}</vector>\n").encode()


def portraits(desktop):
    files = {}
    folder = "resources/images/avatars"
    for entry in json.loads(desktop.read(f"{folder}/avatars.json")):
        name = "portrait_" + entry["id"].replace("-", "_")
        data = desktop.read(f"{folder}/{entry['file']}")
        if entry["file"].endswith(".svg"):
            files[f"{MAIN}/{name}.xml"] = vector(data, entry["file"])
        else:
            image = picture(data).convert("RGB")
            height = round(image.height * PORTRAIT_WIDTH / image.width)
            image = image.resize((PORTRAIT_WIDTH, height), Image.LANCZOS)
            files[f"{MAIN}/{name}.webp"] = webp(image, quality=85)
    return files


def textures(desktop):
    files = {}
    for name in ("felt", "wood"):
        image = picture(desktop.read(f"resources/images/table/table_{name}.png"))
        files[f"{MAIN}/table_{name}.webp"] = webp(image, quality=85)
    return files


def fonts(desktop):
    files = {}
    for family, (folder, weights) in FONTS.items():
        stem = "".join(part.title() for part in family.split("_"))
        for weight in weights:
            source = f"resources/fonts/{folder}/{stem}-{weight}.ttf"
            files[f"{FONTS_OUT}/{family}_{weight.lower()}.ttf"] = desktop.read(source)
        files[f"{LICENCES_OUT}/{family}.txt"] = desktop.read(f"resources/fonts/{folder}/OFL.txt")
    return files


def medal_of(desktop):
    """The disc of the desktop's largest application icon, without the space round it."""
    icon = picture(desktop.read("resources/images/icon/romanian_whist_desktop.icns"))
    icon.load()
    icon = icon.convert("RGBA")
    disc = icon.crop(icon.getchannel("A").getbbox())
    if disc.width < SPLASH_MEDAL or abs(disc.width - disc.height) > 2:
        raise SystemExit(f"The application icon's medal is {disc.size}, not a disc large enough")
    return disc


def centred(medal, side, canvas):
    image = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    place = (canvas - side) // 2
    image.alpha_composite(medal.resize((side, side), Image.LANCZOS), (place, place))
    return image


def one_colour(medal):
    """The medal for a themed icon, which keeps the shape only: its gold, in white."""
    gold = medal.getchannel("R").point(lambda red: max(0, min(255, (red - 80) * 255 // 80)))
    white = Image.new("RGBA", medal.size, (255, 255, 255, 0))
    white.putalpha(ImageChops.multiply(gold, medal.getchannel("A")))
    return white


def struck(icon):
    """With a bar across it: a themed icon drops the debug app's red."""
    image = icon.copy()
    draw = ImageDraw.Draw(image)
    low, high = ICON // 2 - MEDAL * 3 // 8, ICON // 2 + MEDAL * 3 // 8
    for colour, thickness in (((0, 0, 0, 0), 48), ((255, 255, 255, 255), 24)):
        draw.line((low, high, high, low), fill=colour, width=thickness)
    return image


def icons(desktop):
    medal = medal_of(desktop)
    launcher = centred(medal, MEDAL, ICON)
    themed = centred(one_colour(medal), MEDAL, ICON)
    pictures = {
        f"{MAIN}/ic_launcher_foreground": launcher,
        f"{MAIN}/ic_launcher_monochrome": themed,
        f"{MAIN}/splash_medal": centred(medal, SPLASH_MEDAL, SPLASH),
        f"{DEBUG}/ic_launcher_foreground": centred(medal, DEBUG_MEDAL, ICON),
        f"{DEBUG}/ic_launcher_monochrome": struck(themed),
    }
    return {f"{name}.webp": webp(image, quality=92) for name, image in pictures.items()}


def main(argv, root=import_common.REPO):
    options = import_common.parser(__doc__, "desktop").parse_args(argv)
    desktop = import_common.Source(options, "desktop")

    files = {}
    for part in (cards, portraits, textures, fonts, icons):
        files.update(part(desktop))
    import_common.write(root, "assets", [desktop], files,
                        owns=[MAIN, DEBUG, FONTS_OUT, LICENCES_OUT])


if __name__ == "__main__":
    main(sys.argv[1:])
