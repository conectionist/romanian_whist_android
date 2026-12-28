#!/usr/bin/env python3
"""Fail unless the app's 64-bit native libraries work with memory pages of 16 KB.

    ./gradlew bundleRelease assembleShrunk
    python3 tools/check_page_size.py --zipalign "$ANDROID_HOME/build-tools/36.1.0/zipalign" \\
        app/build/outputs/bundle/release/app-release.aab \\
        app/build/outputs/apk/shrunk/app-shrunk.apk

Every loadable segment of each arm64-v8a and x86_64 .so file in the bundle has to be aligned to
16 KB or more, and zipalign has to find the libraries stored in the APK on 16 KB boundaries. A
bundle with no library for one of the two, or an APK with none, fails: nothing was checked.
"""
import argparse
import pathlib
import struct
import subprocess
import sys
import zipfile

PAGE = 16 * 1024
ABIS = ("arm64-v8a", "x86_64")
PT_LOAD = 1


def load_alignments(data):
    """The alignment of each loadable segment of a 64-bit ELF file. Raises ValueError for
    anything else."""
    if data[:4] != b"\x7fELF" or len(data) < 64:
        raise ValueError("not an ELF file")
    if data[4] != 2 or data[5] not in (1, 2):
        raise ValueError("not a 64-bit library")
    order = "<" if data[5] == 1 else ">"
    (table,) = struct.unpack_from(order + "Q", data, 32)
    entry_size, entries = struct.unpack_from(order + "HH", data, 54)
    alignments = []
    for index in range(entries):
        try:
            header = struct.unpack_from(order + "IIQQQQQQ", data, table + index * entry_size)
        except struct.error:
            raise ValueError("its table of segments is cut short") from None
        if header[0] == PT_LOAD:
            alignments.append(header[-1])
    if not alignments:
        raise ValueError("no loadable segment")
    return alignments


def libraries(archive):
    """(ABI, path) of each 64-bit library in a bundle or an APK."""
    for path in archive.namelist():
        parts = path.split("/")
        if len(parts) >= 3 and parts[-3] == "lib" and parts[-2] in ABIS and path.endswith(".so"):
            yield parts[-2], path


def bundle_problems(bundle):
    with zipfile.ZipFile(bundle) as archive:
        found = list(libraries(archive))
        problems = [f"{bundle}: no .so file for {abi}"
                    for abi in ABIS if abi not in {each for each, _ in found}]
        for _, path in found:
            try:
                smallest = min(load_alignments(archive.read(path)))
            except ValueError as error:
                problems.append(f"{path}: {error}")
                continue
            if smallest < PAGE:
                problems.append(f"{path}: a segment is aligned to {smallest} bytes, not {PAGE}")
    return problems


def apk_problems(apk, zipalign, run):
    with zipfile.ZipFile(apk) as archive:
        if not any(libraries(archive)):
            return [f"{apk}: no 64-bit .so file for zipalign to check"]
    # Without -v a failure does not say which file is out of place.
    command = [zipalign, "-c", "-v", "-P", "16", "4", str(apk)]
    result = run(command, capture_output=True, text=True)
    if result.returncode != 0:
        misplaced = [line.strip() for line in result.stdout.splitlines() if "(BAD" in line]
        return [f"{apk}: zipalign rejects it: {'; '.join(misplaced) or result.stderr.strip()}"]
    return []


def main(argv, run=subprocess.run):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--zipalign", required=True)
    parser.add_argument("bundle")
    parser.add_argument("apk")
    options = parser.parse_args(argv)

    missing = [path for path in (options.bundle, options.apk) if not pathlib.Path(path).is_file()]
    if missing:
        for path in missing:
            print(f"{path}: no such file", file=sys.stderr)
        return 1
    problems = bundle_problems(options.bundle)
    problems += apk_problems(options.apk, options.zipalign, run)
    for problem in problems:
        print(problem, file=sys.stderr)
    if problems:
        return 1
    print("The 64-bit libraries are aligned for 16 KB pages, in the bundle and in the APK")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
