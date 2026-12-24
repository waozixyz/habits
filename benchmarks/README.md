# Upload batch benchmark

Measures Habits upload batching at limits 16 and 200 on synthetic data through the
real upload path (inner-breeze plan section 2 batch comparison: 16 vs at most 200).

## What it measures

- Deterministic fixture, no network, no account, no device: 6 habits x 7,300 days
  (2021-01-01 onward) = 43,800 habit-day documents (`days`), plus a `days+long`
  scenario that adds 400 entry records with 95,000-character answers (44,200
  records, about 44.1 MB plaintext, bytes-capped batches).
- Each drain uses production code only: `selectUploads` and `uploadLimits` from
  `data/sync/uploads`, `sealRequest` from `waozi/entity/inbe-wire` (real wire
  sealing) and `enqueue`/`acknowledge`/`emptyOutbox` from `ziran/sync/outbox`.
- Limits 16 and 200, three alternating repeats each. Every drain self-checks
  consecutive sequences, per-batch caps (at most `limit` records and at most
  `uploadLimits.bytes` plaintext) and identical totals across repeats.
- Timing covers select, seal and acknowledge phases per drain; the summary reports
  minimum and median over the repeats.

## Latest Linux results (commit d14aeba, 2026-12-23)

| Scenario | Limit | Rounds | Total ms (median) | Ack ms (median) | Select ms (median) | Seal ms (median) |
| --- | --- | --- | --- | --- | --- | --- |
| days (43,800) | 16 | 2,738 | 313,956 | 310,103 | 2,140 | 1,003 |
| days (43,800) | 200 | 219 | 28,211 | 25,440 | 1,903 | 798 |
| days+long (44,200) | 16 | 2,837 | 303,288 | 296,118 | 5,213 | 1,822 |
| days+long (44,200) | 200 | 319 | 30,588 | 24,227 | 4,703 | 1,658 |

`uploadLimits` at measurement time: `{records: 200, bytes: 393168}`; largest
plaintext batch 382,168 bytes. Limit 200 finishes about 11x sooner on `days` and
about 10x sooner on `days+long`; acknowledgement dominates the limit-16 cost
because each of the roughly 2,800 rounds rescans the remaining outbox.

Verification: Linux `desktop_run` with `nice -n 15` finished with code 0 (12 drains
plus summary, all self-checks passed); the same benchmark under `tools/private-app`
(locked-package cache) finished with code 0.

## Run on Linux

From the ziran checkout:

```sh
cd /mnt/storage/Projects/ziran && nice -n 15 ./ziran run ../waozi/habits/benchmarks/upload-batches.ts 2>&1 | grep -v 'local package link'
```

Inside the private-app sandbox (fill the locked-package cache once first):

```sh
cd /mnt/storage/Projects/waozi/habits && XDG_CACHE_HOME=/mnt/storage/Projects/ziran/build/test-cache /mnt/storage/Projects/ziran/ziran install
cd /mnt/storage/Projects/ziran && nice -n 15 ./tools/private-app env XDG_CACHE_HOME=$PWD/build/test-cache ./ziran run ../waozi/habits/benchmarks/upload-batches.ts 2>&1 | grep -v 'local package link'
```

## Run on the Moto e6 play (ZE2223BQZT)

Builds the benchmark as a `.zx` image, installs the ZX Runner on the attached Moto
and opens the image there; results print in the runner's text view. The full run
takes about as long as on the desktop.

```sh
flock -w 600 ~/.cache/harmony/moto.lock sh -c 'set -e; cd /mnt/storage/Projects/ziran; img=../waozi/habits/build/upload-batches.zx; ./ziran build ../waozi/habits/benchmarks/upload-batches.ts -o "$img"; ANDROID_SERIAL=ZE2223BQZT ZIRAN_ANDROID_RUNNER=1 ZIRAN_ANDROID_ABIS="armeabi-v7a" android/build.sh install "$img"; A="adb -s ZE2223BQZT"; "$A" push "$img" /data/local/tmp/upload-batches.zx; "$A" shell am start -n org.ziranlang.runner/com.ziran.app.RunnerActivity -d "file:///data/local/tmp/upload-batches.zx"'
```
