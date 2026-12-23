"""Run the native background-ticks fixture in a fresh private-app profile."""
import subprocess
import sys

binary = sys.argv[1]
with subprocess.Popen(["stdbuf", "-oL", binary], stdout=subprocess.PIPE, text=True) as writer:
    try:
        marker = writer.stdout.readline().strip()
    finally:
        writer.kill()
    assert writer.wait() == -9 and marker == "BACKGROUND RETURNED", marker
subprocess.run([binary], check=True, timeout=15)
