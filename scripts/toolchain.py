#!/usr/bin/env python3
"""Build the pinned Ziran compiler and install Habits's locked packages."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import tempfile
import tomllib

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "packaging/toolchain.json"
# The SDK repositories that are not modules, and where the SDK keeps them.
PARTS = {"ziran/ziran-compiler": "src/compiler", "ziran/zx-runtime": "zx-runtime",
         "ziran/zx-runner": "zx-runner", "ziran/zx-spec": "spec/zx-spec",
         "ziran/ziran-ui": "src/ui", "ziran/ziran-platform": "src/platform"}
COMPILER_PARTS = {"ziran/ziran-compiler-" + name: "frontends/" + name
                  for name in ("c99", "go", "java", "kotlin", "lua", "pascalscript", "python", "typescript")}
COMPILER_PARTS["ziran/ziran-compiler-jvm"] = "shared/jvm"


def git(directory, *arguments):
    subprocess.run(["git", "-C", directory, *arguments], check=True, stdout=sys.stderr)


def fetch(directory, package, revision, *options):
    for attempt in range(3):
        try:
            return git(directory, "fetch", "--quiet", *options, f"https://git.waozi.xyz/{package}.git", revision)
        except subprocess.CalledProcessError:
            if attempt == 2:
                raise


def source(root, package, revision):
    """Write the files of one commit, without its repository."""
    if not re.fullmatch(r"(?:ziran|waozi)/[a-z0-9-]+", package) or not re.fullmatch(r"[a-f0-9]{40}", revision):
        raise ValueError(f"Invalid source pin for {package}")
    directory = root if package == "ziran/ziran" else provider_path(root, package)
    # Headers in src/platform link to zx-runner. Preserve the SDK layout in
    # each private staging area so the data filter checks the SDK boundary.
    relative = directory.relative_to(root)
    prefix = relative.as_posix() + "/" if relative.parts else ""
    # Fetch with git. Gitea asks archive downloads for a browser cookie.
    directory.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=directory.parent) as temporary:
        repository, archive, tree = (Path(temporary) / name for name in ("git", "source.tar", "source"))
        repository.mkdir()
        git(repository, "init", "--quiet", "--bare")
        fetch(repository, package, revision, "--depth", "1")
        git(repository, "archive", "--prefix=" + prefix, "-o", archive, revision)
        with tarfile.open(archive) as tar:
            tar.extractall(tree, filter="data")
        # A repository keeps an empty folder where it holds another one.
        if directory.exists():
            directory.rmdir()
        (tree / relative).replace(directory)


def checkout(directory, package, revision):
    """Fetch one commit; ziran install reads each [sources] package from Git."""
    new = not directory.exists()
    if new:
        directory.mkdir(parents=True)
        git(directory, "init", "--quiet")
    elif not subprocess.run(["git", "-C", directory, "cat-file", "-e", revision + "^{commit}"],
                            stderr=subprocess.DEVNULL).returncode:
        return
    fetch(directory, package, revision, *(["--depth", "1"] if new else []))
    if new:
        git(directory, "-c", "advice.detachedHead=false", "checkout", "--quiet", revision)


def provider_path(root, name):
    owner, slug = name.split("/")
    if name in PARTS:
        return root / PARTS[name]
    if name in COMPILER_PARTS:
        return root / "src/compiler" / COMPILER_PARTS[name]
    return root / "modules" / slug if owner == "ziran" else root / "apps" / name


def locked():
    packages = json.loads((ROOT / "ziran.lock").read_text())["packages"]
    return {name: package["commit"] for name, package in sorted(packages.items())}


def pin(sdk, revision):
    """Record the commits of one SDK commit and of this project's lock."""
    def read(*arguments):
        return subprocess.check_output(["git", "-C", sdk, *arguments], text=True)

    links = {line.split()[3]: line.split()[2] for line in read("ls-tree", "-r", revision).splitlines()
             if line.startswith("160000")}
    support = {name: links.pop(path) for name, path in PARTS.items()}
    compiler = support["ziran/ziran-compiler"]
    tree = read("-C", "src/compiler", "ls-tree", "-r", compiler)
    nested = {row.split()[3]: row.split()[2] for row in tree.splitlines() if row.startswith("160000")}
    if set(nested) != set(COMPILER_PARTS.values()):
        raise SystemExit("Update COMPILER_PARTS for this SDK's compiler repositories")
    support.update({name: nested[path] for name, path in COMPILER_PARTS.items()})
    versions = json.loads(read("show", revision + ":modules/versions.json"))
    support.update({"ziran/" + name: commit for name, commit in versions.items()})
    providers = locked()
    different = [name for name, commit in providers.items()
                 if name.startswith("ziran/") and support.pop(name, None) != commit]
    if different:
        raise SystemExit("ziran.lock and the SDK name different commits: " + ", ".join(sorted(different)))
    pins = {"compiler": read("rev-parse", revision + "^{commit}").strip(), "support": dict(sorted(support.items())),
            "providers": providers}
    MANIFEST.write_text(json.dumps(pins, indent=2) + "\n")


def prepare_compiler_cache():
    # F-Droid reuses the recipe from its previous release. Make would otherwise
    # create ziran/ with GitLab's group-writable defaults before the compiler
    # checks it. Leave any existing directory and its permissions untouched.
    home = os.environ.get("XDG_CACHE_HOME")
    if home and Path(home).is_absolute():
        (Path(home) / "ziran").mkdir(mode=0o700, parents=True, exist_ok=True)


def prepare(cache):
    manifest = MANIFEST.read_bytes()
    pins = json.loads(manifest)
    providers = locked()
    different = sorted(name for name, _ in pins["providers"].items() ^ providers.items())
    if different:
        raise SystemExit("packaging/toolchain.json does not match ziran.lock: " + ", ".join(dict.fromkeys(different))
                         + "\nRun scripts/toolchain.py --pin with the SDK commit of the lock.")
    cache = Path(cache).expanduser().resolve() / "habits-toolchain"
    if cache.is_relative_to(ROOT):
        raise ValueError("Toolchain build cache must be outside the project")
    prepare_compiler_cache()
    target = cache / hashlib.sha256(manifest).hexdigest()
    if not target.exists():
        cache.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=cache) as temporary:
            root = Path(temporary) / "compiler"
            source(root, "ziran/ziran", pins["compiler"])
            with ThreadPoolExecutor(6) as downloads:
                sources = {**pins["support"], **providers}
                # Archive extraction replaces the parent directory before its children can be written.
                source(root, "ziran/ziran-compiler", sources.pop("ziran/ziran-compiler"))
                list(downloads.map(lambda item: source(root, *item), sources.items()))
            subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=root, check=True, stdout=sys.stderr)
            subprocess.run(["make", "-j2", "build/ziran-compile"], cwd=root, check=True, stdout=sys.stderr)
            root.rename(target)
    return target / "ziran"


def install(tool):
    # [sources] names the repositories next to this checkout. Install takes the
    # locked commits from them and never changes their files.
    commits = locked()
    paths = tomllib.loads((ROOT / "ziran.toml").read_text())["sources"]
    with ThreadPoolExecutor(6) as downloads:
        list(downloads.map(lambda item: checkout(ROOT / item[1], item[0], commits[item[0]]),
                           ((name, path) for name, path in paths.items() if name in commits)))
    subprocess.run([tool, "install"], cwd=ROOT, check=True, stdout=sys.stderr)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(os.environ.get("XDG_CACHE_HOME", str(Path.home() / ".cache"))))
    parser.add_argument("--install", action="store_true")
    parser.add_argument("--pin", metavar="COMMIT", help="record this SDK commit and the commits of ziran.lock")
    parser.add_argument("--sdk", type=Path, default=ROOT / "../../ziran/ziran", help="the SDK checkout that --pin reads")
    options = parser.parse_args()
    if options.pin:
        pin(options.sdk, options.pin)
        raise SystemExit
    tool = prepare(options.cache)
    if options.install:
        install(tool)
    print(tool)
