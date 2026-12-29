#!/usr/bin/env python3
"""Fail if a build for players holds the table states that screenshots are drawn from.

    ./gradlew assembleDebug assembleShrunk bundleRelease
    python3 tools/check_debug_only.py app/build/outputs/apk/debug/app-debug.apk \\
        app/build/outputs/bundle/release/app-release.aab \\
        app/build/outputs/apk/shrunk/app-shrunk.apk

The states are the files the fixtures' manifest lists. The first archive is the debug app, which
has to hold every one, so that a changed layout of the archives can't pass for their absence.
"""
import argparse
import json
import sys
import zipfile

from import_common import MANIFESTS, REPO

# The folder Gradle takes the files from. Their paths under it are their paths in an archive.
RESOURCES = "app/src/debug/resources/"


def held(archive, names):
    """Those of the names that the APK or bundle holds, at its root or under a module's."""
    with zipfile.ZipFile(archive) as opened:
        entries = opened.namelist()
    return {name for name in names
            if any(entry == name or entry.endswith(f"/{name}") for entry in entries)}


def main(argv, root=REPO):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("debug")
    parser.add_argument("others", nargs="+")
    options = parser.parse_args(argv)

    manifest = json.loads((root / MANIFESTS / "fixtures.json").read_text(encoding="utf-8"))
    names = {path.removeprefix(RESOURCES) for path in manifest["files"]}
    if not names:
        print("The fixtures' manifest lists no file.", file=sys.stderr)
        return 1
    failed = False
    missing = names - held(options.debug, names)
    if missing:
        print(f"{options.debug}: lacks {len(missing)} of the {len(names)} states, "
              f"such as {min(missing)}", file=sys.stderr)
        failed = True
    for archive in options.others:
        found = held(archive, names)
        if found:
            print(f"{archive}: holds {len(found)} of the states, such as {min(found)}",
                  file=sys.stderr)
            failed = True
    if not failed:
        print(f"The {len(names)} states are in the debug app and in no other build.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
