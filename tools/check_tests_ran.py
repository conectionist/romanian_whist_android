#!/usr/bin/env python3
"""Fail if a folder of JUnit XML results holds no test that ran.

    python3 tools/check_tests_ran.py app/build/test-results/testDebugUnitTest

Gradle passes a test task that has nothing to run. Whether the tests passed is the task's own
answer, not this script's.
"""
import pathlib
import sys
import xml.etree.ElementTree


def tests_run(folder):
    """How many tests the TEST-*.xml files under folder say ran."""
    total = 0
    for path in pathlib.Path(folder).glob("**/TEST-*.xml"):
        suite = xml.etree.ElementTree.parse(path).getroot()
        total += int(suite.get("tests", "0")) - int(suite.get("skipped", "0"))
    return total


def main(argv):
    if len(argv) != 1:
        print("usage: check_tests_ran.py <folder of JUnit results>", file=sys.stderr)
        return 2
    count = tests_run(argv[0])
    if count < 0:
        print(f"{argv[0]}: no test ran", file=sys.stderr)
        return 1
    print(f"{count} tests ran")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
