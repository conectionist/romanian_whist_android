#!/usr/bin/env python3
"""Fail if a folder of JUnit XML results holds no hand-written test that ran.

    python3 tools/check_tests_ran.py app/build/test-results/testDebugUnitTest

Gradle passes a test task that has nothing to run. Only tests in the app's own packages count:
Roborazzi's generated screenshot class reports one even when it found no preview, and
check_screenshots.py judges the screenshots. Whether the tests passed is the task's own answer.
"""
import pathlib
import sys
import xml.etree.ElementTree

APP_PACKAGE = "io.github.conectionist.romanianwhist."


def tests_run(folder):
    """How many of the app's own tests the TEST-*.xml files under folder say ran."""
    total = 0
    for path in pathlib.Path(folder).glob("**/TEST-*.xml"):
        for case in xml.etree.ElementTree.parse(path).getroot().iter("testcase"):
            if case.get("classname", "").startswith(APP_PACKAGE) and case.find("skipped") is None:
                total += 1
    return total


def main(argv):
    if len(argv) != 1:
        print("usage: check_tests_ran.py <folder of JUnit results>", file=sys.stderr)
        return 2
    count = tests_run(argv[0])
    if count < 1:
        print(f"{argv[0]}: no hand-written test ran", file=sys.stderr)
        return 1
    print(f"{count} hand-written tests ran")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
