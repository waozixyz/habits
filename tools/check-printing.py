#!/usr/bin/env python3
"""Run the native Habits print fixture with isolated journals and display."""
import os
from pathlib import Path
import select
import subprocess
import sys
import tempfile
import time

binary = Path(sys.argv[1]).resolve()
environment = dict(os.environ, HARMONY_DESKTOP_RECOVERY="0", XMODIFIERS="@im=none")
for key in ("DISPLAY", "WAYLAND_DISPLAY", "XAUTHORITY", "DBUS_SESSION_BUS_ADDRESS"):
    environment.pop(key, None)
with tempfile.TemporaryDirectory(prefix="habits-printing-") as temporary:
    environment.update(ZX_NAMESPACE_ROOT=temporary, XDG_CONFIG_HOME=temporary,
                       XDG_DATA_HOME=temporary, XDG_CACHE_HOME=temporary)
    with subprocess.Popen(["Xvfb", "-displayfd", "1", "-screen", "0", "400x400x24",
                           "-nolisten", "tcp"], env=environment, stdout=subprocess.PIPE) as display:
        try:
            assert select.select([display.stdout], [], [], 10)[0], "private display timeout"
            environment["DISPLAY"] = ":" + display.stdout.readline().decode().strip()
            with subprocess.Popen(["stdbuf", "-oL", str(binary)], env=environment,
                                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT) as app:
                output = bytearray()
                try:
                    deadline = time.monotonic() + 30
                    while time.monotonic() < deadline:
                        if select.select([app.stdout], [], [], .1)[0]:
                            chunk = os.read(app.stdout.fileno(), 4096)
                            if not chunk:
                                break
                            output.extend(chunk)
                        if b"HABITS_PRINTING_COMPLETE" in output:
                            break
                    text = output.decode(errors="replace")
                    print(text[-8000:])
                    assert "HABITS_PRINTING_COMPLETE" in text and "FAIL Habits printing" not in text
                finally:
                    app.terminate()
                    app.wait(timeout=10)
        finally:
            display.terminate()
            display.wait(timeout=10)
