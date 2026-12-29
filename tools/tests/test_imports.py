import contextlib
import io
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree
from unittest import mock

from PIL import Image, ImageDraw

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

import check_imports  # noqa: E402
import import_assets  # noqa: E402
import import_common  # noqa: E402
import import_fixtures  # noqa: E402
import import_strings  # noqa: E402

SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 114">
<defs><radialGradient id="g" cx="50%" cy="36%" r="72%">
<stop offset="0" stop-color="#5a4a35"/><stop offset="1" stop-color="#17100a"/>
</radialGradient></defs>
<rect width="100" height="114" fill="url(#g)"/>
<rect x="43" y="62" width="14" height="17" rx="5" fill="#a87c5e"/>
<ellipse cx="50" cy="48" rx="16" ry="19.5" fill="#cf9f7c"/>
<path d="M41 46 Q44 44 47 46" stroke="#2a1a10" stroke-width="1.6" fill="none"
 stroke-linecap="round"/>
<path d="M30 39 L74 37Z" fill="#3d3a36" opacity=".8"/>
</svg>"""


class ImportTest(unittest.TestCase):
    """A folder for small source repositories, and one that stands for this repository."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = pathlib.Path(folder.name)
        self.app = self.folder / "app_repository"
        # The machine's own git settings could sign a commit or run a hook.
        quiet = {"GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1"}
        for role in ("AUTHOR", "COMMITTER"):
            quiet |= {f"GIT_{role}_NAME": "Test", f"GIT_{role}_EMAIL": "test@example.invalid"}
        patcher = mock.patch.dict(os.environ, quiet)
        patcher.start()
        self.addCleanup(patcher.stop)

    def put(self, root, files):
        for name, content in files.items():
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content if isinstance(content, bytes) else content.encode())

    def git(self, path, *arguments):
        done = subprocess.run(["git", "-C", path, *arguments], check=True, capture_output=True)
        return done.stdout.decode().strip()

    def repository(self, name, files):
        """Commits the files to the named repository and returns its path and the commit."""
        path = self.folder / name
        path.mkdir(exist_ok=True)
        self.put(path, files)
        if not (path / ".git").exists():
            self.git(path, "init", "-q")
        self.git(path, "add", "-A")
        self.git(path, "commit", "-q", "-m", "Add files")
        return path, self.git(path, "rev-parse", "HEAD")

    def run_tool(self, tool, *arguments):
        with contextlib.redirect_stdout(io.StringIO()):
            tool.main([str(argument) for argument in arguments], root=self.app)

    def written(self, name):
        """The files a tool's manifest lists, after checking that each is as it says."""
        manifest = json.loads((self.app / f"tools/manifests/{name}.json").read_text())
        for path, digest in manifest["files"].items():
            self.assertEqual(import_common.digest((self.app / path).read_bytes()), digest, path)
        return {path: (self.app / path).read_bytes() for path in manifest["files"]}


def picture(size, colour, kind="PNG"):
    data = io.BytesIO()
    Image.new("RGBA", size, colour).save(data, kind)
    return data.getvalue()


def app_icon(side):
    icon = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    ImageDraw.Draw(icon).ellipse((512 - side // 2, 512 - side // 2, 511 + side // 2,
                                  511 + side // 2), fill=(201, 164, 92, 255))
    data = io.BytesIO()
    icon.save(data, "ICNS")
    return data.getvalue()


class AssetsTest(ImportTest):
    def setUp(self):
        super().setUp()
        quick = mock.patch.object(import_assets, "EFFORT", 0)
        quick.start()
        self.addCleanup(quick.stop)
        # Encoding the whole deck takes seconds, so most tests import one card of each suit.
        self.short_deck = mock.patch.dict(import_assets.RANKS, {"a": "ace"}, clear=True)
        self.short_deck.start()
        self.addCleanup(self.short_deck.stop)

    def desktop(self, svg=SVG, medal=806):
        files = {}
        for rank in [*import_assets.RANKS.values(), *import_assets.UNDEALT.values()]:
            for suit in import_assets.SUITS.values():
                files[f"resources/images/cards/png/{rank}_of_{suit}.png"] = picture(
                    (5, 7), (200, 0, 0, 255))
        avatars = [{"id": "man-drawn", "file": "man-drawn.svg"},
                   {"id": "woman-photo", "file": "woman-photo.png"}]
        files["resources/images/avatars/avatars.json"] = json.dumps(avatars)
        files["resources/images/avatars/man-drawn.svg"] = svg
        files["resources/images/avatars/woman-photo.png"] = picture((80, 90), (9, 9, 9, 255))
        for name in ("felt", "wood"):
            files[f"resources/images/table/table_{name}.png"] = picture((4, 4), (0, 90, 0, 255))
        for family, (folder, weights) in import_assets.FONTS.items():
            stem = "".join(part.title() for part in family.split("_"))
            for weight in weights:
                files[f"resources/fonts/{folder}/{stem}-{weight}.ttf"] = f"{stem} {weight}"
            files[f"resources/fonts/{folder}/OFL.txt"] = f"The licence of {stem}"
        files["resources/images/icon/romanian_whist_desktop.icns"] = app_icon(medal)
        return self.repository("desktop", files)

    def imported(self, desktop):
        path, commit = desktop
        self.run_tool(import_assets, "--desktop", path, "--desktop-commit", commit)
        return self.written("assets")

    def test_writes_the_art_fonts_and_icons(self):
        self.short_deck.stop()
        files = self.imported(self.desktop())
        main, debug = import_assets.MAIN, import_assets.DEBUG
        self.assertEqual(48, sum(path.startswith(f"{main}/card_") for path in files))
        self.assertEqual({f"{debug}/card_2{suit}.webp" for suit in "cdhs"},
                         {path for path in files if path.startswith(f"{debug}/card_")})

        def size(path):
            return Image.open(io.BytesIO(files[path])).size

        self.assertEqual((408, 592), size(f"{main}/card_ts.webp"))
        self.assertEqual((224, 252), size(f"{main}/portrait_woman_photo.webp"))
        self.assertEqual((432, 432), size(f"{main}/ic_launcher_foreground.webp"))
        self.assertEqual((1152, 1152), size(f"{main}/splash_medal.webp"))
        self.assertEqual(b"Belleza Regular",
                         files["app/src/main/res/font/belleza_regular.ttf"])
        self.assertEqual(b"The licence of Belleza",
                         files["app/src/main/assets/licences/belleza.txt"])

    def test_the_launcher_medal_fits_the_safe_circle_and_the_debug_one_is_smaller(self):
        files = self.imported(self.desktop())

        def width(folder):
            data = files[f"{folder}/ic_launcher_foreground.webp"]
            left, _, right, _ = Image.open(io.BytesIO(data)).getchannel("A").getbbox()
            return right - left

        self.assertEqual(256, width(import_assets.MAIN))
        self.assertEqual(192, width(import_assets.DEBUG))

    def test_draws_a_drawn_portrait_as_a_vector(self):
        files = self.imported(self.desktop())
        vector = files[f"{import_assets.MAIN}/portrait_man_drawn.xml"].decode()
        xml.etree.ElementTree.fromstring(vector)
        for expected in ('android:viewportHeight="114"', 'android:scaleY="1.14"',
                         'android:centerY="36"', 'android:gradientRadius="72"',
                         'android:strokeLineCap="round"', 'android:fillAlpha=".8"',
                         'android:fillColor="#CF9F7C"'):
            self.assertIn(expected, vector)

    def test_writes_the_same_bytes_again(self):
        desktop = self.desktop()
        first = self.imported(desktop)
        self.assertEqual(first, self.imported(desktop))

    def test_refuses_a_shape_it_would_draw_wrongly(self):
        for found, put in (("<ellipse ", "<circle "), ("<ellipse ", '<ellipse transform="s" '),
                           ('rx="5" ', 'rx="5" ry="2" '), ('stroke-width="1.6" ', ''),
                           ('"0 0 100 114"', '"10 0 100 114"'),
                           ('"0 0 100 114"', '"0 0 100 114" width="50"')):
            with self.subTest(put=put):
                desktop = self.desktop(svg=SVG.replace(found, put))
                with self.assertRaisesRegex(SystemExit, "cannot convert"):
                    self.imported(desktop)

    def test_refuses_an_icon_too_small_for_the_splash(self):
        with self.assertRaisesRegex(SystemExit, "not a disc large enough"):
            self.imported(self.desktop(medal=500))


class StringsTest(ImportTest):
    def imported(self, entries, taken, own=()):
        catalogue = {"entries": [{"context": "c", **entry} for entry in entries]}
        path, commit = self.repository("web", {
            "src/i18n/ro.desktop.json": json.dumps(catalogue),
            "src/i18n/ro.page.json": json.dumps({"entries": []})})
        self.put(self.app, {
            import_strings.WEB_WORDS: json.dumps([{"context": "c", **entry} for entry in taken]),
            import_strings.APP_WORDS: json.dumps(list(own))})
        self.run_tool(import_strings, "--web", path, "--web-commit", commit)
        found = {}
        for name, data in self.written("strings").items():
            root = xml.etree.ElementTree.fromstring(data)
            found[name.split("/")[-2]] = {
                element.get("name"): {item.get("quantity"): item.text for item in element}
                if element.tag == "plurals" else (element.text, element.get("formatted"))
                for element in root}
        return found["values"], found["values-ro"]

    def one(self, source, translation="o", **taken):
        english, romanian = self.imported([{"source": source, "translation": translation}],
                                          [{"source": source, **taken}])
        return next(iter(english.values())), next(iter(romanian.values()))

    def test_numbers_the_placeholders_by_the_source(self):
        english, romanian = self.one("%2 gives %1 a card", "%1 primește de la %2")
        self.assertEqual(("%2$s gives %1$s a card", None), english)
        self.assertEqual(("%1$s primește de la %2$s", None), romanian)

    def test_writes_plurals_with_their_count_after_the_other_placeholders(self):
        forms = ["%1 are %n carte", "%1 are %n cărți", "%1 are %n de cărți"]
        english, romanian = self.imported(
            [{"source": "%1 has %n card(s)", "forms": forms}],
            [{"source": "%1 has %n card(s)", "one": "%1 has %n card"}])
        name = "c_1_has_n_card_s"
        self.assertEqual({"one": "%1$s has %2$d card", "other": "%1$s has %2$d card(s)"},
                         english[name])
        self.assertEqual({"one": "%1$s are %2$d carte", "few": "%1$s are %2$d cărți",
                          "other": "%1$s are %2$d de cărți"}, romanian[name])

    def test_escapes_what_android_would_read_otherwise(self):
        for text, expected in (
                ("It's \"here\" & <there>", "It\\'s \\\"here\\\" & <there>"),
                ("@home", "\\@home"),
                ("?why", "\\?why"),
                ("a\\b", "a\\\\b"),
                ("one\ntwo\tthree", "one\\ntwo\\tthree"),
                ("two  spaces", '"two  spaces"'),
                (" ends ", '" ends "')):
            with self.subTest(text=text):
                self.assertEqual((expected, None), self.one(text)[0])

    def test_keeps_a_percent_sign(self):
        self.assertEqual(("100%% of %1$s", None), self.one("100% of %1", "%1")[0])
        self.assertEqual(("100%", "false"), self.one("100%")[0])

    def test_takes_the_apps_own_words(self):
        english, romanian = self.imported([], [], [{"name": "own", "en": "Yes", "ro": "Da"}])
        self.assertEqual((("Yes", None), ("Da", None)), (english["own"], romanian["own"]))

    def test_names_a_long_entry_within_bounds_and_apart_from_another(self):
        sources = ["A sentence that goes on " * 6 + end for end in ("here", "there")]
        english, _ = self.imported(
            [{"source": source, "translation": "o"} for source in sources],
            [{"source": source} for source in sources])
        self.assertEqual(2, len(english))
        self.assertLessEqual(max(map(len, english)), 80)

    def test_stops_at_an_entry_it_cannot_write(self):
        plural = {"source": "%n card(s)", "forms": ["a", "b", "c"]}
        for reason, entries, taken, own in (
                ("not in the web app's", [], [{"source": "Gone"}], []),
                ("has no translation", [{"source": "A", "translation": ""}], [{"source": "A"}],
                 []),
                ("translation is missing", [{**plural, "forms": ["a", "", "c"]}],
                 [{"source": "%n card(s)", "one": "%n card"}], []),
                ('needs the English "one"', [plural], [{"source": "%n card(s)"}], []),
                ("is not in the source", [{"source": "%1", "translation": "%2"}],
                 [{"source": "%1"}], []),
                ("two entries", [{"source": "A", "translation": "a"}], [{"source": "A"}],
                 [{"name": "c_a", "en": "A", "ro": "a"}]),
                ("empty in one of", [], [], [{"name": "own", "en": "Yes", "ro": ""}])):
            with self.subTest(reason), self.assertRaisesRegex(SystemExit, reason):
                self.imported(entries, taken, own)


class FixturesTest(ImportTest):
    def sources(self):
        web = self.repository("web", {"tests/look/fixtures/a.json": "{1}",
                                      "tests/look/fixtures/b.json": "{2}",
                                      "tests/look/fixtures/readme.md": "not a state"})
        server = self.repository("server", {"protocol/look/t.json": "{3}"})
        return web, server

    def imported(self, web, server):
        self.run_tool(import_fixtures, "--web", web[0], "--web-commit", web[1],
                      "--server", server[0], "--server-commit", server[1])
        return self.written("fixtures")

    def test_copies_the_states_of_the_commit_whatever_the_checkout_holds(self):
        web, server = self.sources()
        # A newer commit on another branch, and a change that is not committed.
        self.git(web[0], "checkout", "-q", "-b", "other")
        self.repository("web", {"tests/look/fixtures/a.json": "{newer}"})
        self.put(web[0], {"tests/look/fixtures/b.json": "{not committed}"})
        folder = import_fixtures.OUTPUT
        self.assertEqual({f"{folder}/web/a.json": b"{1}", f"{folder}/web/b.json": b"{2}",
                          f"{folder}/server/t.json": b"{3}"}, self.imported(web, server))

    def test_removes_a_state_the_source_no_longer_has(self):
        web, server = self.sources()
        self.imported(web, server)
        (web[0] / "tests/look/fixtures/b.json").unlink()
        newer = self.repository("web", {})
        self.assertNotIn(f"{import_fixtures.OUTPUT}/web/b.json", self.imported(newer, server))
        self.assertFalse((self.app / import_fixtures.OUTPUT / "web/b.json").exists())

    def test_stops_when_a_source_has_no_states(self):
        web, _ = self.sources()
        empty = self.repository("server", {"protocol/readme.md": "no states here"})
        (empty[0] / "protocol/look/t.json").unlink()
        empty = self.repository("server", {})
        with self.assertRaisesRegex(SystemExit, "no .json file"):
            self.imported(web, empty)


class CheckImportsTest(ImportTest):
    def setUp(self):
        super().setUp()
        self.put(self.app, {"list.json": "[]"})
        with contextlib.redirect_stdout(io.StringIO()):
            for name in check_imports.EXPECTED:
                import_common.write(self.app, name, [], {f"{name}/a": b"a"}, owns=[name],
                                    inputs=["list.json"])

    def status(self):
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            return check_imports.main(self.app)

    def test_passes_what_was_written(self):
        self.assertEqual(0, self.status())

    def test_fails_a_changed_file(self):
        self.put(self.app, {"assets/a": "b"})
        self.assertEqual(1, self.status())

    def test_fails_a_missing_file(self):
        (self.app / "strings/a").unlink()
        self.assertEqual(1, self.status())

    def test_fails_a_file_nothing_imported(self):
        self.put(self.app, {"fixtures/more/b": "b"})
        self.assertEqual(1, self.status())

    def test_fails_a_changed_list_of_what_to_import(self):
        self.put(self.app, {"list.json": "[1]"})
        self.assertEqual(1, self.status())

    def test_fails_without_a_manifest(self):
        (self.app / "tools/manifests/fixtures.json").unlink()
        self.assertEqual(1, self.status())

    def test_fails_an_empty_manifest(self):
        self.put(self.app, {"tools/manifests/assets.json": '{"inputs": {}, "files": {}}'})
        self.assertEqual(1, self.status())


if __name__ == "__main__":
    unittest.main()
