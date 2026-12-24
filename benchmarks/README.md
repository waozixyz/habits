# Tick benchmark

`tick-rows.ts` measures the check-in path on synthetic long histories through the
production tap, merge, snapshot and storage code.

## What it measures

- Six alternating runs of 60 and 200 habits over 730 days each, seeded once through
  the production commit path (a 200-habit document is about 22 MB and holds 146,000
  day rows).
- Twelve alternating ticks on one cell measure how long the tap takes to update the
  model (`tickVisible`) and total time from tap to storage receipt (`tickFinish`).
- Four further first ticks on untouched cells (`crossVisible`, `crossFinish`) cover
  checking several habits in one session, where each lookup must avoid the history.
- Storage ordering holds the first write in flight for a known number of polls while
  two more taps queue behind it, then checks that a read during the write sees only
  the accepted tap and that all three land in order.
- A failed save must show its tick, take it back when the receipt fails and report
  `results_write_failed` as a toast.
- A row sweep with the real store must keep `blankRows` at 0.

Targets: `tickVisible` and `crossVisible` medians at most 100 ms, `tickFinish` at
most 200 ms, `blankRows` 0.

## Latest Linux results (2026-12-24)

Habits e189b3f used the locked packages without local links, the shared
compiler and a clean ZX runtime. The numbers cover application logic on
Linux. Android screen presentation is measured separately in Breeze.
The earlier a590591 run used development links and an earlier storage timer,
so the only baseline shown is its model update time.

| Habits | Earlier model median | Model median | Cross-cell median | Tap to receipt median | Blank rows |
| --- | --- | --- | --- | --- | --- |
| 60 | 21–23 ms | 12–13 ms | 13–18 ms | 18–20 ms | 0 |
| 200 | 93–102 ms | 51–55 ms | 50–78 ms | 72–74 ms | 0 |

All six runs passed ordering and failed-save rollback. With 200 habits the
first tap after idle preparation updated the model in 45–71 ms and settled in
61–89 ms. The longest preparation slice took 27 ms. Without any preparation
the first tap still took 489–495 ms to update the model and 508–515 ms to
settle. At 60 habits those cold ranges were 145–175 ms and 151–182 ms.

## Run on Linux

From the Habits checkout, use the SDK dependency cache prepared for private
apps. For the locked measurement, check that no local links are active.

```sh
sdk=$(cd ../../ziran && pwd)
XDG_CACHE_HOME="$sdk/build/test-cache" "$sdk/ziran" install
nice -n 15 sh "$sdk/tools/native-env" "$sdk/tools/private-app" env XDG_CACHE_HOME="$sdk/build/test-cache" "$sdk/ziran" run benchmarks/tick-rows.ts
```

# Upload batch benchmark

Measures Habits upload batching at limits 16 and 200 on synthetic data through the
production upload path.

## What it measures

- The Linux fixture uses no network or account and contains 6 habits x 7,300 days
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

## Moto e6 play

The offline phone test uses six habits over 200 days. The second fixture adds
12 answers of 95,000 characters each. Both use the same selection, sealing and
acknowledgement code as the Linux benchmark. Each limit ran three times in
alternating order. The [raw totals](upload-moto.json) exclude network time.

| Scenario | Limit | Rounds | Median time in ms |
| --- | --- | --- | --- |
| 1,200 days | 16 | 75 | 1,641 |
| 1,200 days | 200 | 6 | 489 |
| 1,200 days and 12 long answers | 16 | 78 | 2,378 |
| 1,200 days and 12 long answers | 200 | 9 | 1,185 |

Run from the Habits checkout. The test refuses to replace an installed package,
verifies the fixture has no network permission and removes it after the run.

```sh
nice -n 15 sh benchmarks/build-upload-phone.sh
nice -n 15 flock -w 600 ~/.cache/harmony/moto.lock python3 -Bu benchmarks/check-upload-phone.py
```
