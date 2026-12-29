#!/usr/bin/env python3
"""Fail if the app bundle would download more than its budget to the reference phone.

    ./gradlew bundleRelease
    python3 tools/fetch_bundletool.py app/build/bundletool.jar
    python3 tools/check_size.py --bundletool app/build/bundletool.jar \\
        app/build/outputs/bundle/release/app-release.aab

bundletool builds the APKs that Google Play would serve and estimates their download, signing them
with the debug key only so that they are whole.
"""
import argparse
import pathlib
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PHONE = HERE / "reference_phone.json"
KEYSTORE = HERE.parent / "app" / "debug.keystore"
BUDGET = 15_000_000


def largest_download(output):
    """The MAX column of `bundletool get-size total`, in bytes."""
    lines = [line.strip() for line in output.splitlines() if line.strip()]
    if len(lines) != 2 or lines[0] != "MIN,MAX":
        raise ValueError(f"bundletool gave no size: {output!r}")
    size = int(lines[1].split(",")[1])
    if size <= 0:
        raise ValueError(f"bundletool gave a size of {size}")
    return size


def measure(bundletool, bundle, apks, run):
    java = ["java", "-Xmx1g", "-jar", str(bundletool)]
    run([*java, "build-apks", f"--bundle={bundle}", f"--output={apks}", f"--ks={KEYSTORE}",
         "--ks-pass=pass:android", "--ks-key-alias=androiddebugkey",
         "--key-pass=pass:android"], check=True)
    sizes = run([*java, "get-size", "total", f"--apks={apks}", f"--device-spec={PHONE}"],
                check=True, stdout=subprocess.PIPE, text=True)
    return largest_download(sizes.stdout)


def main(argv, run=subprocess.run):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--bundletool", required=True)
    parser.add_argument("--budget", type=int, default=BUDGET)
    parser.add_argument("bundle")
    options = parser.parse_args(argv)

    if not pathlib.Path(options.bundle).is_file():
        print(f"{options.bundle}: no such bundle", file=sys.stderr)
        return 1
    with tempfile.TemporaryDirectory() as folder:
        size = measure(options.bundletool, options.bundle, pathlib.Path(folder) / "app.apks", run)
    verdict = f"The download is {size:,} bytes, of a budget of {options.budget:,}."
    if size > options.budget:
        print(f"{verdict} It is over.", file=sys.stderr)
        return 1
    print(verdict)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
