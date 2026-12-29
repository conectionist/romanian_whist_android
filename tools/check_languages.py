#!/usr/bin/env python3
"""Fail if Google Play would split the app bundle by language: an install would then hold one
language only, and the app's language may differ from the phone's.

    python3 tools/check_languages.py --bundletool app/build/bundletool.jar \\
        app/build/outputs/bundle/release/app-release.aab

It reads the splitting the bundle asks for, as bundletool shows it.
"""
import argparse
import json
import pathlib
import subprocess
import sys


def keeps_the_languages_together(config):
    """Whether the bundle's configuration turns splitting by language off. Left out, it is on."""
    splits = json.loads(config).get("optimizations", {}).get("splitsConfig", {})
    return any(dimension.get("value") == "LANGUAGE" and dimension.get("negate") is True
               for dimension in splits.get("splitDimension", []))


def main(argv, run=subprocess.run):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--bundletool", required=True)
    parser.add_argument("bundle")
    options = parser.parse_args(argv)

    if not pathlib.Path(options.bundle).is_file():
        print(f"{options.bundle}: no such bundle", file=sys.stderr)
        return 1
    command = ["java", "-Xmx1g", "-jar", options.bundletool, "dump", "config",
               f"--bundle={options.bundle}"]
    # What bundletool says of a failure goes to the log by itself.
    config = run(command, check=True, stdout=subprocess.PIPE, text=True).stdout
    if not keeps_the_languages_together(config):
        print(f"{options.bundle}: it would be split by language", file=sys.stderr)
        return 1
    print("The bundle is not split by language.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
