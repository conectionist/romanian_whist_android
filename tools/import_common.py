"""What the import tools share: reading a repository at a commit, and writing with a manifest.

The sources are read from git's objects, so a checkout's branch and its changes don't matter.
"""
import argparse
import hashlib
import json
import pathlib
import subprocess

REPO = pathlib.Path(__file__).resolve().parent.parent
MANIFESTS = "tools/manifests"


class Source:
    """One of the other repositories, named as --<name> names it, at one commit."""

    def __init__(self, options, name):
        self.name = name
        self.path = pathlib.Path(getattr(options, name))
        commit = getattr(options, f"{name}_commit")
        self.commit = self.git("rev-parse", "--verify", f"{commit}^{{commit}}").decode().strip()

    def git(self, *arguments):
        command = ["git", "-C", str(self.path), *arguments]
        done = subprocess.run(command, capture_output=True)
        if done.returncode:
            raise SystemExit(f"{self.path}: {done.stderr.decode(errors='replace').strip()}")
        return done.stdout

    def read(self, path):
        return self.git("cat-file", "blob", f"{self.commit}:{path}")

    def names(self, folder, suffix):
        """The files of one folder with this ending, without the folder's name."""
        listed = self.git("ls-tree", "--name-only", self.commit, f"{folder}/").decode().split("\n")
        found = sorted(path.rpartition("/")[2] for path in listed if path.endswith(suffix))
        if not found:
            raise SystemExit(f"{self.path}: no {suffix} file in {folder} at {self.commit}")
        return found


def parser(description, *sources):
    """A parser with --<name> and --<name>-commit for each source repository's name."""
    made = argparse.ArgumentParser(description=description.splitlines()[0])
    for name in sources:
        made.add_argument(f"--{name}", type=pathlib.Path,
                          default=REPO.parent / f"romanian_whist_{name}")
        made.add_argument(f"--{name}-commit", required=True)
    return made


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write(root, name, sources, files, owns=(), inputs=()):
    """Writes files, a dictionary of path to bytes, and the manifest tools/manifests/<name>.json.

    owns names the folders that hold nothing but what is written here, and inputs the files of this
    repository that the output was made from. A file of an earlier run that is no longer written is
    deleted.
    """
    manifest = root / MANIFESTS / f"{name}.json"
    if manifest.is_file():
        for path in json.loads(manifest.read_text(encoding="utf-8"))["files"]:
            if path not in files:
                (root / path).unlink(missing_ok=True)
    for path, data in files.items():
        (root / path).parent.mkdir(parents=True, exist_ok=True)
        (root / path).write_bytes(data)
    content = {
        "sources": {f"romanian_whist_{source.name}": source.commit for source in sources},
        "inputs": {path: digest((root / path).read_bytes()) for path in inputs},
        "owns": sorted(owns),
        "files": {path: digest(data) for path, data in sorted(files.items())},
    }
    manifest.parent.mkdir(parents=True, exist_ok=True)
    manifest.write_text(json.dumps(content, indent=2) + "\n", encoding="utf-8")
    print(f"{name}: {len(files)} files, {sum(map(len, files.values())):,} bytes")
