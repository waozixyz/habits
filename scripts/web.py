#!/usr/bin/env python3
"""Stage just the compiled Habits application for HTTPS and Windows."""
from pathlib import Path
import shutil
import sys

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
if any(out.iterdir()):
    raise SystemExit('Use an empty staging directory')
for suffix in ('.js', '.wasm', '-web.zx', '-native-derive-worker.js', '-native-module.mjs'):
    shutil.copyfile(root / 'build' / ('habits-web' + suffix), out / ('habits-web' + suffix))
shutil.copyfile(root / 'assets/icon.png', out / 'icon.png')
page = (root / 'build/habits-web.html').read_text()
if '<title>Ziran</title>' not in page or './habits-web.js' not in page:
    raise SystemExit('Unexpected Ziran web entry point')
(out / 'index.html').write_text(page.replace('<title>Ziran</title>',
    '<title>Habits</title><link rel="icon" href="./icon.png">'))
# These filenames are stable across deployments. Always revalidate the app
# and the matching runtime together, including the separately loaded worker.
(out / '_headers').write_text('/*\n  Cache-Control: no-cache\n  X-Content-Type-Options: nosniff\n')
