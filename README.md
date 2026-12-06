# Habits

Habits is being ported to the new Ziran TypeScript frontend, portable ZX modules
and native hosts. This folder is an independent Git repository with the original
Habits history. It is not a Ziran submodule. The original app remains the reference
for features, behavior, translations and persisted data.

Run from the Ziran checkout:

```sh
npm run check:habits
./run-habits.sh
sh apps/habits/android/build.sh build
```

For Android installation, resolve the device through the device registry first,
then set `ANDROID_SERIAL` and run the same script with `run`.

`habits.tsx` is the entry point. `app.tsx` composes the shell and screens. Screens
live in `screens/`; habit, reward and statistics logic lives in the corresponding
feature directories. Translation catalogs live in `i18n/`. Shared modules such as
`i18n` and `records` belong to Ziran's `modules/` and can be imported by any app.

## Parity required before benchmarking

The current port is incomplete. A working overview is not full app parity.
The baseline is [original Habits commit `546abd2`](https://git.waozi.xyz/waozi/habits/commit/546abd2e4f7fa6889cceedcc75d09bed83285d04), including its retained behavior
and account-storage tests. Preserve the original data keys, record formats, action
semantics, ten languages, public host endpoints and account isolation.

| Area | Required behavior | Port status |
| --- | --- | --- |
| Navigation | Overview, history, global and per-habit statistics, shop, guide, profile | Overview, details, shop, guide and language screens exist; other screens pending |
| Habit list | Calendar/weekly views, history paging, reorder, resize columns, deactivate/reactivate, planned/completed/running marks | Basic list and completion only |
| Habit editor | Description, colors/icons, difficulty/custom coins, counter targets, reminders, deactivation and deletion | Name and basic counter controls only |
| Schedules | Daily/weekly/monthly/yearly/formula/none, every-N, month days, last day, nth weekday, schedule history | Pure recurrence helpers partly ported; editor/history/formula pending |
| Questions and entries | Text/number/time/yes-no answers, goals, multiple entries, timed spans, editing/deletion, linked sessions and rounds | Pending |
| Statistics | Streaks, planned completion, trends, answer metrics, hourly activity, global summaries | Pure helpers partly ported; screens pending |
| Rewards | Full reward management/icons, borrow limit, half-coin accounting, daily claim, purchase history/statistics | Basic rewards and daily claim only |
| Accounts | Entity profile, login/account switching, account-isolated storage, sync inbox/outbox and conflict semantics, links | Pending reusable account/sync modules |
| UI platform | Full text editing, input attributes and types, clipboard/IME, scrolling, dialogs, icons, accessibility | Partial; host work in progress |
| Locales | All original strings in English, German, Spanish, Czech, French, Portuguese, Russian, Japanese, Korean and Chinese | All 285 original catalog keys restored verbatim in ten languages, alongside current screen strings; original achievement catalogs retained |
| Embedding | Existing host endpoint contracts, standalone and embedded operation with identical records | Pending |

Benchmarks start after the same behavior and data workloads pass on both apps.
Use the same physical host/device, build mode, dataset, fonts and interaction
sequence. Measure clean/incremental build time, executable/ZX/APK sizes, startup
to a usable screen, idle/peak memory, frame/input latency and account sync costs.
Run host benchmarks directly on Alpha’s physical host; compare Android builds on
the same Moto device. Keep raw samples and toolchain revisions. Compare native and portable execution
separately. Do not compare a reduced port to the complete legacy application.

The current scalar `h.name`/`h.meta` prototype store is not the original
`habits-v1.json` document or account database format. Port the original records,
commit receipts, revision checks, tombstones and unknown-field preservation
before migrating user data or claiming storage parity. Keep the original app's
data untouched while this work is incomplete.
