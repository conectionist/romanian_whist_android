#!/usr/bin/env python3
"""Fail unless Gradle wrote a list of libraries on which something is marked as shipping.

    python3 tools/check_library_list.py dependency-graph-reports

The review of libraries blocks a fault only in what ships, so a list with nothing marked so would
pass everything.
"""
import json
import pathlib
import sys


def shipped(folder):
    """The libraries marked runtime in the lists under folder."""
    found = set()
    for path in pathlib.Path(folder).glob("**/*.json"):
        snapshot = json.loads(path.read_text(encoding="utf-8"))
        for manifest in snapshot.get("manifests", {}).values():
            for library in manifest.get("resolved", {}).values():
                url = library.get("package_url", "")
                if library.get("scope") == "runtime" and url.startswith("pkg:maven/"):
                    found.add(url)
    return found


def main(argv):
    if len(argv) != 1:
        print("usage: check_library_list.py <folder of dependency graphs>", file=sys.stderr)
        return 2
    libraries = shipped(argv[0])
    if not libraries:
        print(f"{argv[0]}: no list of libraries, or none on it ships", file=sys.stderr)
        return 1
    print(f"{len(libraries)} libraries are marked as shipping")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
