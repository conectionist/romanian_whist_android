import base64
import contextlib
import hashlib
import http.client
import io
import json
import pathlib
import struct
import subprocess
import sys
import tempfile
import unittest
import urllib.error
import zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

import check_debug_only  # noqa: E402
import check_languages  # noqa: E402
import check_library_list  # noqa: E402
import check_licences  # noqa: E402
import check_page_size  # noqa: E402
import check_screenshots  # noqa: E402
import check_signature  # noqa: E402
import check_size  # noqa: E402
import check_snapshots  # noqa: E402
import check_tests_ran  # noqa: E402
import fetch_bundletool  # noqa: E402


class ScriptTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = pathlib.Path(folder.name)

    def write(self, name, content):
        path = self.folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(content, bytes):
            path.write_bytes(content)
        else:
            path.write_text(content, encoding="utf-8")
        return path

    def status(self, script, *arguments, **options):
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            return script.main([str(argument) for argument in arguments], **options)


class TestsRanTest(ScriptTest):
    OWN = "io.github.conectionist.romanianwhist.net.ProtocolTest"
    SCREENSHOT = "com.github.takahirom.roborazzi.RoborazziPreviewParameterizedTests"
    # What Gradle writes for the screenshot class when it found no preview.
    PLACEHOLDER = "Gradle Test Run :app:testDebugUnitTest"

    def results(self, *cases):
        """A result file holding (class, whether it was skipped) test cases."""
        body = "".join(
            f'<testcase classname="{name}">{"<skipped/>" if skipped else ""}</testcase>'
            for name, skipped in cases)
        skips = sum(skipped for _, skipped in cases)
        self.write("TEST-a.xml",
                   f'<testsuite tests="{len(cases)}" skipped="{skips}">{body}</testsuite>')

    def test_passes_when_a_test_of_the_app_ran(self):
        self.results((self.OWN, False), (self.OWN, True), (self.SCREENSHOT, False))
        self.assertEqual(self.status(check_tests_ran, self.folder), 0)
        self.assertEqual(check_tests_ran.tests_run(self.folder), 1)

    def test_fails_when_none_ran(self):
        self.assertEqual(self.status(check_tests_ran, self.folder), 1)
        self.results((self.OWN, True))
        self.assertEqual(self.status(check_tests_ran, self.folder), 1)

    def test_the_screenshot_class_alone_is_no_test(self):
        for name in (self.PLACEHOLDER, self.SCREENSHOT):
            with self.subTest(name=name):
                self.results((name, False))
                self.assertEqual(self.status(check_tests_ran, self.folder), 1)


class ScreenshotsTest(ScriptTest):
    def check(self, *results):
        summary = self.write("summary.json", json.dumps({"results": [
            {"golden_file_path": f"/elsewhere/{name}", "type": kind} for name, kind in results]}))
        self.write("references/a.png", "")
        return self.status(check_screenshots, summary, self.folder / "references")

    def test_passes_when_every_reference_was_compared(self):
        self.assertEqual(self.check(("a.png", "unchanged")), 0)
        self.assertEqual(self.check(("a.png", "changed")), 0)

    def test_fails_when_nothing_was_compared(self):
        self.assertEqual(self.check(), 1)
        self.assertEqual(self.check(("a.png", "recorded")), 1)
        missing = self.folder / "no.json"
        self.assertEqual(self.status(check_screenshots, missing, self.folder), 1)

    def test_fails_when_a_reference_was_left_out(self):
        self.assertEqual(self.check(("b.png", "unchanged")), 1)


class LicencesTest(ScriptTest):
    def listed(self, *libraries):
        return self.write("aboutlibraries.json", json.dumps({"libraries": list(libraries)}))

    def test_passes_a_list_of_licensed_libraries(self):
        path = self.listed({"uniqueId": "a:b", "licenses": ["Apache-2.0"]})
        self.assertEqual(self.status(check_licences, path), 0)

    def test_fails_without_a_list_a_library_or_a_licence(self):
        self.assertEqual(self.status(check_licences, self.folder / "none.json"), 1)
        self.assertEqual(self.status(check_licences, self.listed()), 1)
        path = self.listed({"uniqueId": "a:b", "licenses": []})
        self.assertEqual(self.status(check_licences, path), 1)


class SignatureTest(ScriptTest):
    CERTIFICATE = b"a certificate"

    def runner(self, digest, returncode=0):
        def run(command, **_):
            if command[0] == "keytool":
                return subprocess.CompletedProcess(command, 0, stdout=self.CERTIFICATE)
            output = f"Signer #1 certificate SHA-256 digest: {digest}\n" if digest else ""
            return subprocess.CompletedProcess(command, returncode, stdout=output, stderr="bad")
        return run

    def check(self, run, apk):
        return self.status(check_signature, "--apksigner", "apksigner", apk, run=run)

    def test_passes_the_debug_key_alone(self):
        apk = self.write("a.apk", "")
        expected = hashlib.sha256(self.CERTIFICATE).hexdigest()
        self.assertEqual(self.check(self.runner(expected), apk), 0)
        self.assertEqual(self.check(self.runner("0" * 64), apk), 1)
        self.assertEqual(self.check(self.runner(None), apk), 1)
        self.assertEqual(self.check(self.runner(expected, returncode=1), apk), 1)
        self.assertEqual(self.check(self.runner(expected), self.folder / "no.apk"), 1)


class SizeTest(ScriptTest):
    def runner(self, sizes):
        def run(command, **_):
            return subprocess.CompletedProcess(command, 0, stdout=sizes)
        return run

    def check(self, sizes):
        bundle = self.write("app.aab", "")
        return self.status(check_size, "--bundletool", "b.jar", "--budget", "100", bundle,
                           run=self.runner(sizes))

    def test_holds_the_largest_download_to_the_budget(self):
        self.assertEqual(self.check("MIN,MAX\n90,100\n"), 0)
        self.assertEqual(self.check("MIN,MAX\n90,101\n"), 1)

    def test_fails_without_a_size_or_a_bundle(self):
        for output in ("", "MIN,MAX\n", "MIN,MAX\n0,0\n"):
            with self.subTest(output=output), self.assertRaises(ValueError):
                self.check(output)
        self.assertEqual(self.status(check_size, "--bundletool", "b.jar", self.folder / "no.aab"), 1)


def elf(align, segment=1, bits=2):
    """A little-endian ELF file of one segment, a loadable one unless said otherwise."""
    header = b"\x7fELF" + bytes([bits, 1, 1]) + bytes(9)
    header += struct.pack("<HHIQQQIHHHHHH", 3, 183, 1, 0, 64, 0, 0, 64, 56, 1, 0, 0, 0)
    return header + struct.pack("<IIQQQQQQ", segment, 5, 0, 0, 0, 0, 0, align)


class PageSizeTest(ScriptTest):
    GOOD = {"base/lib/arm64-v8a/a.so": elf(0x4000), "base/lib/x86_64/a.so": elf(0x10000)}

    def archive(self, name, files):
        path = self.folder / name
        with zipfile.ZipFile(path, "w") as archive:
            for file, content in files.items():
                archive.writestr(file, content)
        return path

    def check(self, bundled=None, packed=("lib/arm64-v8a/a.so",), zipalign=0):
        bundle = self.archive("app.aab", self.GOOD if bundled is None else bundled)
        apk = self.archive("app.apk", dict.fromkeys(packed, b""))

        def run(command, **_):
            return subprocess.CompletedProcess(command, zipalign, stdout="FAILED", stderr="")
        return self.status(check_page_size, "--zipalign", "zipalign", bundle, apk, run=run)

    def test_passes_aligned_64_bit_libraries(self):
        self.assertEqual(self.check(), 0)
        self.assertEqual(self.check({**self.GOOD, "base/lib/armeabi-v7a/a.so": elf(0x1000)}), 0)

    def test_fails_on_segments_of_4_kb(self):
        self.assertEqual(self.check({**self.GOOD, "base/lib/x86_64/b.so": elf(0x1000)}), 1)

    def test_fails_without_a_library_for_each_64_bit_abi(self):
        self.assertEqual(self.check({}), 1)
        self.assertEqual(self.check({"base/lib/arm64-v8a/a.so": elf(0x4000)}), 1)

    def test_fails_on_what_it_cannot_read_as_a_64_bit_library(self):
        cut_short = elf(0x4000)[:80]
        for content in (b"junk", elf(0x4000, bits=1), elf(0x4000, segment=4), cut_short):
            with self.subTest(content=content[:8]):
                self.assertEqual(self.check({**self.GOOD, "base/lib/x86_64/b.so": content}), 1)

    def test_fails_when_zipalign_does_or_had_no_library(self):
        self.assertEqual(self.check(zipalign=1), 1)
        self.assertEqual(self.check(packed=()), 1)

    def test_names_the_files_zipalign_finds_out_of_place(self):
        apk = self.archive("app.apk", {"lib/arm64-v8a/a.so": b""})

        def run(command, **_):
            out = "  87 res/a.png (OK)\n 883 lib/arm64-v8a/a.so (BAD - 883)\n"
            return subprocess.CompletedProcess(command, 1, stdout=out, stderr="")
        (problem,) = check_page_size.apk_problems(apk, "zipalign", run)
        self.assertTrue(problem.endswith("zipalign rejects it: 883 lib/arm64-v8a/a.so (BAD - 883)"))

    def test_fails_without_the_bundle_or_the_apk(self):
        there = self.archive("there.zip", self.GOOD)
        for files in ((self.folder / "no.aab", there), (there, self.folder / "no.apk")):
            with self.subTest(files=files):
                status = self.status(check_page_size, "--zipalign", "zipalign", *files)
                self.assertEqual(status, 1)


class LanguagesTest(ScriptTest):
    def check(self, *dimensions):
        config = json.dumps({"optimizations": {"splitsConfig": {"splitDimension": dimensions}}})

        def run(command, **_):
            return subprocess.CompletedProcess(command, 0, stdout=config)
        return self.status(check_languages, "--bundletool", "b.jar", self.write("app.aab", ""),
                           run=run)

    def test_passes_a_bundle_that_keeps_the_languages_together(self):
        self.assertEqual(self.check({"value": "LANGUAGE", "negate": True}), 0)

    def test_fails_a_bundle_that_would_be_split_by_language(self):
        self.assertEqual(self.check(), 1)
        self.assertEqual(self.check({"value": "LANGUAGE"}), 1)
        self.assertEqual(self.check({"value": "ABI", "negate": True}), 1)

    def test_fails_without_the_bundle(self):
        status = self.status(check_languages, "--bundletool", "b.jar", self.folder / "no.aab")
        self.assertEqual(status, 1)


class DebugOnlyTest(ScriptTest):
    STATES = ["look/web/menu.json", "look/server/bidding.json"]

    def archive(self, name, entries):
        path = self.folder / name
        with zipfile.ZipFile(path, "w") as archive:
            for entry in entries:
                archive.writestr(entry, "")
        return path

    def check(self, debug, *others, listed=None):
        listed = self.STATES if listed is None else listed
        files = {f"app/src/debug/resources/{state}": "" for state in listed}
        self.write("tools/manifests/fixtures.json", json.dumps({"files": files}))
        archives = [self.archive("debug.apk", debug)]
        archives += [self.archive(f"{index}.zip", other) for index, other in enumerate(others)]
        return self.status(check_debug_only, *archives, root=self.folder)

    def test_passes_states_in_the_debug_app_alone(self):
        self.assertEqual(self.check(self.STATES, ["classes.dex"], ["base/root/a.json"]), 0)

    def test_fails_a_state_in_an_apk_or_a_bundle(self):
        self.assertEqual(self.check(self.STATES, [], ["look/web/menu.json"]), 1)
        self.assertEqual(self.check(self.STATES, ["base/root/look/server/bidding.json"], []), 1)

    def test_fails_when_the_debug_app_lacks_a_state(self):
        self.assertEqual(self.check(self.STATES[:1], []), 1)

    def test_fails_when_no_state_is_listed(self):
        self.assertEqual(self.check([], [], listed={}), 1)


class BundletoolTest(ScriptTest):
    DIGEST = hashlib.sha256(b"jar").hexdigest()

    def fetch(self, downloaded):
        def download(_):
            if downloaded is None:
                raise AssertionError("nothing needed downloading")
            return downloaded
        target = self.folder / "tools" / "bundletool.jar"
        fetch_bundletool.fetch(target, download=download, sha256=self.DIGEST)
        return target

    def test_keeps_only_a_download_with_the_known_checksum(self):
        with self.assertRaises(ValueError):
            self.fetch(b"other")
        self.assertFalse((self.folder / "tools" / "bundletool.jar").exists())
        self.assertEqual(self.fetch(b"jar").read_bytes(), b"jar")

    def test_keeps_the_named_version_and_replaces_another(self):
        target = self.write("tools/bundletool.jar", b"jar")
        self.assertEqual(self.fetch(None).read_bytes(), b"jar")
        target.write_bytes(b"older")
        self.assertEqual(self.fetch(b"jar").read_bytes(), b"jar")
        target.write_bytes(b"older")
        with self.assertRaises(ValueError):
            self.fetch(b"other")
        self.assertFalse(target.exists())

    def fetch_from(self, *answers):
        """Fetches, each try getting the next answer: the bytes, or the error it raises."""
        answers, self.waits = list(answers), []

        def download(_):
            answer = answers.pop(0)
            if isinstance(answer, Exception):
                raise answer
            return answer
        fetch_bundletool.fetch(self.folder / "bundletool.jar", download=download,
                               sha256=self.DIGEST, sleep=self.waits.append)

    def test_tries_again_after_a_refusal_waiting_longer_each_time(self):
        refused = urllib.error.HTTPError("url", 403, "Forbidden", {}, None)
        self.fetch_from(refused, http.client.IncompleteRead(b"j"), b"jar")
        self.assertEqual(self.waits, [10, 30])

    def test_gives_up_after_the_last_wait(self):
        with self.assertRaises(urllib.error.URLError):
            self.fetch_from(*[urllib.error.URLError("unreachable")] * 4)
        self.assertEqual(self.waits, [10, 30, 90])

    def test_does_not_try_again_for_a_file_that_is_not_there(self):
        missing = urllib.error.HTTPError("url", 404, "Not Found", {}, None)
        with self.assertRaises(urllib.error.HTTPError):
            self.fetch_from(missing, b"jar")
        self.assertEqual(self.waits, [])

    def test_does_not_try_again_after_a_wrong_checksum(self):
        # A second try would get the right file.
        with self.assertRaises(ValueError):
            self.fetch_from(b"other", b"jar")


class LibraryListTest(ScriptTest):
    def snapshot(self, scope, url="pkg:maven/a/b@1"):
        resolved = {url: {"package_url": url, "scope": scope}}
        self.write("job.json", json.dumps({"manifests": {":app": {"resolved": resolved}}}))

    def test_passes_a_list_with_a_shipped_library(self):
        self.snapshot("runtime")
        self.assertEqual(self.status(check_library_list, self.folder), 0)

    def test_fails_without_a_list_or_a_shipped_library(self):
        self.assertEqual(self.status(check_library_list, self.folder), 1)
        self.snapshot("development")
        self.assertEqual(self.status(check_library_list, self.folder), 1)


class SnapshotsTest(ScriptTest):
    BASE = "No snapshots were found for the base SHA base."
    COUNT = ("The number of snapshots compared for the base SHA (0) and the head SHA (1) do not"
             " match. You may see unexpected additions in the diff.")
    HEAD = "No snapshots were found for the head SHA head."

    def runner(self, warnings=(), status=200):
        def run(command, **_):
            header = base64.b64encode("\n".join(warnings).encode()).decode()
            response = (f"HTTP/2.0 {status} X\r\n"
                        f"X-Github-Dependency-Graph-Snapshot-Warnings: {header}\r\n\r\n[]")
            return subprocess.CompletedProcess(command, 0, stdout=response, stderr="")
        return run

    def check(self, **answers):
        return self.status(check_snapshots, "--repo", "o/r", "--base", "base", "--head", "head",
                           run=self.runner(**answers))

    def test_passes_without_a_warning(self):
        self.assertEqual(self.check(), 0)

    def test_fails_on_any_warning(self):
        for warning in (self.BASE, self.COUNT, self.HEAD, "something new"):
            with self.subTest(warning=warning):
                self.assertEqual(self.check(warnings=[warning]), 1)

    def test_fails_when_github_cannot_answer(self):
        self.assertEqual(self.check(status=403), 1)


if __name__ == "__main__":
    unittest.main()
