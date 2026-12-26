# Tick benchmark

`tick-rows.ts` measures the check-in path on synthetic long histories through the
production tap, merge, snapshot and storage code.

## Large histories

From 2,048 days, the first single-day change stores the existing rows once
in a separate file in the same account. The main document commits edits,
receipts and queued sync changes together. Up to 512 distinct edited days
share a base. A subsequent edit starts a new generation. Reopening from a
fresh storage handle verifies the digest and replays the edits. Bulk changes
can replace the entire snapshot. Measure the initial conversion separately
from later saves. Older builds cannot read a split local document. Exported
backups still contain all records in the original portable format.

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

Six alternating runs used the shared development compiler and local package
links. Each cold tap follows a disk reload with both snapshot and page caches
evicted. Model times measure the application state. The Moto benchmark in
Breeze measures screen updates separately.

| Habits | Cold model | Cold receipt | Model median | Cross-cell median | Receipt median | Blank rows |
| --- | --- | --- | --- | --- | --- | --- |
| 60 | 0–1 ms | 60–106 ms | 0 ms | 0 ms | 19–20 ms | 0 |
| 200 | 0–1 ms | 167–170 ms | 0 ms | 1 ms | 64–68 ms | 0 |

Ordering and failed-save rollback passed in all six runs. The longest
preparation slice took 26 ms. A time of zero means less than a clock tick.
For context, e189b3f took 508–515 ms for a cold receipt at 200 habits with
locked packages and only the page cache cleared. The build inputs and cache
conditions differ between these measurements.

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

## Achievement check after a tap

Run `benchmarks/achievement-edits.ts` with the same private runner. It compares
all seven achievement totals after a single inserted day with a fresh recount
of the resulting history. The timer covers only the award calculation. The
merge, UI and storage have separate costs. On Linux on 24 December 2026 with
local package links, a recount took 77 ms for 26,280 days and 243 ms for
87,600 days. Each incremental update finished within one millisecond clock
tick. A changed habit, schedule, linked history or skipped revision can still
require a full recount.

## Startup with two years of check-ins

Run `ziran run benchmarks/startup.ts` from Habits. Each generated v1 document
contains 730 dates per habit with three out of five days checked. The test
compares every decoded field and verifies the award count and day lookup.

One Linux run on 24 December 2026 gave these wall times in milliseconds.

| Habits | Days | General read and validation | Compact read and validation | Awards | Index | Coins |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 26,280 | 256 | 92 | 13 | <1 | 7 |
| 200 | 87,600 | 722 | 150 | 45 | <1 | 20 |

The compact reader runs first. Both readers start with the same in-memory
text. The last three columns run once on the general reader's result.
The award recount builds the same index the overview uses, so its first lookup
now fits within one clock tick. The original achievement recount alone took
69 and 255 ms in an earlier run.
The final two results measure the cold overview before awards build an index.
They compare a compact snapshot with an unindexed array of identical row
objects, checking the same number of matches and the same wallet balance.
In one Linux run on 26 December, lookup and balance took 7 and 8 ms at 60
habits and 19 and 17 ms at 200 on the general path. With date ranges each
operation measured at most 1 ms. The clock reports whole milliseconds.
Disk I/O, app startup and rendering are outside this benchmark.

## Checkmark row selectors

Run `benchmarks/checkmark-row.ts` with the Linux command above in place of
`benchmarks/tick-rows.ts`. Each iteration merges one alternating check or
uncheck, then times the date, visibility and completion lookups for one
scheduled row. Each run discards one warmup batch and reports the median of
ten batch averages (1,000 rows each). The Linux clock uses whole milliseconds,
so compare repeated runs. This excludes the merge, storage, JSX and frame
presentation. It cannot establish tap-to-frame latency on the Moto.

Linux with local package links, three runs per version, microseconds per row

| Columns | `a84cf19` | Invalidate only the edited date |
| ---: | ---: | ---: |
| 4 | 14, 15, 16 | 5, 5.5, 7 |
| 7 | 26, 24, 26 | 11.5, 10, 9 |


## Preparing large histories on the native storage worker

`benchmarks/tick-rows.ts` starts timing at the tap. The editable store can
already be preparing the immutable day rows while the list opens. Cold
receipt times therefore include any remaining preparation and the new head
transaction, and exclude work completed before the tap. Read-only backups
never request a checkpoint. The test verifies model updates, storage order,
rollback and blank rows. It does not measure device frame presentation.

Six alternating Linux runs with 730 days per habit and storage `337b9ac`
gave first-save receipts of 4, 3 and 3 ms at 60 habits and 5, 9 and 5 ms at
200 habits. Model visibility took 1–2 and 3–6 ms respectively. All six
runs passed the ordering, rollback and blank-row checks.

## Split history encoding

Run `./ziran run ../waozi/habits/benchmarks/history-encoding.ts` from the SDK
checkout. The benchmark holds the day count at 2,048 and alternates the
original and cached encoders on identical synthetic documents. Each pair
must produce the same bytes on every edit. The clock covers validation and
encoding separately. Merging, device storage and rendering are excluded.

Median total milliseconds across five Linux runs with Habits `42bdc4c` are
shown as original / cached. Each run checks 110 edits per size. The first
run was slower on both paths. A zero is below the resolution of the sampled
millisecond clock.

| Habits | 10 validations | 10 first encodes | 100 repeat encodes |
| ---: | ---: | ---: | ---: |
| 60 | 40 / 47 | 7 / 0 | 71 / 5 |
| 200 | 100 / 112 | 24 / 2 | 231 / 15 |

Retaining escaped fields costs time during validation. In these runs the
extra validation work was smaller than the savings across repeated edits.
The cache still assembles a complete document on each write. This test
cannot establish first-frame latency or durability on Android.
