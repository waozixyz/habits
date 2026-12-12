#!/usr/bin/env python3
"""Build the pinned Ziran compiler and install Habits's source providers."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "packaging/toolchain.json"


def source(directory, package, revision):
    if not re.fullmatch(r"(?:ziran|waozi)/[a-z0-9-]+", package) or not re.fullmatch(r"[a-f0-9]{40}", revision):
        raise ValueError(f"Invalid source pin for {package}")
    url = f"https://git.waozi.xyz/{package}/archive/{revision}.tar.gz"
    directory.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=directory.parent) as temporary:
        archive = Path(temporary) / "source.tar.gz"
        subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location", "--retry", "3",
                        url, "-o", archive], check=True)
        with tarfile.open(archive, "r:gz") as tar:
            if tar.pax_headers.get("comment") != revision:
                raise ValueError(f"Unexpected source revision for {package}")
            tar.extractall(temporary, filter="data")
        (Path(temporary) / package.split("/")[1]).replace(directory)


def provider_path(root, name):
    owner, slug = name.split("/")
    return root / "modules" / slug if owner == "ziran" else root / "apps" / name


def prepare(cache):
    pins = MANIFEST.read_bytes()
    pin = json.loads(pins)
    cache = Path(cache).expanduser().resolve() / "habits-toolchain"
    if cache.is_relative_to(ROOT):
        raise ValueError("Toolchain build cache must be outside the project")
    target = cache / hashlib.sha256(pins).hexdigest()
    if not target.exists():
        cache.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=cache) as temporary:
            root = Path(temporary) / "compiler"
            source(root, "ziran/ziran", pin["compiler"])
            for name, revision in {**pin["support"], **pin["providers"]}.items():
                source(provider_path(root, name), name, revision)
            subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=root, check=True, stdout=sys.stderr)
            subprocess.run(["make", "-j2", "build/ziran-compile"], cwd=root, check=True, stdout=sys.stderr)
            root.rename(target)
    return target / "ziran"


def install(tool):
    # Keep the registry lock portable. The UI and shared account adapters need
    # source revisions newer than the published SDK's binary packages.
    subprocess.run([tool, "install"], cwd=ROOT, check=True, stdout=sys.stderr)
    for name in json.loads(MANIFEST.read_text())["providers"]:
        subprocess.run([tool, "link", name, provider_path(tool.parent, name)],
                       cwd=ROOT, check=True, stdout=sys.stderr)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(os.environ.get("XDG_CACHE_HOME", str(Path.home() / ".cache"))))
    parser.add_argument("--install", action="store_true")
    options = parser.parse_args()
    tool = prepare(options.cache)
    if options.install:
        install(tool)
    print(tool)
