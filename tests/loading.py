#!/usr/bin/env python3
"""Run tests/loading.tsx on a private display with folders of its own.

Usage: tests/loading.py [PICTURE], which keeps a picture of the turning circle.
"""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

root = Path(__file__).resolve().parents[1]
ziran = root.parents[1] / "ziran"
with tempfile.TemporaryDirectory(prefix="hl.", dir="/tmp") as folder:
    app = Path(folder, "loading")
    subprocess.run([ziran / "ziran", "build", "tests/loading.tsx", "--target", "native", "-o", app],
                   cwd=root, check=True, stdout=subprocess.DEVNULL)
    picture = f"sleep 1.2; import -window root {folder}/home/circle.png" if len(sys.argv) > 1 else ""
    script = f"""stdbuf -oL {app} > {folder}/log 2>&1 & app=$!
until xdotool search --onlyvisible --name 'Habits loading' > /dev/null 2>&1; do
  kill -0 $app 2> /dev/null || break; sleep 0.1; done
{picture}
for i in $(seq 300); do
  grep -q '^DONE all' {folder}/log && break; kill -0 $app 2> /dev/null || break; sleep 0.1; done
kill $app 2> /dev/null; cat {folder}/log"""
    result = subprocess.run([ziran / "tools/private-app", "-s", "-screen 0 390x760x24", "--folder", f"{folder}/home",
                             "bash", "-c", script], capture_output=True, text=True, timeout=120)
    if picture:
        shutil.copy(f"{folder}/home/circle.png", sys.argv[1])
print("\n".join(l for l in result.stdout.splitlines() if "EGL" not in l and l))
if "DONE all" not in result.stdout:
    raise SystemExit("The loading test did not complete\n" + result.stderr[-1500:])
