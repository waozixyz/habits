#!/usr/bin/env python3
"""Exercise Habits storage and the real screens on a private display."""
import os
from pathlib import Path
import select
import signal
import subprocess
import tempfile
import time

root = Path(__file__).resolve().parents[3] / "ziran"
env = dict(os.environ, HARMONY_DESKTOP_RECOVERY="0", XMODIFIERS="@im=none", LC_ALL="C.UTF-8")
for key in ("DISPLAY", "WAYLAND_DISPLAY", "XAUTHORITY", "DBUS_SESSION_BUS_ADDRESS"):
    env.pop(key, None)
# Without folders of its own a test would open the user's records and sync them.
private = tempfile.TemporaryDirectory(prefix="habits-tests-")
for key in ("DATA", "CONFIG", "STATE"):
    env[f"XDG_{key}_HOME"] = f"{private.name}/{key.lower()}"

subprocess.run(
    ["./tools/refuse-user-data", "./ziran", "run", "../waozi/habits/tests/history.ts"],
    cwd=root, env=env, check=True, timeout=180,
)

subprocess.run(
    ["./tools/refuse-user-data", "./ziran", "run", "../waozi/habits/tests/quick-ticks.ts"],
    cwd=root, env=env, check=True, timeout=180,
)

subprocess.run(
    ["./tools/refuse-user-data", "./ziran", "run", "../waozi/habits/tests/two-devices.ts"],
    cwd=root, env=env, check=True, timeout=180,
)

subprocess.run(
    ["./tools/refuse-user-data", "./ziran", "run", "../waozi/habits/tests/backup.ts"],
    cwd=root, env=env, check=True, timeout=180,
)

subprocess.run(
    ["python3", str(Path(__file__).with_name("older-app.py"))],
    env=env, check=True, timeout=420,
)

subprocess.run(
    ["./tools/refuse-user-data", "./ziran", "run", "../waozi/habits/tests/list-rows.ts"],
    cwd=root, env=env, check=True, timeout=180,
)

subprocess.run(
    ["./tools/refuse-user-data", "./ziran", "run", "../waozi/habits/tests/links-protocol.ts"],
    cwd=root, env=env, check=True, timeout=180,
)

with tempfile.TemporaryDirectory(prefix="habits-breeze-audit-") as data:
    subprocess.run(
        ["./tools/refuse-user-data", "./ziran", "run", "../waozi/habits/tests/offline-account.ts"],
        cwd=root, env=dict(env, XDG_DATA_HOME=data), check=True, timeout=180,
    )
    subprocess.run(
        ["./tools/refuse-user-data", "./ziran", "run", "../waozi/habits/tests/breeze-audit.ts"],
        cwd=root, env=dict(env, XDG_DATA_HOME=data), check=True, timeout=180,
    )
    subprocess.run(
        ["./tools/refuse-user-data", "./ziran", "run", "../waozi/habits/tests/breeze-layouts.ts"],
        cwd=root, env=dict(env, XDG_DATA_HOME=data), check=True, timeout=180,
    )

display = subprocess.Popen(
    ["Xvfb", "-displayfd", "1", "-screen", "0", "1280x1024x24", "-nolisten", "tcp"],
    env=env, stdout=subprocess.PIPE, text=True,
)
app = None
try:
    env["DISPLAY"] = ":" + display.stdout.readline().strip()
    app = subprocess.Popen(
        ["./tools/refuse-user-data", "stdbuf", "-oL", "./ziran", "run", "../waozi/habits/tests/ui.tsx"],
        cwd=root, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        start_new_session=True,
    )
    deadline = time.monotonic() + 180
    tail = b""
    passed = False
    while time.monotonic() < deadline:
        ready, _, _ = select.select([app.stdout], [], [], 1)
        if ready:
            chunk = os.read(app.stdout.fileno(), 8192)
            if not chunk:
                break
            tail = (tail + chunk)[-12000:]
            if b"PASS Habits layout" in tail:
                passed = True
                break
        if app.poll() is not None:
            break
    if not passed:
        print(tail.decode(errors="replace"))
        raise SystemExit("Habits UI tests failed or timed out")
    print("PASS Habits layout, row window, fixed headings and Statistics")
finally:
    if app is not None:
        try:
            os.killpg(app.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        app.wait(timeout=10)
    display.terminate()
    display.wait(timeout=10)

with tempfile.TemporaryDirectory(prefix="habits-history-interaction-") as artifacts:
    subprocess.run(
        ["python3", str(Path(__file__).with_name("history-interaction.py")),
         "--artifacts", artifacts],
        cwd=Path(__file__).resolve().parents[1], env=env, check=True, timeout=240,
    )
