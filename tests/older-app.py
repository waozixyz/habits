#!/usr/bin/env python3
"""Habits of released versions and this one on one made-up account, with no network.

Puts this tree and the released ones, from git, in a temporary folder and runs
older-app.ts there: its devices use the real sync code of each version."""
import io
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

PROJECT = Path(__file__).resolve().parents[1]
ZIRAN = PROJECT.parents[1] / "ziran/ziran"
RUN = os.environ.get("ZIRAN", str(ZIRAN / "ziran"))
# The Habits in Breeze 2.1.67 and in 2.3.2.
RELEASED = {"v267": "b7c0bdc62fc86fa9ee206756af7ed7fc19e240ee",
            "v232": "d6e2afe2f073eea7872f1ffc37d644cda3d1889c"}
PACKAGE = ("ziran.toml", "ziran.lock", "zx-package.json", "tsconfig.json")


def unpack(revision, target):
    data = subprocess.run(["git", "archive", revision], cwd=PROJECT, check=True,
                          capture_output=True).stdout
    with tarfile.open(fileobj=io.BytesIO(data)) as archive:
        archive.extractall(target, filter="data")


with tempfile.TemporaryDirectory(prefix="habits-older-app-") as folder:
    root = Path(folder)
    habits = root / "waozi/habits"
    habits.mkdir(parents=True)
    (root / "ziran").mkdir()
    (root / "ziran/ziran").symlink_to(ZIRAN)
    (root / "waozi/entity").symlink_to(PROJECT.parent / "entity")
    unpack("HEAD", habits)
    # What is not committed yet is tested as well.
    for part in ("data", "tests"):
        subprocess.run(["cp", "-r", str(PROJECT / part), str(habits)], check=True)
    if (PROJECT / "ziran.local.toml").exists():
        subprocess.run(["cp", str(PROJECT / "ziran.local.toml"), str(habits)], check=True)
    for name, revision in RELEASED.items():
        unpack(revision, habits / name)
        for file in PACKAGE:
            (habits / name / file).unlink(missing_ok=True)
    env = dict(os.environ, HARMONY_DESKTOP_RECOVERY="0", LC_ALL="C.UTF-8")
    for key in ("DISPLAY", "WAYLAND_DISPLAY", "XAUTHORITY", "DBUS_SESSION_BUS_ADDRESS"):
        env.pop(key, None)
    for key in ("DATA", "CONFIG", "STATE"):
        env[f"XDG_{key}_HOME"] = f"{folder}/{key.lower()}"
    subprocess.run([RUN, "install"], cwd=habits, env=env, check=True, timeout=180,
                   stdout=subprocess.DEVNULL)
    sys.exit(subprocess.run([str(ZIRAN / "tools/refuse-user-data"), RUN, "run",
                             "tests/older-app.ts"], cwd=habits, env=env, timeout=240).returncode)
