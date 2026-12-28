#!/usr/bin/env python3
"""Fail if the screenshot check compared nothing, or left a reference uncompared.

    ./gradlew verifyRoborazziDebug
    python3 tools/check_screenshots.py app/build/test-results/roborazzi/debug/results-summary.json \\
        app/src/test/screenshots

Whether the pictures match is the Gradle task's answer. A preview that is no longer found would
leave its reference behind without a word, so this asks that each one was looked at.
"""
import json
import pathlib
import sys

COMPARED = ("unchanged", "changed")


def problems(summary, references):
    if not pathlib.Path(summary).is_file():
        return [f"{summary}: no result of a screenshot check"]
    results = json.loads(pathlib.Path(summary).read_text(encoding="utf-8")).get("results", [])
    compared = {pathlib.Path(result["golden_file_path"]).name
                for result in results if result.get("type") in COMPARED}
    if not compared:
        return [f"{summary}: no screenshot was compared"]
    return [f"{path}: not compared"
            for path in sorted(pathlib.Path(references).glob("**/*.png"))
            if path.name not in compared]


def main(argv):
    if len(argv) != 2:
        print("usage: check_screenshots.py <results-summary.json> <references>", file=sys.stderr)
        return 2
    found = problems(*argv)
    for problem in found:
        print(problem, file=sys.stderr)
    if not found:
        print("Every screenshot reference was compared")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
