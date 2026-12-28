#!/usr/bin/env python3
"""Fail unless every APK verifies and carries the certificate of the committed debug key.

    python3 tools/check_signature.py --apksigner "$ANDROID_HOME/build-tools/36.1.0/apksigner" \\
        app/build/outputs/apk/debug/app-debug.apk app/build/outputs/apk/shrunk/app-shrunk.apk

keytool is taken from the PATH. An APK signed with another key would not install over an earlier
build.
"""
import argparse
import hashlib
import pathlib
import re
import subprocess
import sys

KEYSTORE = pathlib.Path(__file__).resolve().parent.parent / "app" / "debug.keystore"
DIGEST = re.compile(r"certificate SHA-256 digest: ([0-9a-f]{64})$", re.MULTILINE)


def key_digest(keystore, run):
    """The SHA-256 of the debug key's certificate."""
    command = ["keytool", "-exportcert", "-keystore", str(keystore),
               "-storepass", "android", "-alias", "androiddebugkey"]
    certificate = run(command, capture_output=True, check=True).stdout
    return hashlib.sha256(certificate).hexdigest()


def problem(apk, apksigner, expected, run):
    """What is wrong with one APK's signature, or None."""
    if not pathlib.Path(apk).is_file():
        return f"{apk}: no such file"
    result = run([apksigner, "verify", "--print-certs", str(apk)], capture_output=True, text=True)
    if result.returncode != 0:
        return f"{apk}: apksigner rejects it: {(result.stderr or result.stdout).strip()}"
    digests = set(DIGEST.findall(result.stdout))
    if digests != {expected}:
        return f"{apk}: signed with {', '.join(sorted(digests)) or 'no key'}, not {expected}"
    return None


def main(argv, run=subprocess.run):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--apksigner", required=True)
    parser.add_argument("--keystore", default=KEYSTORE)
    parser.add_argument("apk", nargs="+")
    options = parser.parse_args(argv)

    expected = key_digest(options.keystore, run)
    found = [problem(apk, options.apksigner, expected, run) for apk in options.apk]
    for line in filter(None, found):
        print(line, file=sys.stderr)
    if any(found):
        return 1
    print(f"{len(options.apk)} APKs signed with the debug key, {expected}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
