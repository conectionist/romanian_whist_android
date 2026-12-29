#!/usr/bin/env python3
"""Fail if what the import tools wrote was changed afterwards.

    python3 tools/check_imports.py

Each tool's manifest, in tools/manifests, lists what it wrote with each file's SHA-256. A file that
differs or is gone, one more file in a folder the tool owns, a changed list the output was made
from, and a manifest that is absent or lists nothing all fail. No other repository is needed.
"""
import json
import sys

from import_common import MANIFESTS, REPO, digest

EXPECTED = ("assets", "fixtures", "strings")


def problems(root, name):
    manifest = root / MANIFESTS / f"{name}.json"
    if not manifest.is_file():
        return [f"{manifest}: there is no manifest"]
    content = json.loads(manifest.read_text(encoding="utf-8"))
    if not content.get("files"):
        return [f"{manifest}: it lists no file"]
    found = []
    for path, expected in {**content["inputs"], **content["files"]}.items():
        if not (root / path).is_file():
            found.append(f"{path}: missing")
        elif digest((root / path).read_bytes()) != expected:
            found.append(f"{path}: changed since it was imported")
    for folder in content["owns"]:
        for file in sorted((root / folder).rglob("*")):
            path = file.relative_to(root).as_posix()
            if file.is_file() and path not in content["files"]:
                found.append(f"{path}: not imported, in a folder that holds imports only")
    return found


def main(root=REPO):
    found = [problem for name in EXPECTED for problem in problems(root, name)]
    for problem in found:
        print(problem, file=sys.stderr)
    if not found:
        print(f"The imports are as they were written: {', '.join(EXPECTED)}")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
