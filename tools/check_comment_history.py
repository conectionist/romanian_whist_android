#!/usr/bin/env python3
"""Fail if a comment in the given files and directories refers to the project's history.

A comment says why the code is the way it is. Plan sections, phases, parts, decisions, pull
requests and review findings are history, and history goes in the commit message (see "Comments"
in CLAUDE.md).

    python3 tools/check_comment_history.py app build.gradle.kts

With no argument it checks the app and the root's build scripts. Reads .kt, .kts and .xml files.
Prints one line per comment that holds a reference, as path:line: text, where the line is the
comment's first. Exits 1 if it printed any, and 2 if an argument is missing or holds no such file.

A number after # is taken for an issue or a pull request, unless it reads as a colour (six or eight
digits, or three or four of the same one, as in #333) or is joined to what is around it, as in
another project's takahirom/roborazzi#768, an address's faq.html#3 or a link's #12-phases.

"RULES.md section 2" passes: the rules are not history. A comment that trips the check by accident
("the D8 dexer") is cheaper to reword than to teach the pattern about.

Needs nothing beyond the standard library.
"""
import pathlib
import re
import sys

KOTLIN_SUFFIXES = (".kt", ".kts")
SUFFIXES = (*KOTLIN_SUFFIXES, ".xml")
DEFAULT_ROOTS = ["app", "build.gradle.kts", "settings.gradle.kts"]

HISTORY = re.compile(
    r"\b(?:[Pp]hases?|PHASES?) (?:[0-9]+[a-z]?|[A-Z][0-9]?[a-z]?)\b"
    r"|\b(?:[Pp]arts?|PARTS?) [0-9]+[a-z]?\b"
    r"|(?<!RULES\.md )\b(?:[Ss]ections?|SECTIONS?) [0-9]"
    r"|(?<!RULES\.md )§ ?[0-9]"
    r"|\b[DW][0-9]+\b"
    r"|\bPRs? ?#?[0-9]"
    r"|\b(?:[Pp]ull [Rr]equests?|PULL REQUESTS?) #?[0-9]"
    r"|\b(?:[Ff]indings?|FINDINGS?) #?[0-9]"
    r"|(?<![\w/.&#-])#(?!(?P<grey>[0-9])(?P=grey){2,3}\b|[0-9]{6}\b|[0-9]{8}\b)"
    r"[0-9]+\b(?!-[A-Za-z])"
)

BLOCK_EDGE = re.compile(r"/\*|\*/")
CHARACTER = re.compile(r"'(?:\\u[0-9A-Fa-f]{4}|\\.|[^'\\\n])'")
XML_COMMENT = re.compile(r"<!--(.*?)-->", re.DOTALL)


def block_end(text, start):
    """The end of the block comment at start. Kotlin's block comments nest."""
    depth = 0
    for edge in BLOCK_EDGE.finditer(text, start):
        depth += 1 if edge.group() == "/*" else -1
        if depth == 0:
            return edge.end()
    return len(text)


def template_opening(text, quote_at):
    """What starts a template in the string whose quote is at quote_at: as many dollars as stand
    before the quote, or one if none do, and a brace."""
    first = quote_at
    while first > 0 and text[first - 1] == "$":
        first -= 1
    return "$" * max(1, quote_at - first) + "{"


def string_end(text, start, quote, found):
    """The end of the string whose text begins at start, after its closing quote. A template's
    code is read as code, because it may hold strings and comments of its own."""
    opening = template_opening(text, start - len(quote))
    index = start
    while index < len(text):
        if text.startswith(opening, index):
            index = code_end(text, index + len(opening), found)
        elif text.startswith(quote, index):
            # A raw string may end in quotes of its own, so it closes at the last three of a run.
            while quote == '"""' and text.startswith('"', index + 3):
                index += 1
            return index + len(quote)
        elif quote == '"' and text[index] == "\\":
            index += 2
        else:
            index += 1
    return index


def code_end(text, start, found):
    """Reads Kotlin from start, adding the (start, end) of each comment to found. Returns after the
    brace that closes a template, or at the end of the text."""
    index, depth = start, 0
    while index < len(text):
        if text.startswith("//", index):
            end = text.find("\n", index)
            end = len(text) if end < 0 else end
            found.append((index, end))
            index = end
        elif text.startswith("/*", index):
            end = block_end(text, index)
            found.append((index, end))
            index = end
        elif text.startswith('"""', index):
            index = string_end(text, index + 3, '"""', found)
        elif text[index] == '"':
            index = string_end(text, index + 1, '"', found)
        elif text[index] == "'":
            character = CHARACTER.match(text, index)
            index = character.end() if character else index + 1
        elif text[index] == "`":
            end = text.find("`", index + 1)
            index = len(text) if end < 0 else end + 1
        else:
            if text[index] == "{":
                depth += 1
            elif text[index] == "}":
                if depth == 0 and start > 0:
                    return index + 1
                depth -= 1
            index += 1
    return index


def text_of(comment):
    """The words of one Kotlin comment, without its markers."""
    if comment.startswith("//"):
        return comment.lstrip("/")
    body = comment[2:].removesuffix("*/")
    return " ".join(line.strip().lstrip("*") for line in body.split("\n"))


def comment_spans(text, comments):
    """Each comment as (first line, last line, text), from the (start, end, words) of every
    comment token. Tokens on consecutive lines with no code between them are one comment, but a
    token on its own line joins a trailing comment only in the column that one started in."""
    first, last, parts, end, column = 0, 0, [], 0, None
    for start, stop, words in comments:
        line_start = text.rfind("\n", 0, start) + 1
        between = text[end:start]
        if parts and (between.strip() or between.count("\n") > 1
                      or ("\n" in between and column is not None
                          and start - line_start != column)):
            yield first, last, " ".join(parts)
            parts = []
        if not parts:
            first = text.count("\n", 0, start) + 1
            column = start - line_start if text[line_start:start].strip() else None
        parts.append(words)
        last = text.count("\n", 0, stop - 1) + 1
        end = stop
    if parts:
        yield first, last, " ".join(parts)


def kotlin_comment_spans(text):
    """The comments of Kotlin source as (first line, last line, text), so a reference split over
    two lines, or by an empty // line, is found whole."""
    found = []
    code_end(text, 0, found)
    # A comment in a template is found before the template ends, so the order is already right.
    return comment_spans(text, ((a, b, text_of(text[a:b])) for a, b in found))


def xml_comment_spans(text):
    """The <!-- --> comments of an XML file as (first line, last line, text)."""
    matches = XML_COMMENT.finditer(text)
    return comment_spans(text, ((m.start(), m.end(), m.group(1)) for m in matches))


def spans_of(path):
    text = path.read_text(encoding="utf-8")
    return xml_comment_spans(text) if path.suffix == ".xml" else kotlin_comment_spans(text)


def files_in(root):
    """The files to check under root, which may be one itself. Build output is left out."""
    path = pathlib.Path(root)
    if path.is_file():
        return [path] if path.suffix in SUFFIXES else []
    return sorted(
        file for file in path.rglob("*")
        if file.suffix in SUFFIXES and file.is_file()
        and not any(part == "build" or part.startswith(".")
                    for part in file.relative_to(path).parts[:-1]))


def run(roots, findings, summary):
    """Prints path:line: finding for each of findings(path), and gives the exit status."""
    count = 0
    for root in roots:
        paths = files_in(root)
        if not paths:
            print(f"{root}: no {', '.join(SUFFIXES)} file to check", file=sys.stderr)
            return 2
        for path in paths:
            for line, finding in findings(path):
                print(f"{path}:{line}: {finding}")
                count += 1
    if count:
        print(f"\n{count} comment(s) {summary} See 'Comments' in CLAUDE.md.", file=sys.stderr)
    return 1 if count else 0


def references(path):
    for line, _, comment in spans_of(path):
        comment = " ".join(comment.split())
        found = HISTORY.search(comment)
        if found:
            start = max(0, found.start() - 30)
            yield line, f"...{comment[start:found.end() + 30]}..."


def main(roots):
    return run(roots, references, "refer to project history.")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:] or DEFAULT_ROOTS))
