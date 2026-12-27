#!/usr/bin/env python3
"""Activate production history controls with real input on a private X server."""
import argparse
import json
import os
from pathlib import Path
import select
import signal
import subprocess
import tempfile
import time

project = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--artifacts", required=True, type=Path)
args = parser.parse_args()
artifacts = args.artifacts.resolve()
assert not artifacts.is_relative_to(project), "Keep evidence outside the checkout"
artifacts.mkdir(parents=True, exist_ok=True)
environment = dict(os.environ, HARMONY_DESKTOP_RECOVERY="0", XMODIFIERS="@im=none", LC_ALL="C.UTF-8")
for key in ("DISPLAY", "WAYLAND_DISPLAY", "XAUTHORITY", "DBUS_SESSION_BUS_ADDRESS"):
    environment.pop(key, None)


def stop(process):
    if process.poll() is None:
        os.killpg(process.pid, signal.SIGTERM)
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)
        process.wait(timeout=10)


results = []
with tempfile.TemporaryDirectory(prefix="habits-history-input-") as data:
    environment["XDG_DATA_HOME"] = data
    with (artifacts / "display.log").open("wb") as display_log:
        display = subprocess.Popen(
            ["Xvfb", "-displayfd", "1", "-screen", "0", "1280x1024x24", "-nolisten", "tcp"],
            env=environment, stdout=subprocess.PIPE, stderr=display_log, start_new_session=True,
        )
        try:
            assert select.select([display.stdout], [], [], 10)[0], "Xvfb startup timed out"
            number = display.stdout.readline().decode().strip()
            assert number.isdigit(), "Private display allocation failed"
            private = dict(environment, DISPLAY=":" + number)
            with (artifacts / "app.log").open("wb") as log:
                app = subprocess.Popen(
                    ["../../ziran/ziran/tools/refuse-user-data", "stdbuf", "-oL", "../../ziran/ziran/ziran", "run", "tests/history-interaction.tsx"],
                    cwd=project, env=private, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                    start_new_session=True,
                )
                pending = b""
                states = []

                def receive(seconds):
                    global pending
                    deadline = time.monotonic() + seconds
                    while time.monotonic() < deadline:
                        if select.select([app.stdout], [], [], .05)[0]:
                            chunk = os.read(app.stdout.fileno(), 8192)
                            if not chunk:
                                raise AssertionError("Habits exited: " + str(app.poll()))
                            log.write(chunk)
                            log.flush()
                            pending += chunk
                            while b"\n" in pending:
                                line, pending = pending.split(b"\n", 1)
                                if line.startswith(b"HISTORY_STATE "):
                                    states.append(json.loads(line[len(b"HISTORY_STATE "):]))
                            pending = pending[-12000:]

                def wait_for(predicate, after=0, timeout=12):
                    deadline = time.monotonic() + timeout
                    while time.monotonic() < deadline:
                        for state in states[after:]:
                            if predicate(state):
                                return state
                        receive(.1)
                    raise AssertionError("Expected navigation state not reached; recent states: " + repr(states[-4:]))

                def command(*parts):
                    return subprocess.check_output(
                        ["xdotool", *map(str, parts)], env=private, timeout=10, text=True
                    ).strip()

                def click(box):
                    command("mousemove", "--window", window,
                            round(box["x"] + box["width"] / 2), round(box["y"] + box["height"] / 2),
                            "click", "1")

                def day(date, after):
                    state = wait_for(lambda s: s["screen"] == "day" and s["date"] == date, after)
                    assert state["habit"] == "history-fixture", state
                    assert state["firstEntry"] == (date == 20251231), state
                    assert state["nextEntry"] == (date == 20260101), state
                    results.append({"screen": "day", "date": date, "width": state["width"]})
                    return state

                def habit(after):
                    state = wait_for(lambda s: s["screen"] == "habit", after)
                    assert state["habit"] == "history-fixture" and state["tab"] == "history", state
                    return state

                try:
                    initial = wait_for(lambda s: s["screen"] == "habit", timeout=180)
                    window = command("search", "--onlyvisible", "--name", "^Habits history interaction regression$").splitlines()[0]
                    command("windowfocus", "--sync", window)
                    for width in (392, 1044):
                        before = len(states)
                        if initial["width"] != width:
                            command("windowsize", "--sync", window, width, 900)
                            initial = wait_for(lambda s: s["screen"] == "habit" and s["width"] == width, before)
                        before = len(states)
                        click(initial["first"])
                        opened = day(20251231, before)
                        before = len(states)
                        click(opened["back"])
                        habit(before)
                        # Activation without retabbing proves return focus is on the originating dot.
                        before = len(states)
                        command("key", "Return")
                        day(20251231, before)
                        before = len(states)
                        command("key", "Escape")
                        habit(before)
                        before = len(states)
                        command("key", "space")
                        day(20251231, before)
                        before = len(states)
                        command("key", "Escape")
                        habit(before)
                        before = len(states)
                        command("key", "Tab", "Return")
                        day(20260101, before)
                        before = len(states)
                        command("key", "Escape")
                        initial = habit(before)
                        results.append({"width": width, "pointer": True, "enter": True,
                                        "space": True, "tab_next_date": True, "back_focus": True})
                    for control, changed_field, expected in (("scopeNode", "selectedNode", "second-node"),
                                                             ("scopeOwner", "selectedOwner", "second-owner")):
                        before = len(states)
                        click(initial["first"])
                        opened = day(20251231, before)
                        before = len(states)
                        # Fixture-only selection changes use the normal record-store
                        # binding to invalidate recordOwner while a return is pending.
                        click(opened[control])
                        wait_for(lambda s: s["owner"] != opened["owner"] and
                                 s[changed_field] == expected, before)
                        before = len(states)
                        command("key", "Escape")
                        habit(before)
                        before = len(states)
                        command("key", "Return")
                        receive(.4)
                        assert not any(s["screen"] == "day" for s in states[before:]), \
                            "Old scope restored focus to a reused history dot"
                        results.append({"scope_change": changed_field, "stale_focus_rejected": True})
                        before = len(states)
                        click(states[-1]["reset"])
                        # Reset may leave the same already-rendered habit screen intact.
                        receive(.2)
                        initial = states[-1]
                        assert initial["screen"] == "habit", initial
                    print("PASS Habits real pointer, Enter, Space, Tab, exact dated details, return focus at 392/1044px and owner/node focus isolation")
                finally:
                    stop(app)
                    (artifacts / "results.json").write_text(json.dumps({"checks": results, "states": states}, indent=2) + "\n")
        finally:
            stop(display)
