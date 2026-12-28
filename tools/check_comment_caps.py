#!/usr/bin/env python3
"""Fail if a comment in the given files and directories has a word in capitals. Capitals for
emphasis make every comment shout, so the warnings that matter do not stand out (see "Comments"
in CLAUDE.md).

    python3 tools/check_comment_caps.py app build.gradle.kts

Reads the files check_comment_history.py does, with its tokenizer, so a string is never read as a
comment. Prints one line per comment that holds such a word, as path:line: words, where the line
is the comment's first. Exits 1 if it printed any, and 2 if an argument is missing or holds no
such file.

A word is two or more capital letters, which may hold an apostrophe: DON'T. Only ASCII capitals
are checked. These pass:

- an acronym in ACRONYMS, or its possessive: AI'S. Add a real one to the list; reword anything
  else;
- a word touching a letter, a digit or _, after :, . or #, or before ::, ( or a file extension,
  taken for part of an identifier, a file name, a colour or a call: SERVER_URL, RULES.md, #FFF,
  MAX(;
- anything in double quotes or backticks, which is a quotation: "TRUMP", `LAYOUTS`. A comment
  with an odd number of one of the two marks has that mark's quotations checked too, because a
  stray mark would pair every later one wrongly.

Needs nothing beyond the standard library.
"""
import re
import sys

from check_comment_history import DEFAULT_ROOTS, run, spans_of

ACRONYMS = frozenset(
    "AA AI API APK ASCII CI DP DPI HTTP HTTPS ID JSON JVM MB OK PNG QR SDK SVG UI URL UTF XML"
    .split())

# Not beside a letter, a digit, _, :: or a dot that starts a file extension, not after a #, and
# not a call: those are identifiers, file names and colours. An apostrophe only between letters.
WORD = re.compile(r"(?<![A-Za-z0-9_:.#])[A-Z](?:'?[A-Z])+(?![A-Za-z0-9_(]|::|\.[a-z])")

QUOTATIONS = {'"': r'"[^"]*"', "`": r"`[^`]*`"}


def unquoted(comment):
    """The comment without the quotations of each mark it holds an even number of."""
    paired = [pattern for mark, pattern in QUOTATIONS.items() if comment.count(mark) % 2 == 0]
    return re.sub("|".join(paired), " ", comment) if paired else comment


def shouted(comment):
    """The words in capitals that are not acronyms, in the order they appear."""
    words = WORD.findall(unquoted(comment))
    return [word for word in words if word.removesuffix("'S") not in ACRONYMS]


def findings(path):
    for line, _, comment in spans_of(path):
        words = shouted(comment)
        if words:
            yield line, " ".join(words)


def main(roots):
    return run(roots, findings, "use capitals for emphasis.")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:] or DEFAULT_ROOTS))
