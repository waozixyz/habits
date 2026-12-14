#!/usr/bin/env python3
"""Materialise the exact commit's F-Droid recipe and run fdroidserver."""
import argparse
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


def configure_builder(build, prepared_sdk):
    if prepared_sdk:
        # The host runner is unprivileged. Its system packages and Node are
        # provisioned before the job, outside the disposable source checkout.
        import yaml
        sdk = prepared_sdk.resolve(strict=True)
        ndk = build['ndk']
        if subprocess.check_output(['node', '--version'], text=True).strip() != 'v22.23.5':
            raise SystemExit('F-Droid requires Node 22.23.5')
        config = {'sdk_path': str(sdk), 'ndk_paths': {ndk: str(sdk / 'ndk' / ndk)}}
        Path('config.yml').write_text(yaml.safe_dump(config))
    else:
        subprocess.run(['bash', '-euo', 'pipefail', '-c', '\n'.join(build['sudo'])],
                       check=True, env=dict(os.environ, DEBIAN_FRONTEND='noninteractive'))
        Path('config.yml').write_text('sdk_path: /opt/android-sdk\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prepared-sdk', type=Path, help='Use the provisioned Build host SDK and recipe tools')
    args = parser.parse_args()
    if os.getenv('GITHUB_ACTIONS') != 'true' or ROOT != Path.cwd() / 'build' / APP:
        raise SystemExit('Run only in the disposable F-Droid CI workspace')
    for path in ['ziran.local.toml', 'build', '.ziran']:
        if (ROOT / path).exists():
            raise SystemExit('Unexpected local build state in source checkout')
    for key in ['ZIRAN', 'ZIRAN_ROOT', 'ZIRAN_PROJECT_ROOT', 'XDG_CACHE_HOME', 'DISPLAY',
                'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS']:
        os.environ.pop(key, None)
    if not args.prepared_sdk:
        subprocess.run(['git', 'config', '--global', '--add', 'safe.directory', ROOT], check=True)
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    if revision != os.environ['CANDIDATE']:
        raise SystemExit('Candidate changed during checkout')
    build = recipe(revision, Path('metadata') / (APP + '.yml'))
    configure_builder(build, args.prepared_sdk)
    Path('build', '.fdroidvcs-' + APP).write_text('git https://github.com/waozixyz/habits.git\n')
    code = build['versionCode']
    subprocess.run(['fdroid', 'build', '--verbose', '--test', '--no-refresh', '--no-tarball',
                    '--scan-binary', f'{APP}:{code}'], check=True)
    if not Path('tmp', f'{APP}_{code}.apk').is_file():
        raise SystemExit('Missing F-Droid build output')


if __name__ == '__main__':
    main()
