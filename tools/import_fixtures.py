#!/usr/bin/env python3
"""Copy the table and sheet states that screenshots are drawn from, for debug builds only.

    python3 tools/import_fixtures.py --web-commit 4d32604 --server-commit 5b55719

They are the web app's tests/look/fixtures and the server's protocol/look, taken as they are.
--web and --server name the two checkouts; without them, those beside this repository. Needs
nothing beyond the standard library.
"""
import sys

import import_common

OUTPUT = "app/src/debug/resources/look"


def main(argv, root=import_common.REPO):
    options = import_common.parser(__doc__, "web", "server").parse_args(argv)
    web = import_common.Source(options, "web")
    server = import_common.Source(options, "server")
    files = {}
    for source, name, folder in ((web, "web", "tests/look/fixtures"),
                                 (server, "server", "protocol/look")):
        for file in source.names(folder, ".json"):
            files[f"{OUTPUT}/{name}/{file}"] = source.read(f"{folder}/{file}")
    import_common.write(root, "fixtures", [web, server], files, owns=[OUTPUT])


if __name__ == "__main__":
    main(sys.argv[1:])
