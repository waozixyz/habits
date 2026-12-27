#!/usr/bin/env python3
"""Take a picture of every Habits dialog on a private display.

Usage: tests/dialogs.py OUTPUT_DIRECTORY [ZIRAN]

Runs tests/dialogs.tsx at 360x640 and 400x760, in the light and the dark
system theme, and writes OUTPUT_DIRECTORY/<size>-<theme>-<dialog>.png.
"""
import os
from pathlib import Path
import select
import shutil
import subprocess
import sys
import tempfile
import time

if len(sys.argv) not in (2, 3):
    raise SystemExit(__doc__)
out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
ziran = sys.argv[2] if len(sys.argv) == 3 else "../../ziran/ziran/ziran"
habits = Path(__file__).resolve().parents[1]
base = dict(os.environ, HARMONY_DESKTOP_RECOVERY="0", XMODIFIERS="@im=none", LC_ALL="C.UTF-8")
for key in ("DISPLAY", "WAYLAND_DISPLAY", "XAUTHORITY", "DBUS_SESSION_BUS_ADDRESS",
            "GNOME_KEYRING_CONTROL", "SSH_AUTH_SOCK", "GPG_AGENT_INFO"):
    base.pop(key, None)
failed = False
for width, height, theme in ((360, 640, "light"), (360, 640, "dark"),
                             (400, 760, "light"), (400, 760, "dark")):
    size = "%dx%d" % (width, height)
    home = tempfile.mkdtemp(prefix="hd.", dir="/tmp")
    # Toolchains and caches stay the user's; app data, settings and the
    # runtime directory are private to this run.
    env = dict(base, XDG_RUNTIME_DIR=home, XDG_DATA_HOME=home + "/d",
               XDG_CONFIG_HOME=home + "/c", XDG_STATE_HOME=home + "/s")
    if theme == "dark":
        env["GTK_THEME"] = "Adwaita:dark"
    os.chmod(home, 0o700)
    display = subprocess.Popen(
        ["Xvfb", "-displayfd", "1", "-screen", "0", "%sx24" % size, "-nolisten", "tcp"],
        env=env, stdout=subprocess.PIPE, text=True)
    app = None
    try:
        env["DISPLAY"] = ":" + display.stdout.readline().strip()
        app = subprocess.Popen(
            ["../../ziran/ziran/tools/refuse-user-data", "stdbuf", "-oL", ziran, "run", "tests/dialogs.tsx"], cwd=habits, env=env,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, start_new_session=True)
        deadline = time.monotonic() + 300
        pending, fitted, shots, done = b"", False, 0, False
        while time.monotonic() < deadline and not done:
            if not fitted:
                found = subprocess.run(["xdotool", "search", "--onlyvisible", "--name", "Habits dialogs"],
                                       env=env, capture_output=True, text=True).stdout.split()
                if found:
                    subprocess.run(["xdotool", "windowsize", found[-1], str(width), str(height),
                                    "windowmove", found[-1], "0", "0"], env=env)
                    fitted = True
            ready, _, _ = select.select([app.stdout], [], [], 0.25)
            if not ready:
                if app.poll() is not None:
                    break
                continue
            chunk = os.read(app.stdout.fileno(), 8192)
            if not chunk:
                break
            pending += chunk
            while b"\n" in pending:
                line, pending = pending.split(b"\n", 1)
                text = line.decode(errors="replace")
                if text.startswith("SHOT "):
                    name = "%s-%s-%s.png" % (size, theme, text[5:].strip())
                    subprocess.run(["import", "-window", "root", str(out / name)], env=env, check=True)
                    shots += 1
                elif text == "DONE":
                    done = True
                elif "local package link" not in text:
                    print(text)
        print("%s %s: %d pictures%s" % (size, theme, shots, "" if done else ", NOT FINISHED"))
        failed = failed or not done
    finally:
        if app is not None and app.poll() is None:
            os.killpg(app.pid, 15)
            app.wait()
        display.terminate()
        display.wait()
        shutil.rmtree(home, ignore_errors=True)
sys.exit(1 if failed else 0)
