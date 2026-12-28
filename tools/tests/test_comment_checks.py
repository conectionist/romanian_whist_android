import contextlib
import io
import pathlib
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

import check_comment_caps  # noqa: E402
import check_comment_history  # noqa: E402
import check_comment_length  # noqa: E402


def comments(source):
    """Each comment of a Kotlin source as (first line, last line, words)."""
    return [(first, last, " ".join(words.split()))
            for first, last, words in check_comment_history.kotlin_comment_spans(source)]


class KotlinTokenizerTest(unittest.TestCase):
    def test_line_and_block_comments_are_found(self):
        source = "val a = 1 // one\n\n/** two */\nfun b() = 2\n"
        self.assertEqual(comments(source), [(1, 1, "one"), (3, 3, "two")])

    def test_block_comments_nest(self):
        source = "/* a /* b */ still a comment */ val x = 1\n// next\n"
        self.assertEqual(
            comments(source), [(1, 1, "a /* b */ still a comment"), (2, 2, "next")])

    def test_slashes_in_a_string_are_not_a_comment(self):
        source = 'val url = "https://example.org/* not one */"\n'
        self.assertEqual(comments(source), [])

    def test_slashes_in_a_raw_string_are_not_a_comment(self):
        source = 'val a = """\n// not one "quoted" /*\n"""\nval b = """c""""\n// one\n'
        self.assertEqual(comments(source), [(5, 5, "one")])

    def test_a_template_may_hold_strings_braces_and_comments(self):
        source = 'val a = "x ${ if (y) "}//" else run { "{" } } // not one"\n// one\n'
        self.assertEqual(comments(source), [(2, 2, "one")])
        source = 'val a = "x ${ y /* inside */ }"\nval b = """${"//"}"""\n'
        self.assertEqual(comments(source), [(1, 1, "inside")])

    def test_a_multi_dollar_string_takes_fewer_dollars_and_a_brace_as_text(self):
        source = 'val a = $$"cost ${" // one\nval b = $$$"""a $${ "b\n""" // two\n'
        self.assertEqual([words for _, _, words in comments(source)], ["one", "two"])

    def test_a_multi_dollar_string_opens_a_template_with_its_own_dollars(self):
        source = 'val a = $$"x $${ y /* inside */ } // not one"\n// one\n'
        self.assertEqual(comments(source), [(1, 1, "inside"), (2, 2, "one")])
        source = 'val b = $$"""$$${"//"} $${ z /* deeper */ }"""\n'
        self.assertEqual(comments(source), [(1, 1, "deeper")])

    def test_a_quote_in_a_char_literal_opens_no_string(self):
        source = "val q = '\"' // one\nval s = '\\'' // two\nval u = '\\u0022' // three\n"
        self.assertEqual([words for _, _, words in comments(source)], ["one", "two", "three"])

    def test_a_backticked_name_is_no_comment(self):
        self.assertEqual(comments("fun `reads http://host`() = 1\n"), [])


class HistoryTest(unittest.TestCase):
    def found(self, comment):
        return bool(check_comment_history.HISTORY.search(comment))

    def test_references_to_a_plan_are_found(self):
        for comment in ("phase 7", "Phase 7a adds this", "part 7a", "parts 2", "see §4.1",
                        "§ 4", "section 4.1", "as D19 says", "needs W5", "PR #3", "PR 12",
                        "pull request 4", "finding 2"):
            with self.subTest(comment=comment):
                self.assertTrue(self.found(comment))

    def test_a_bare_issue_number_is_found(self):
        for comment in ("fixes #12", "(#3)", "see #106.", "#7, again", "[#40]", "#1234"):
            with self.subTest(comment=comment):
                self.assertTrue(self.found(comment))

    def test_colours_anchors_and_other_projects_issues_pass(self):
        for comment in ("#333", "#000", "#1C110A", "#C9A45C", "#123456", "#80000000", "#FFF",
                        "takahirom/roborazzi#768", "faq.html#3", "(#113-emulators)", "&#8203;",
                        "C#"):
            with self.subTest(comment=comment):
                self.assertFalse(self.found(comment))

    def test_ordinary_words_pass(self):
        for comment in ("RULES.md section 2", "RULES.md §2", "part of the window", "a W3C colour",
                        "the 3D look", "a w600dp window", "the phase of the moon"):
            with self.subTest(comment=comment):
                self.assertFalse(self.found(comment))


class CapsTest(unittest.TestCase):
    def test_emphasis_is_found(self):
        self.assertEqual(check_comment_caps.shouted("NEVER call this, DON'T"), ["NEVER", "DON'T"])

    def test_acronyms_names_and_quotations_pass(self):
        comment = 'the APK\'s URL, SERVER_URL, #FFF, RULES.md, MAX( and "STOP"'
        self.assertEqual(check_comment_caps.shouted(comment), [])


class ScriptTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = pathlib.Path(folder.name)

    def write(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    def run_script(self, script, *roots):
        with contextlib.redirect_stdout(io.StringIO()) as out, \
                contextlib.redirect_stderr(io.StringIO()):
            status = script.main([str(root) for root in roots or (self.root,)])
        return status, out.getvalue()

    def test_a_long_comment_fails_and_three_lines_pass(self):
        self.write("A.kt", "// one\n// two\n// three\nval a = 1\n\n// apart\n")
        self.assertEqual(self.run_script(check_comment_length)[0], 0)
        path = self.write("B.kt", "/**\n * one\n * two\n */\nval b = 1\n")
        self.assertEqual(self.run_script(check_comment_length), (1, f"{path}:1: 4 lines\n"))

    def test_xml_comments_are_checked(self):
        path = self.write("res/values/a.xml", "<a>\n<!-- one\ntwo\nthree\nNOW, phase 2 -->\n</a>\n")
        self.assertEqual(self.run_script(check_comment_length), (1, f"{path}:2: 4 lines\n"))
        self.assertEqual(self.run_script(check_comment_caps), (1, f"{path}:2: NOW\n"))
        status, out = self.run_script(check_comment_history)
        self.assertEqual(status, 1)
        self.assertIn("phase 2", out)

    def test_build_scripts_are_checked_and_build_output_is_not(self):
        self.write("build/Generated.kt", "// SHOUTED\n")
        self.write(".gradle/Cached.kt", "// SHOUTED\n")
        script = self.write("build.gradle.kts", "// quiet\n")
        self.assertEqual(self.run_script(check_comment_caps)[0], 0)
        self.assertEqual(self.run_script(check_comment_caps, script)[0], 0)

    def test_nothing_to_check_is_an_error(self):
        self.write("notes.md", "nothing")
        for script in (check_comment_caps, check_comment_history, check_comment_length):
            with self.subTest(script=script.__name__):
                self.assertEqual(self.run_script(script)[0], 2)
                self.assertEqual(self.run_script(script, self.root / "missing")[0], 2)
                self.assertEqual(self.run_script(script, self.root / "notes.md")[0], 2)


if __name__ == "__main__":
    unittest.main()
