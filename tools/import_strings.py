#!/usr/bin/env python3
"""Write the app's strings, in English and Romanian, into res/values and res/values-ro.

    python3 tools/import_strings.py --web-commit 4d32604 [--web PATH]

tools/strings/web_words.json names the entries taken over from the web app's two catalogues, by
context and source, and tools/strings/app_words.json holds the app's own words in both languages.
An entry that is not in a catalogue, or lacks one of the languages, stops the run. Needs nothing beyond
the standard library.
"""
import hashlib
import json
import re
import sys
import unicodedata
from xml.sax.saxutils import escape

import import_common

CATALOGUES = ("src/i18n/ro.desktop.json", "src/i18n/ro.page.json")
WEB_WORDS = "tools/strings/web_words.json"
APP_WORDS = "tools/strings/app_words.json"
OUTPUT = "app/src/main/res/{}/strings_imported.xml"
# Qt's three forms for Romanian, in order, are what Android calls these.
ROMANIAN_QUANTITIES = ("one", "few", "other")
PLACEHOLDER = re.compile(r"%([1-9n])")
LONGEST_NAME = 80


def slug(text):
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "_", plain.lower()).strip("_")


def name_of(entry):
    parts = (entry["context"], entry["source"], entry.get("comment", ""))
    name = "_".join(filter(None, map(slug, parts)))
    if len(name) <= LONGEST_NAME:
        return name
    mark = hashlib.sha256(json.dumps(parts).encode()).hexdigest()[:8]
    return f"{name[:LONGEST_NAME - 9].rstrip('_')}_{mark}"


def android_format(text, source):
    """Qt's %1 and %n as Android's numbered placeholders. The source's numbers take the places in
    their own order, lowest first, and %n comes after them."""
    numbers = sorted({found for found in PLACEHOLDER.findall(source) if found != "n"})
    places = {number: f"%{place}$s" for place, number in enumerate(numbers, start=1)}
    if "%n" in source:
        places["n"] = f"%{len(numbers) + 1}$d"
    unknown = set(PLACEHOLDER.findall(text)) - set(places)
    if unknown:
        raise SystemExit(f"{text!r}: %{min(unknown)} is not in the source {source!r}")
    if not places:
        return text
    pieces = PLACEHOLDER.split(text)
    # The split keeps each placeholder's character at the odd places.
    return "".join(places[piece] if index % 2 else piece.replace("%", "%%")
                   for index, piece in enumerate(pieces))


def android_escape(text):
    """The text as Android's resource compiler reads it back unchanged, ready for the XML."""
    for plain, escaped in (("\\", "\\\\"), ("'", "\\'"), ('"', '\\"'), ("\n", "\\n"),
                           ("\t", "\\t")):
        text = text.replace(plain, escaped)
    if text.startswith(("@", "?")):
        text = "\\" + text
    # Unquoted, spaces at the ends are dropped and runs of them become one.
    if text != text.strip(" ") or "  " in text:
        text = f'"{text}"'
    return escape(text)


def element(name, value):
    """One <string>, or one <plurals> for a dictionary of quantity to text."""
    if isinstance(value, dict):
        items = "".join(f'        <item quantity="{quantity}">{android_escape(text)}</item>\n'
                        for quantity, text in value.items())
        return f'    <plurals name="{name}">\n{items}    </plurals>\n'
    literal_percent = "%" in value and not re.search(r"%[0-9]\$", value)
    attribute = ' formatted="false"' if literal_percent else ""
    return f'    <string name="{name}"{attribute}>{android_escape(value)}</string>\n'


def resources(words):
    lines = "".join(element(name, words[name]) for name in sorted(words))
    return ('<?xml version="1.0" encoding="utf-8"?>\n'
            "<!-- Written by tools/import_strings.py from the lists in tools/strings. -->\n"
            f"<resources>\n{lines}</resources>\n").encode()


def web_words(catalogue, taken):
    """(name, English, Romanian) of each entry taken over."""
    for entry in taken:
        source, key = entry["source"], (entry["context"], entry["source"], entry.get("comment", ""))
        found = catalogue.get(key)
        if found is None:
            raise SystemExit(f"{key}: not in the web app's catalogues")
        forms, translation = found.get("forms"), found.get("translation")
        if forms:
            if "one" not in entry:
                raise SystemExit(f'{key}: a plural, so its entry needs the English "one"')
            if len(forms) != len(ROMANIAN_QUANTITIES) or not all(forms):
                raise SystemExit(f"{key}: a translation is missing among its forms")
            english = {"one": android_format(entry["one"], source),
                       "other": android_format(source, source)}
            romanian = {quantity: android_format(form, source)
                        for quantity, form in zip(ROMANIAN_QUANTITIES, forms)}
        else:
            if not translation:
                raise SystemExit(f"{key}: has no translation")
            english = android_format(source, source)
            romanian = android_format(translation, source)
        yield name_of(entry), english, romanian


def main(argv, root=import_common.REPO):
    options = import_common.parser(__doc__, "web").parse_args(argv)
    web = import_common.Source(options, "web")
    catalogue = {}
    for path in CATALOGUES:
        for entry in json.loads(web.read(path))["entries"]:
            catalogue[entry["context"], entry["source"], entry.get("comment", "")] = entry

    def listed(path):
        return json.loads((root / path).read_text(encoding="utf-8"))

    own = [(entry["name"], entry["en"], entry["ro"]) for entry in listed(APP_WORDS)]
    english, romanian = {}, {}
    for name, en, ro in [*web_words(catalogue, listed(WEB_WORDS)), *own]:
        if name in english:
            raise SystemExit(f"{name}: two entries have this name")
        if not en or not ro:
            raise SystemExit(f"{name}: is empty in one of the languages")
        english[name], romanian[name] = en, ro

    files = {OUTPUT.format("values"): resources(english),
             OUTPUT.format("values-ro"): resources(romanian)}
    import_common.write(root, "strings", [web], files, inputs=(WEB_WORDS, APP_WORDS))


if __name__ == "__main__":
    main(sys.argv[1:])
