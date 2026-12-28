#!/usr/bin/env python3
"""Fail if a comment in the given files and directories is longer than three lines.

A comment says why the code is the way it is, in one to three lines. One that runs longer holds
several reasons, and each belongs above the line it explains (see "Comments" in CLAUDE.md).

    python3 tools/check_comment_length.py app build.gradle.kts

Reads the files check_comment_history.py does, with its tokenizer, so a string is never read as a
comment. Prints one line per comment over three lines, as path:line: N lines, where the line is
the comment's first. Exits 1 if it printed any, and 2 if an argument is missing or holds no such
file.

A comment is a run of comments with no code and no blank line between them, as the other two
checkers group them: an empty // line does not split it, and a comment after code can run on to
the lines below it. Its length runs from its first line to the line its last comment ends on,
so a /* */ block counts to its */. The <!-- --> comments of an XML file are grouped in the same
way, so two on consecutive lines are one.

Needs nothing beyond the standard library.
"""
import sys

from check_comment_history import DEFAULT_ROOTS, run, spans_of

MAX_LINES = 3


def long_comments(path):
    for first, last, _ in spans_of(path):
        length = last - first + 1
        if length > MAX_LINES:
            yield first, f"{length} lines"


def main(roots):
    return run(roots, long_comments, f"are longer than {MAX_LINES} lines.")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:] or DEFAULT_ROOTS))
