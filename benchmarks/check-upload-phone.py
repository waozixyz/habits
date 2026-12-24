"""Run under the Moto lock with build-upload-phone.sh's disposable offline APK."""
import json
from pathlib import Path
from statistics import median
import subprocess
import time

serial = 'ZE2223BQZT'
pkg = 'xyz.waozi.habits.uploadcheck'
apk = 'build/upload-check.apk'


def adb(*args, check=True):
    return subprocess.run(['adb', '-s', serial, *args], text=True, check=check,
                          capture_output=True, timeout=90).stdout.strip()


def measure():
    output = adb('shell', 'am', 'start', '-W', '-n', pkg + '/com.ziran.app.ZxActivity')
    assert 'Error' not in output, output
    deadline = time.monotonic() + 180
    count = 0
    while time.monotonic() < deadline:
        time.sleep(1)
        output = adb('shell', 'run-as', pkg, 'cat', 'files/ziran/upload-check/results', check=False)
        if not output.startswith('['):
            continue
        runs = json.loads(output)
        if len(runs) != count:
            count = len(runs)
            print(count, 'of 12 drains')
        if count == 12:
            return runs
    raise RuntimeError(f'Only {count} drains finished')


def summarize(runs):
    result = {}
    for offset, name, records in [(0, 'days', 1200), (6, 'days+long', 1212)]:
        group = runs[offset:offset + 6]
        assert len({r['plaintext_bytes'] for r in group}) == 1
        assert all(r['records'] == records for r in group)
        result[name] = {}
        for limit, indexes in [(16, [0, 3, 4]), (200, [1, 2, 5])]:
            batch = [group[i] for i in indexes]
            assert all(r['max_batch_count'] == limit for r in batch)
            assert len({(r['rounds'], r['sealed_bytes']) for r in batch}) == 1
            stats = {key: median(r[key] for r in batch) for key in
                     ('total_ms', 'select_ms', 'seal_ms', 'ack_ms', 'records', 'rounds', 'plaintext_bytes')}
            stats['runs_ms'] = [r['total_ms'] for r in batch]
            result[name][limit] = stats
            print(name, limit, stats)
    return result


if __name__ == '__main__':
    permissions = subprocess.check_output(['aapt', 'dump', 'permissions', apk], text=True)
    assert 'package: ' + pkg in permissions.splitlines(), permissions
    assert 'android.permission.INTERNET' not in permissions
    assert adb('get-serialno') == serial
    assert not adb('shell', 'pm', 'path', pkg, check=False), 'fixture already installed'
    assert 'Success' in adb('install', '-t', apk)
    try:
        stats = summarize(measure())
        Path('benchmarks/upload-moto.json').write_text(json.dumps(stats, indent=2) + '\n')
    finally:
        assert 'Success' in adb('uninstall', pkg)
        assert not adb('shell', 'pm', 'path', pkg, check=False)
        print('Removed offline benchmark')
