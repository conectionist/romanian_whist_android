#!/usr/bin/env python3
"""Fail if GitHub lacks the list of libraries for either side of a pull request.

    GH_TOKEN=... python3 tools/check_snapshots.py --repo owner/name --base <sha> --head <sha>

GitHub's dependency review only mentions a missing list, in a header of its comparison, and passes.
"""
import argparse
import base64
import re
import subprocess
import sys

WARNINGS = "x-github-dependency-graph-snapshot-warnings"


def get(run, path):
    """(status, headers, body) of one GitHub API request."""
    result = run(["gh", "api", "-i", path], capture_output=True, text=True)
    head, _, body = result.stdout.replace("\r\n", "\n").partition("\n\n")
    status_line, *header_lines = head.split("\n")
    status = re.match(r"HTTP/\S+ (\d+)", status_line)
    if not status:
        raise RuntimeError(f"gh api {path}: {result.stderr.strip()}")
    headers = {name.lower(): value.strip()
               for name, _, value in (line.partition(":") for line in header_lines)}
    return int(status.group(1)), headers, body


def missing(run, repo, base, head):
    """GitHub's warnings about the comparison, one a line."""
    status, headers, body = get(run, f"repos/{repo}/dependency-graph/compare/{base}...{head}")
    if status != 200:
        raise RuntimeError(f"GitHub cannot compare the two: {status} {body.strip()}")
    text = base64.b64decode(headers.get(WARNINGS, "")).decode("utf-8")
    return [line.strip() for line in text.splitlines() if line.strip()]


# first-build exception: begin. Remove it once master holds a Gradle build.
def has_build(run, repo, commit):
    status, _, body = get(run, f"repos/{repo}/contents/settings.gradle.kts?ref={commit}")
    if status not in (200, 404):
        raise RuntimeError(f"GitHub cannot say what {commit} holds: {status} {body.strip()}")
    return status == 200


def about_the_base_only(warning):
    return bool(re.match(
        r"No snapshots were found for the base SHA\b"
        r"|The number of snapshots compared for the base SHA \(0\) and the head SHA"
        r" \([1-9][0-9]*\) do not match\b", warning))


def head_has_libraries(run, repo, base, head):
    """With nothing to compare against, the head's own libraries show as added."""
    added = run(["gh", "api", "--paginate", f"repos/{repo}/dependency-graph/compare/{base}...{head}",
                 "--jq", '.[] | select(.change_type == "added") | .package_url'],
                capture_output=True, text=True, check=True)
    return any(url.startswith("pkg:maven/") for url in added.stdout.split())
# first-build exception: end.


def main(argv, run=subprocess.run):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo", required=True)
    parser.add_argument("--base", required=True)
    parser.add_argument("--head", required=True)
    options = parser.parse_args(argv)
    repo, base, head = options.repo, options.base, options.head

    try:
        warnings = missing(run, repo, base, head)
        # first-build exception: begin.
        if not has_build(run, repo, base):
            print("The base has no Gradle build, so it has no list to compare with.")
            warnings = [warning for warning in warnings if not about_the_base_only(warning)]
            if not head_has_libraries(run, repo, base, head):
                warnings.append("The comparison shows no library of this pull request.")
        # first-build exception: end.
    except RuntimeError as error:
        print(error, file=sys.stderr)
        return 1
    for warning in warnings:
        print(warning, file=sys.stderr)
    if warnings:
        return 1
    print("GitHub has the lists for both sides.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
