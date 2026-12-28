#!/usr/bin/env python3
"""Fail if AboutLibraries wrote no list of libraries, or one with a library without a licence.

    ./gradlew :app:exportLibraryDefinitionsRelease
    python3 tools/check_licences.py app/build/generated/aboutLibraries/aboutlibraries.json

The task itself fails on a licence that is not allowed. This checks that it had libraries to judge.
"""
import json
import pathlib
import sys


def problems(path):
    if not pathlib.Path(path).is_file():
        return [f"{path}: no list of libraries"]
    libraries = json.loads(pathlib.Path(path).read_text(encoding="utf-8")).get("libraries", [])
    if not libraries:
        return [f"{path}: the list holds no library"]
    return [f"{library.get('uniqueId')}: no licence"
            for library in libraries if not library.get("licenses")]


def main(argv):
    if len(argv) != 1:
        print("usage: check_licences.py <aboutlibraries.json>", file=sys.stderr)
        return 2
    found = problems(argv[0])
    for problem in found:
        print(problem, file=sys.stderr)
    if not found:
        count = len(json.loads(pathlib.Path(argv[0]).read_text(encoding="utf-8"))["libraries"])
        print(f"{count} libraries, each with a licence")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
