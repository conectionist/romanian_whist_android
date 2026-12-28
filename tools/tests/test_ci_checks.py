import base64
import contextlib
import hashlib
import io
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

import check_library_list  # noqa: E402
import check_licences  # noqa: E402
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

    def runner(self, warnings=(), build=200, added="pkg:maven/a/b@1\n", compare=200):
        def run(command, **_):
            path = command[-1]
            if "--paginate" in command:
                return subprocess.CompletedProcess(command, 0, stdout=added)
            if "/contents/" in path:
                status, header = build, ""
            else:
                status = compare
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

    def test_fails_on_any_warning_when_the_base_has_a_build(self):
        for warning in (self.BASE, self.COUNT, self.HEAD, "something new"):
            with self.subTest(warning=warning):
                self.assertEqual(self.check(warnings=[warning]), 1)

    def test_fails_when_github_cannot_answer(self):
        self.assertEqual(self.check(compare=403), 1)
        self.assertEqual(self.check(build=500), 1)

    # first-build exception: begin.
    def test_a_base_without_a_build_may_lack_its_list_only(self):
        self.assertEqual(self.check(build=404, warnings=[self.BASE, self.COUNT]), 0)
        for warning in (self.HEAD, self.COUNT.replace("(1)", "(0)"), "something new"):
            with self.subTest(warning=warning):
                self.assertEqual(self.check(build=404, warnings=[self.BASE, warning]), 1)

    def test_a_base_without_a_build_needs_libraries_from_the_head(self):
        self.assertEqual(self.check(build=404, added="pkg:githubactions/a/b@1\n"), 1)
        self.assertEqual(self.check(build=404, added=""), 1)
    # first-build exception: end.


if __name__ == "__main__":
    unittest.main()
