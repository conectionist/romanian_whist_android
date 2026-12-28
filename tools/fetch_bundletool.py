#!/usr/bin/env python3
"""Download bundletool to the given path and check it against its known SHA-256.

    python3 tools/fetch_bundletool.py app/build/bundletool.jar

A file already there is kept if it is that version's, and replaced if not.
"""
import hashlib
import http.client
import pathlib
import sys
import time
import urllib.error
import urllib.request

VERSION = "1.18.3"
SHA256 = "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29"
URL = ("https://github.com/google/bundletool/releases/download/"
       f"{VERSION}/bundletool-all-{VERSION}.jar")
# GitHub refuses a download now and then. The timeout holds for each read and for each of the
# file host's four addresses, so four tries that cannot connect take 160 s, and 290 s with the
# waits, inside the five minutes of the workflow's step. A download that only crawls is not bounded.
TIMEOUT = 10
WAITS = (10, 30, 90)
# What no wait changes: the file is not there.
GONE = (404, 410)
# What a refused, broken or timed out connection raises.
NETWORK_ERRORS = (OSError, http.client.HTTPException)


def download(url):
    with urllib.request.urlopen(url, timeout=TIMEOUT) as response:
        return response.read()


def download_patiently(url, download, sleep):
    for wait in WAITS:
        try:
            return download(url)
        except NETWORK_ERRORS as error:
            if isinstance(error, urllib.error.HTTPError) and error.code in GONE:
                raise
            print(f"{url}: {error}. Trying again in {wait} s", file=sys.stderr)
            sleep(wait)
    return download(url)


def fetch(target, download=download, sha256=SHA256, sleep=time.sleep):
    """Leaves the named jar at target. Raises ValueError, and leaves no file, when what was
    downloaded is another one."""
    target = pathlib.Path(target)
    if target.is_file() and hashlib.sha256(target.read_bytes()).hexdigest() == sha256:
        return
    target.unlink(missing_ok=True)
    data = download_patiently(URL, download, sleep)
    digest = hashlib.sha256(data).hexdigest()
    if digest != sha256:
        raise ValueError(f"{URL}: SHA-256 is {digest}, not {sha256}")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)


def main(argv):
    if len(argv) != 1:
        print("usage: fetch_bundletool.py <path for the jar>", file=sys.stderr)
        return 2
    try:
        fetch(argv[0])
    except (ValueError, *NETWORK_ERRORS) as error:
        print(error, file=sys.stderr)
        return 1
    print(f"bundletool {VERSION} is at {argv[0]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
