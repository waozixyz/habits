#!/usr/bin/env python3
"""Materialise the exact commit's F-Droid recipe and run fdroidserver."""
import os
from pathlib import Path
import re
import subprocess
import tomllib

from fdroidserver import metadata

APP = 'xyz.waozi.habits'
ROOT = Path(__file__).resolve().parents[1]


def recipe(revision, target):
    if not re.fullmatch('[0-9a-f]{40}', revision):
        raise ValueError('Expected a full commit SHA')
    sequence = tomllib.loads((ROOT / 'ziran.toml').read_text())['app']['sequence']
    template = (ROOT / 'packaging/fdroid' / (APP + '.yml.in')).read_text()
    target.parent.mkdir(exist_ok=True)
    target.write_text(template.replace('@COMMIT@', revision).replace('@SEQUENCE@', str(sequence)))
    app = metadata.parse_metadata(target)
    build, = app['Builds']
    if build['commit'] != revision or build['versionCode'] != sequence:
        raise ValueError('F-Droid recipe does not match this checkout')
    return build


def main():
    if os.getenv('GITHUB_ACTIONS') != 'true' or ROOT != Path.cwd() / 'build' / APP:
        raise SystemExit('Run only in the disposable F-Droid CI workspace')
    for path in ['ziran.local.toml', 'build', '.ziran']:
        if (ROOT / path).exists():
            raise SystemExit('Unexpected local build state in source checkout')
    for key in ['ZIRAN', 'ZIRAN_ROOT', 'ZIRAN_PROJECT_ROOT', 'XDG_CACHE_HOME', 'DISPLAY',
                'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS']:
        os.environ.pop(key, None)
    subprocess.run(['git', 'config', '--global', '--add', 'safe.directory', ROOT], check=True)
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    if revision != os.environ['CANDIDATE']:
        raise SystemExit('Candidate changed during checkout')
    build = recipe(revision, Path('metadata') / (APP + '.yml'))
    subprocess.run(['bash', '-euo', 'pipefail', '-c', '\n'.join(build['sudo'])],
                   check=True, env=dict(os.environ, DEBIAN_FRONTEND='noninteractive'))
    Path('build', '.fdroidvcs-' + APP).write_text('git https://github.com/waozixyz/habits.git\n')
    Path('config.yml').write_text('sdk_path: /opt/android-sdk\n')
    code = build['versionCode']
    subprocess.run(['fdroid', 'build', '--verbose', '--test', '--no-refresh', '--no-tarball',
                    '--scan-binary', f'{APP}:{code}'], check=True)
    if not Path('tmp', f'{APP}_{code}.apk').is_file():
        raise SystemExit('Missing F-Droid build output')


if __name__ == '__main__':
    main()
