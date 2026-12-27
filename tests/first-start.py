#!/usr/bin/env python3
"""Start Habits on empty profiles; each must get the five starter habits.

Usage: tests/first-start.py [STARTS]

The language and the starter habits are saved in the same moment, in either
order, so one start proves little. Six at a time also vary the order.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
ziran = root.parents[1] / "ziran/ziran"
starts = int(sys.argv[1]) if len(sys.argv) > 1 else 24
with tempfile.TemporaryDirectory(prefix="hf.", dir="/tmp") as folder:
    app = Path(folder, "app")
    subprocess.run([ziran / "ziran", "build", "tests/first-start.tsx", "--target", "native", "-o", app],
                   cwd=root, check=True, stdout=subprocess.DEVNULL)

    def start(number):
        home = f"{folder}/{number}"
        script = f"""stdbuf -oL {app} > {home}/log 2>&1 & app=$!
for i in $(seq 200); do grep -q '^STARTED' {home}/log && break; sleep 0.1; done
kill $app; grep '^STARTED' {home}/log"""
        result = subprocess.run([ziran / "tools/private-app", "-s", "-screen 0 400x710x24", "--folder", home,
                                 "bash", "-c", script], capture_output=True, text=True, timeout=90)
        found = [l for l in result.stdout.splitlines() if l.startswith("STARTED")]
        return found[0] if found else "did not start"

    with ThreadPoolExecutor(6) as pool:
        results = list(pool.map(start, range(starts)))
wrong = [r for r in results if r != "STARTED WITH 5"]
if wrong:
    raise SystemExit(f"{len(wrong)} of {starts} starts: {sorted(set(wrong))}")
print(f"PASS {starts} first starts with five habits")
