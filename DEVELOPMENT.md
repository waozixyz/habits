# Habits development

## Standalone builds

[Gitea Actions](https://git.waozi.xyz/waozi/habits/actions) builds the Linux
packages, web bundle, Windows x64 executable and unsigned Android editions on
Build. Its F-Droid job uses the preinstalled SDK and runs the recipe and scans
in a clean workspace. The Linux packages launch under Xvfb. The Windows runtime
test and APK signing require the GitHub workflow below.

[GitHub Actions](https://github.com/waozixyz/habits/actions/workflows/builds.yml)
builds the standard, F-Droid and Google Play APKs, Linux AppImage and Debian
package, Windows x64 executable and web bundle. On `master`, the signing job
uses the scanned F-Droid APK and verifies the signatures on all three editions.
The Windows executable embeds the compiled app and requires WebView2 Runtime.

For a standalone checkout on Linux, install the dependencies listed in
`.github/actions/toolchain/action.yml` and the SDK for the target platform.
Native Linux builds require OpenSSL 3.5 or newer. The Linux job in
`.github/workflows/builds.yml` lists the packaging tools for Debian 13.
Run these commands from the Habits directory with Node 22 and Python 3.12 or newer.

```sh
ZIRAN=$(python3 scripts/toolchain.py --install)
export ZIRAN
bash scripts/android.sh fdroid  # also accepts standard or gplay
"$ZIRAN" build app.tsx --target native -o build/habits
bash scripts/linux.sh
"$ZIRAN" build app.tsx --target web -o build/habits-web
python3 scripts/web.py build/site
```

The toolchain script builds the SDK commit in `packaging/toolchain.json` and
restores `ziran.lock`. After raising the lock, run
`python3 scripts/toolchain.py --pin COMMIT` with the SDK commit it was raised
to, and commit both files. Android builds here are unsigned. Stage
web assets into an empty directory and deploy only that directory with
`wrangler deploy --assets build/site`.

## Development in Ziran

For the Android app chooser in a source checkout, link the local installed-app
module after package installation from `../../waozi/habits` with
`../../ziran/ziran/ziran link ziran/app "$PWD/../../ziran/ziran/modules/app"`.

Run `ziran install` in the Habits directory to restore the versions in
`ziran.lock` into the local package cache. Run `ziran update` from the same
directory to refresh packages from Gitea. Run these commands from the Ziran checkout:

```sh
(
  cd ../../waozi/habits || exit 1
  for module in charts icons mesh mui scroll ui; do
    ../../ziran/ziran/ziran link "ziran/$module" "../../ziran/ziran/modules/$module" || exit 1
  done
  ../../ziran/ziran/ziran link waozi/entity ../entity
)
# The cross-version test runs separately with its two historical source trees.
# python3 ../../waozi/habits/tests/older-app.py
make -C ../../waozi/habits typecheck
python3 ../../waozi/habits/tests/run.py
make -C ../../waozi/habits run
sh ../../waozi/habits/android/build.sh build
```

Use matching local `entity` and `mesh` sources so account requests and their
error responses share the same types. The overview uses the linked `scroll`
and `ui` sources for touch scrolling inside the list. The UI test
runs the actual screens on a private display with an isolated in-memory fixture.
It requires Xvfb and xdotool. The history interaction regression uses the
production `App` with disposable records and actual X-server pointer/keyboard
input at 392px and 1044px. It checks exact dated entries, Back/Escape navigation,
and return focus by reopening the same dot with Enter/Space before tabbing to
the next date. To retain its logs and state receipts outside the checkout, run:

```sh
python3 tests/history-interaction.py --artifacts /tmp/habits-history-evidence
```

The Android development script requires `7z` for maximum APK compression.
The default `-Os` build uses Thumb-2 on ARMv7. Set `ZIRAN_ANDROID_COMPRESSION`
to `standard` for the regular packaging settings.
The script writes `build/habits-armeabi-v7a.apk` and
`build/habits-arm64-v8a.apk` in the Habits directory, with matching
`.symbols.zip` crash symbols. Set `ZIRAN_ANDROID_ABIS` to select architectures.
Launcher resources are generated from the original PNG for each Android density.
For installation, resolve the device through the device registry first, then set
`ANDROID_SERIAL` and run the same script with `run`.

`app.tsx` initializes standalone storage; `app-view.tsx` composes the shell
and screens. `embedded.tsx` exposes the same screens to other applications.
Screens live in `screens/`; habit, reward and statistics logic lives in the corresponding
feature directories. Translation catalogs live in `i18n/`. Entity and Habits
currently expose the same 109 complete catalogs. The 194-language inventory
remains incomplete: 85 catalogs await translation. Shared modules such as
`i18n` and `records` are Ziran packages declared in `ziran.toml`.

## Portable builds

From the Ziran checkout, build the standalone application or the library for
an embedding host with compatible packages.

```sh
./ziran build ../../waozi/habits/app.tsx -o ../../waozi/habits/build/habits.zx
./ziran build ../../waozi/habits/embedded.tsx --external-packages -o ../../waozi/habits/build/embedded.zx
```

Distribute `embedded.zx` with `embedded.zx.d.ts`. The host imports the library
and supplies the package entries from its own dependency configuration. The
library keeps Habits screens, translations and app resources. Launch
`habits.zx` for standalone use.

## Breeze upgrade import

Breeze migration code lives in `imports/`: `breeze-snapshot.ts` reads database
snapshots and `breeze-contract.ts` defines import batches and validation. The
public `waozi/habits/legacy` package entry resolves to that snapshot reader.

Use `createHabitsModule(selected, options)` from `waozi/habits/embedded` to
bundle Habits into another app. Pass the returned session to the Habits `App`
and poll `session.frame(time)` while displaying its Archive action elsewhere.
The store is owned by the embedding app. `selected()` supplies `{owner, node,
localUser?, current, syncEnabled, keys?, name?}`. An enabled account needs keys
for that owner. Use empty owner and node for a device-only user and supply its
`localUser` when opening that user's migrated records. `options.links` accepts
the host's Diary or Practice adapter. Call `session.linksChanged()` when its
data changes outside Habits.

`waozi/habits/legacy` exposes `readBreezeSnapshot(root, name, sourceUser, syncEnabled?)`.
Pass the read-only SQLite snapshot and its explicitly selected `users.id`.
The reader validates that user and returns ordered `{id, sourceUser, records}`
batches. The snapshot limit is 100,000 Habits rows and 8 MiB of source row
JSON. Each batch holds up to 256 rows and 240 KiB after encoding the request
as a JSON string. A row that exceeds the limit fails the read. Pass each batch
directly to `session.importBatch({owner, node, localUser?}, batch)`. An `ok`
receipt returns the batch ID as `revision`. The normal Habits tab opens those
same records, including while sync is disabled.

For an explicitly installed-app integration, invoke `legacyHabitsEndpoint`
over version 1 of `habitsRecordsCapability`
with the batch JSON as the envelope's `request`. For a signed-in account,
pass the selected `{owner, node}`, `issued` in Unix seconds, and a signature
of `recordsRequestProof(scope, endpoint, request, issued)`. For a device-only
user, pass `{owner: "", node: "", localUser: sourceUser}` while signed out.
The device-only scope uses the signed Android installed-app transport and
has its own Habits document without an upload queue. The embedded tab accepts
the same `localUser` scope. If the released account kept an owner and node with
sync disabled, pass `false` as the fourth reader argument. Its batch keeps the
signed account scope and saves the rows without enqueuing them or requesting a
sync. Retrying that batch after enabling sync still returns its existing receipt.

Send batches in order and retain the source snapshot until all return `ok`.
Retry an identical batch after `pending` or a conditional-write `conflict`,
with a fresh signature for account requests. `unavailable` means the selected
scope or provider is unavailable. `invalid` means the request cannot be
applied. An `ok` receipt includes the batch ID as `data.revision`. The receipt
and imported rows become durable together. Existing IDs, including deleted
rows, always win over a snapshot copy.

## Backup

`waozi/habits/backup` writes everything Habits keeps as `habits.json` into a folder of a
ZIP and adds such a file to the open profile; Breeze makes the ZIP and shows the dialogs.
`session.backup()` gives the open profile to `createHabitsBackup`.

- The file has the records as they are, one in a line, without deleted ones. `shares` and
  `times` go along, as without them a day counted on two devices would be added twice. The
  `device` of a document never does, and a profile without an account ignores both.
- An import joins records like a sync does (`bothDays`, `bothRows`) and keeps their own
  times, so an old file never outranks newer changes in the account. Not through
  `commit()`, which dates everything now.
- What was deleted since stays deleted unless the import is asked to bring it back. A
  habit that returns takes back the coins its deletion had paid out.
- Untouched habits of a new profile make room for those of the file.
- Everything is one conditional write with its uploads: all or nothing.

`tests/backup.ts` checks this with made-up habits.

## Parity required before benchmarking

The current port is incomplete. A working overview is not full app parity.
The baseline is [original Habits commit `546abd2`](https://git.waozi.xyz/waozi/habits/commit/546abd2e4f7fa6889cceedcc75d09bed83285d04), including its retained behavior
and account-storage tests. Preserve the original data keys, record formats, action
semantics, the original ten languages, public host endpoints and account isolation.

| Area | Required behavior | Port status |
| --- | --- | --- |
| Navigation | Overview, history, global and per-habit statistics, shop, profile | Overview, details, global/per-habit statistics, shop, and the full Entity profile; browser account creation, sign-out, node switching and encrypted recovery verified; exact theme/raster parity pending |
| Habit list | Calendar/weekly views, history paging, reorder, resize columns, deactivate/reactivate, planned/completed/running marks | Responsive four-to-seven-day overview, badges, dedicated habit pages and an Archive in Profile; saved pointer/keyboard name-column resize; monthly history calendar, daily history loading in original 31-day increments up to 36,500 days, dated schedules, recorded/running marks and pause/resume; captured mouse/pen reorder, touch hold-to-reorder and early-motion scrolling, edge autoscroll, inactive-area deactivation/reactivation and Alt+Arrow reordering |
| Habit editor | Description, colors/icons, difficulty/custom coins, counter targets, reminders, deactivation and deletion | Modular editor, original 12-color/84-icon pickers with responsive expansion, four difficulty choices, custom rates, mutually exclusive counter/span tracking, target stepping, reminder setting and confirmed deletion; native/browser dropdowns for recurrence, month mode, answer type, goal and reminder; fixed title/actions with a scrolling form; Android alarms run while the app is closed and cover up to 16 upcoming occurrences per habit |
| Schedules | Daily/weekly/monthly/yearly/formula/none, every-N, month days, last day, nth weekday, schedule history | Recurrence/formula module, normalization and dated history; all six modes have editor controls |
| Questions and entries | Text/number/time/yes-no answers, goals, multiple entries, timed spans, editing/deletion, linked sessions and rounds | Original type-specific goal choices/defaults, clock/duration bounds and span start/end question roles; separate entry/count dialogs, bounded text/number fields, clearable yes/no answers, shared clock pickers with clipped pixel scrolling, wheel glide and drag momentum, Save/Skip/Cancel, timestamp-preserving editing, deletion and automatic running spans; linked-practice selection, grouped sessions, bounded round editing, round/session deletion and counter floors; entry headings/actions remain visible while answers scroll |
| Statistics | Streaks, planned completion, trends, answer metrics, hourly activity, global summaries | Separate global/per-habit screens with current/best streaks, last-30-day totals, hourly and weekday distributions, span/answer figures, recent text answers and change history; daily completion lines, grouped numeric/duration bars, clock scatter plots and historical target bands; selectable global counter, duration and numeric/time trends with saved series visibility; linked completion counts, practice durations, mood distribution, weekly/monthly hold rounds with daily averages and global practice trends; shared hover labels, tap-pinned point labels and keyboard selection |
| Rewards | Full reward management/icons, borrow limit, half-coin accounting, daily claim, purchase history/statistics | Modular reward editor with all 89 original icons, original name/price/count limits, step controls, historical half-coin accounting, daily claim, ten latest earned/spent activities, separate global/per-reward purchase statistics and a shared purchase dialog. Android 15 verified the Shop wallet and borrow-limit coin rendering. Linux and browser verified purchase cancellation, confirmation and durable readback. |
| Accounts | Entity profile, login/account switching, account-isolated storage, sync inbox/outbox and conflict semantics, links | Profile editing, local account creation and sign-out use `waozi/entity/profile`; standalone records follow the selected owner/server, with separate guest records; durable outbox, original seven-collection encoding and encryption, complete-download staging and atomic incoming reconciliation implemented; optional records/account/events/links/sync host adapters with owner-scoped drafts; Entity account identity uses signed Mesh login and device-bound encrypted sync; original SQLite account snapshots can be imported on Linux before first use; standalone Practice sessions and Diary day records use the selected account |
| UI platform | Full text editing, input attributes and types, clipboard/IME, scrolling, dialogs, icons, accessibility | Verified Adwaita light/dark on Linux and Material light/dark on Android. Android 11 and 15 checks exercised native composing input, clipboard paste and save/reopen. A 320dp Android swipe reached the fourth day through the overview scroll area. Browser checks covered narrow and wide layouts, single-line habit names and 48px day controls. |
| Locales | All original strings in English, German, Spanish, Czech, French, Portuguese, Russian, Japanese, Korean and Chinese | All 285 original catalog keys restored verbatim in ten languages, alongside current screen strings; additional complete machine-translated catalogs use the same shared language registry as Entity; original achievement catalogs retained |
| Embedding | Existing host endpoint contracts, standalone and embedded operation with identical records | Explicit standalone/embedded entries, typed records/account/events/links/sync providers, original endpoint adapters and lifecycle request/reply handling; an embedded native host verified authenticated writes and account-node isolation against two Mesh nodes |

The matched Linux benchmark compared the original app linked above with
[Habits `eb3809e`](https://git.waozi.xyz/waozi/habits/commit/eb3809eddd43d032082ddd892c1271e3c89e8efc)
built with [Tao `d166661`](https://git.waozi.xyz/ziran/ziran/commit/d1666618ae58ae6cd4478999532c28e36260b594)
on the same host, with the same font, locale and counter interactions. It used
1 and 100 existing habits and both fresh and reused app profiles. Across 24
runs, the Tao build painted the first named record sooner, made saved counter
changes visible sooner and used less peak resident memory in all four workloads.
The fully painted counter editor opened sooner with one habit and took longer
with 100 habits in both profile modes. Each run verified the same five counter
changes and the final records and wallet. Raw samples and build hashes stay
with the local benchmark results. The Moto install verified launch, and the
Android emulator checks cover the input and rendering behavior described here.

`data/` now implements the original v1 record field ordering, commit SHA-256
receipts, idempotent retries, revision conflicts, tombstones and unknown-field
preservation. Native storage is an atomic `habits-v1.json` under Ziran's Habits
data directory; browsers use the `ziran-documents` IndexedDB database. Both
providers report a write as successful only after it is durable. The early
`h.name`/`h.meta` prototype
is imported once, without deleting it. Its historical balance correction uses
the extra setting `habit_prototype_coin_offset`; the original app does not read
that prototype-only setting. Integers outside JavaScript's exact integer range
are rejected.

Standalone account selection comes from Entity's account controller. Habits
captures the selected owner and preferred node when opening its record store;
switching scope clears open drafts and restores that scope's preferences.
Guest records are not copied into an account. Failed account/profile reads stop
record access rather than selecting guest data. Account creation stores local keys in Entity. With an account selected, Habits
opens that exact owner/node's local records immediately and authenticates to the
selected Mesh node in the background. The first complete snapshot is downloaded
before queued local changes are uploaded. Initial sync never opens a progress
dialog or blocks local editing.

Private browser verification covers account creation, sign-out, recovery and
record isolation across two real Mesh nodes. After the original browser profile
is removed, a fresh profile can recover the account from its encrypted online
backup and download each node's records through the full Habits app. The selected
node and downloaded records survive a reload. Private Android 11 and 15 runs
verified actual composing input, a hardware key, clipboard paste and editor
persistence after reopening. The current Moto build was installed and launched.

Recovery's option to keep the current profile copies that Entity profile,
including its node list, into the restored account. Leaving the option off
retains the restored account's existing local profile.

Private browser checks of [Habits `edbc237`](https://git.waozi.xyz/waozi/habits/commit/edbc2376674bf0cf2093075f17b1174b46062994)
verified the editor's minimum weekly and monthly selections, including a sole
last-day selection. They also exercised blank and duplicate-name rejection,
zero counter targets, signed half-coin rates, counter bounds, eight-question
limits, typed goals and invalid clock values. Saved fields survived a full
reload. A manual span from 23:50 to 00:20 saved as 30 minutes; its text, number,
clock and yes/no answers reopened unchanged after a reload. These are local
interaction checks of those features, not evidence of complete app parity.

### Import an original Linux account

Run the exporter with the original account ID and the node URL as stored by the
original app, before opening that account in Ziran Habits.

```sh
python3 ../../waozi/habits/tools/export-account.py ACCOUNT_ID NODE_URL
```

The exporter reads a consistent SQLite snapshot under the original
`$KRYON_APP_DATA/habits-accounts` directory. With `KRYON_APP_DATA` unset, it uses
`${XDG_DATA_HOME:-$HOME/.local/share}/kryon/apps/habits-accounts`. It stages the
snapshot in an account-scoped file whose permissions allow access only to the
current user. Opening the matching Entity account in Ziran Habits imports its
records, local settings, pending writes, authorized deletions, last server
version, peer record copies, and commit receipts with one document replacement.
The exporter refuses an existing Ziran account, and the importer leaves an existing
Ziran document in place. The original database and staged snapshot stay available
for recovery.

Choosing a reminder time on Android requests notification and exact-alarm
permissions when needed. Habits queues up to 16 upcoming occurrences per habit
within the next ten years and refills the queue when you reopen the app.

Calendar arithmetic, clock conversion, document IO, JSON, hashing, text helpers
and bounded formulas live in Ziran's shared modules. `habit/changes.ts` and
`shop/wallet.ts` keep application-specific history and coin semantics separate
from screens. Original calendar fixtures and temporary cross-runtime checks
cover schedule history, formulas, wire receipts and historical rates; these do
not establish complete app parity.

`history/` contains the chronological dots, calendar, daily list and their shared day presentation.
The habit page's virtualized dots run from the first genuine saved day, entry or
matching linked-session date through the latest recorded date, excluding future
activity and empty generated rows. They include every intervening civil date,
without weekday alignment or year padding. Each dot opens that date's details.
Month arithmetic and fixed-height list virtualization live in Ziran's `time`
and `ui` modules. Loading a long history retains the full document height while
creating only visible day controls. The calendar uses Monday-first weeks,
localized original month names and no future-day controls. As in the original,
the shown month and loaded daily rows last for the session, history opens on the
calendar at the top, switching views returns to the top, and returning from day
or entry editing restores the history mode, month and position.

`shop/` separates persistence actions, validation, form state, icons, activity,
purchase totals and their UI components. Purchase totals use saved prices and
exclude future transactions and tombstones, including purchases of rewards
that have since been deleted. The statistics page retains an in-progress reward
form when returning to the shop. Reward lists and per-reward statistics use the
shared virtual list; both pickers use the shared numbered grid. Name limits use
UTF-8 bytes, preserving the original 63-byte capacity in every locale.

Balances, prices and wallet activity use the portable `Coin` SVG from Ziran's
generic `icons` module. The Habits `CoinAmount` component pairs that artwork
with the amount. Coin color follows the shared theme. Native Linux and browser
checks cover cancelling and confirming a purchase, durable wallet readback and
light/dark rendering. Android 15 displayed the shared SVG beside the header
balance, Shop wallet and borrow limit.

Monochrome action and reward icons inherit their surrounding text color through
the shared image host. Explicit habit colors and the colored reward PNGs retain
their own colors.

The five original reward bitmaps are stored as PNGs with identical decoded pixels. `energy-drink.svg` preserves
the original stroked path; its 64-pixel PNG is a source asset for the existing
image host. Desktop vector charts use the optional Ziran Cairo painter; Android uses Canvas. Purchase confirmation
uses Ziran's shared controlled dialog: it centers over the viewport, isolates
background input and accessibility, supports Cancel/Escape/Android Back, and
restores shop focus and scroll position. Its implementation lives separately
in `shop/confirmation.tsx`. Android 15 visual checks covered the overview,
calendar and week history, global statistics and Shop. The Android reward
checks also exercised a populated Shop on a private Android 15 emulator:
Cancel and Android Back left records unchanged, confirmation saved one debit,
and an unaffordable purchase became available after raising the borrow limit.
Purchases, the borrow limit and a negative half-coin balance survived a process
restart. The daily claim remained unavailable after being claimed and
restarting. Purchase confirmation and wallet readback were also exercised on
Linux and in the browser.

`statistics/` separates completion windows, historical goals, answer calculations,
formatting and screen sections. Question roles live in `habit/questions.ts` and
are shared by the editor, entries and statistics. Bounded sample averages and
circular clock cuts live in optional Ziran `statistics` modules; the hourly and
weekday charts use the optional `charts` module. Viewing statistics does not
write records. Daily completion lines, grouped answer/duration bars, clock scatter plots and
historical goal bands use shared chart geometry and optional SVG rendering.
Charts retain all 128 answer points while creating offscreen controls only when
the plot enters the viewport. Point selection works by pointer, keyboard and
accessibility activation. Global measurement trends preserve original series
keys, chronological points, per-series scales and initial selection by active days. Selection persistence and
data projection live in separate feature modules; the legend uses the shared
virtual list. Shared hover labels and tap-pinned point labels work across
distributions, answers and trends. The Android 15 check rendered the global
statistics chart frame, date labels and measurement controls with an empty
series. A subsequent private Android 15 check loaded three populated days and
entries, rendered the daily completion, numeric-answer and clock-answer plots,
and selected six points with their expected date and value labels. Viewing and
selecting those points left the saved records unchanged.

Local calculation checks compare 45 generated histories, containing 3,828 entries,
with the original typed answer-statistics functions. The same cases pass in the
Ziran VM, a native executable and Chromium/WebAssembly, with the same time zone:
text, number, clock, yes/no and duration answers;
historical fixed and rolling-average goals; midnight-crossing times; deleted and
unrelated records; and the 128-point, 30-prior-sample and three-recent-text limits.
The reference adapts the original functions to execute their integer and buffer
operations in Node; it does not run the original native app. These checks cover
calculation outputs, not complete screen or interaction parity.

`links/` separates the original practice masks and session rules, wire codecs,
optional host adapter, account snapshot state, actions and session UI. Embedding
hosts can connect `setLinkStore(linkStore(call))` using the original
`habits.v1.links.read`, `.edit` and `.open` endpoint names. Standalone Habits
discovers current installed apps that advertise `xyz.waozi.habits.links` at
version 1. Each provider verifies that its selected account and node match the
request. A provider describes its source and supported operations, returns a
revisioned snapshot, and owns its account records, sync and editor. A new
provider uses source `0`, with targets identified by `<app ID>/<target ID>`.
The legacy Practice and Diary source numbers are reserved for those apps.
Installed providers can use `links/service.ts` for the public types and request
handler. Discovery and snapshot merging run in Habits.

Practice downloads `private.inbe.v1.sessions` with its own cursor and outbox.
Habits sends round edits and deletions with the provider revision and waits for
the durable receipt. A revision change keeps a stale draft from overwriting
newer rounds. Failed edits keep the draft available for retry.

Diary exposes days with authored text or a verified photo. Opening a day
raises the installed Diary app and uses its day editor, account and outbox.
Guests can keep their habits locally. Linked practice sessions and Diary
entries require the matching account in each app.

On Android, use Edit → Link to → App shortcuts to select launchable apps by name.
Tap a shortcut on the habit to open that app. Only selected package names are
saved in `linked_apps`. The launcher list and localized labels stay on device.
A shortcut never sends habit data to the app or grants a check-in. It is
independent of the linked activity rules, including Diary exclusivity. The
chooser also lets you remove an app that is no longer installed. Compatible
activities use the provider's own open operation and account checks.

Session counts are indexed by date and shared by habits with the same practice
mask. Overview cells, counter limits, entries and completion statistics use the
same day projection. Practice statistics preserve the original sample limits,
source selection, durations, mood colors and daily hold averages. Temporary
cross-runtime and browser/native interaction fixtures exercise these paths. A
local Mesh round trip verified that independent clients receive the original
Practice session, round edits and deletion. Native verification opened the
installed Diary editor, saved an encrypted change and reopened it after a
restart. A Practice round entered through Habits also survived a provider
restart. A private Android 15 run additionally verified that a Habits day opened
the installed Diary provider, a real editor change uploaded encrypted records,
and the same day link reopened the exact saved text in a new Diary process.
Browser checks exercised both installed providers.

The column resize handle previews its width without writing records on each
move, then saves once on release. Pointer cancellation restores the saved
width. Left/Right adjust by eight pixels (Shift: one); Home/End select the
72/320-pixel limits. The optional Material stylesheet supplies shared control
states. Version-to-version benchmarks and their measurements stay outside Git
as private local comparisons.

Overview day columns use the widest translated heading measured in the current
system font, while preserving the four-to-seven-day layout policy. When the
minimum four columns exceed a narrow viewport, the table scrolls horizontally
as one area, keeping headings aligned with every habit's cells. The generic
single-line text measurement helper lives in `modules/ui/text-width`.

`data/document.ts` owns the document envelope; `data/merge.ts` owns row identities
and unknown-field-preserving merges. `data/store.ts` handles revision checks and
idempotent commit receipts. The guest imports neither account scoping nor the
sync queue. `data/account.ts` composes an optional store for an exact owner/server
pair, with monotonic edit timestamps and a bounded FIFO upload API. Record edits,
receipts and queued snapshots are persisted in one atomic document write.

Account stores use the original seven private collection identities. The
`private.inbe.v1.habit-settings` collection syncs only `habit_shop_borrow_limit`;
view preferences remain local, and guest data is never copied into an account.
An existing account's allowance is queued once without changing its value or
timestamp. Queue payloads are internal local v1 row snapshots. `data/sync/` separates collection identities,
schedule strings, choice dictionaries, row encoding, upload validation, page
staging, conflict rules and duplicate reconciliation.
The shared [Mesh client](https://git.waozi.xyz/ziran/mesh) owns the Inbe
v6 request, encrypted record envelope and signed account and device transport.
Habits selects its seven collections, calculates the original entry note-size
credit, and validates and commits the decrypted pages. An invalid record in a
selected collection rejects the page. Unrecognized setting keys and invalid
allowances are ignored, matching the original settings SQL. Each installed app
supplies its own store and scope to Mesh.
`uploads(limit)` converts those snapshots to the original decrypted exchange
records, with Unix milliseconds in `updated_at`, content-free deletions, UTF-8
note sizes and retained peer fields. Wire questions and answers are JSON strings;
history uses `before`/`after`. Local-only descriptions, session counts and wallet
dates do not overwrite peer fields. Invalid snapshots or peer copies fail the
whole requested batch without acknowledging or writing records.

`startSync()` captures the current server version and at most three uploads. An
account's first download sends no uploads. Its exchange exposes `request()`,
`stage(requestCursor, decryptedPage)` and `finish()`. Pages stay in memory until
the final cursor; malformed pages leave staging unchanged. `finish()` reloads
current account state, acknowledges only the captured upload sequences and saves
records, outbox, peer copies and server version with one atomic replacement.
Edits made during download keep their newer sequences. A failed write can be
retried; a completed exchange is idempotent. An intervening server-version change
returns a conflict without writing or acknowledging anything.

The server keeps the newer row as a whole, so rows carry what is needed to put
changes of two devices together. Older apps keep these fields without reading them.

- A counter adds up what each device did. `shares` of a day holds the count of each
  device with its time (`data/sync/shares.ts`); the rest of `count` comes from
  before or from an older app, and there the later one stays.
- Any other day is decided by time: of a tick and an untick, the later one stays.
- Habits, entries and rewards are joined by parts, such as the name or the color.
  `times` holds when each part changed (`data/sync/fields.ts`); of two changes to
  the same part the later one stays.
- Habits with the same name become one, and so do their counts.
- `startSync()` looks before it sends: without a download in the last ten seconds
  it takes no uploads along. The next exchange, which follows at once, sends them.

`tests/two-devices.ts` checks this with several stores and a server in memory.

Incoming reconciliation preserves pending local edits on timestamp ties, uses
the original deletion and immutable-history rules, repairs first-download habit
fields and retains earliest coin-start dates. Exact-name ID reconciliation and
ASCII case-insensitive duplicate merging preserve day and entry history without
a fixed habit limit. Queued rows follow their surviving IDs and refresh from the
final records. Incoming raw schedule/question/answer columns remain alongside
decoded values; local edits regenerate them. Record ordering matches the original
SQL snapshots. Peer timestamp parsing preserves fractional-second rounding and
timezone offsets used by the original SQL.

The shared UTC codec and RFC 7396 merge patch stay in Ziran's optional modules.
Temporary differential fixtures compare all six collection encoders with the
unmodified original SQL, including exact document bytes. Incoming fixtures also
compare timestamp conflicts, deletions, field repair, ID reconciliation and
duplicate history merging with the original SQL. Temporary cross-runtime checks
exercise pagination, write failures, concurrent edits and stale exchanges; these
do not establish complete sync parity. Temporary independent crypto fixtures
compare byte hashes and HMACs with Node's crypto library, Poly1305 with an integer
reference, and authenticated encryption with Node's ChaCha20-Poly1305. Encrypted
envelopes and request bodies match the original wire constants and field order,
including Unicode notes and deletions. Standalone Habits connects the exchange
to the Mesh login and signed records endpoints. A test against the original
Mesh server uploaded an encrypted edit from one device identity, acknowledged
its local outbox and downloaded the same edit under a second device identity.
The Linux account importer can preserve local edits queued by the original SQLite
app. `screens/profile.tsx`
only supplies Habits navigation and language to the separate Entity app. It does
not own Entity's screen, picture catalog or profile persistence.
The overview opens Entity through the current profile picture at the top right;
the picture updates after a saved selection, with a 44-pixel tap target.
The app imports Ziran's optional `modules/mui` for shared theme
tokens and control hover, pressed, disabled and focus styles. The name column
starts at 150 pixels and has a captured drag handle; Left/Right, Shift+Left/Right
and Home/End adjust it from the keyboard. Its saved preference is constrained by
the viewport. An empty inactive section is hidden except while dragging, when
it becomes a drop target. Habit order changes commit once on release, preserving the original
active-index insertion rules and pause/resume history; cancelled and outside
drops do not write records. Fresh profiles start with
meditation, reading, walking, drinking water and stretching in the selected
language; existing profiles retain their habits without adding starters.
The Meditation starter links breathing, meditation and pattern sessions, matching
the original default practice selection.
Record changes and completed sync exchanges use conditional document writes.
The provider compares the complete saved snapshot while committing. On conflict,
the app refreshes that snapshot before retrying, preserving the competing
writer's records, receipts and outbox.

`day/` separates draft state, answer validation, persistence actions, clock-field
bindings, answer rows, entry lists and entry/count dialogs. Cancelling discards
the draft; editing does not add another entry or increment a counter. Storage
failures keep the draft open with an error inside the dialog, allowing retry. A new
today span starts immediately with no answer records; opening it exposes its
clock-role labels and leaves the end empty until explicitly chosen. Entry and
day changes persist in one commit. Text answers retain the original 255-byte
UTF-8 limit; number answers accept up to nine ASCII digits. Clock interaction
state is retained by field ID across dynamic row refreshes and reset for each
opened entry. UI imports stay outside headless draft and persistence modules.
Entry actions resolve a live record in the current habit and day. Repeating a
deletion or span completion does not write again; a stale draft cannot restore
an entry that was deleted during editing. Pending and failed writes retain the
draft, and a receipt for an earlier draft cannot close its replacement.
Counter buttons disable while a write is pending and at their count limits.
Write failures appear inside the counter dialog so the same change can be
retried. The dialog hides when its habit or record store becomes unavailable.

The habit editor applies its form fields to the current saved record. A save
preserves concurrent pause/order metadata, the coin start date and dated
schedule history; change history describes the record actually replaced.
Missing or deleted edits cannot open a blank new habit or restore a tombstone.
Record composition lives in `editor/record.ts`, independently of the UI.

`app.tsx` opens standalone records for the selected Entity account or guest.
The `waozi/habits/embedded` library exports the Habits view and the host
interface. When a host uses the current Habits installation as its records
provider, it supplies the selected Entity account, Mesh node and signer.

```tsx
import { App, createHabitsTab } from "waozi/habits/embedded";

const habits = createHabitsTab(selectedHabitsScope);
export default <window title="Habits"><App session={habits} locale={currentLocale} /></window>;
```

`selectedHabitsScope` returns `{ owner, node, sign }` or `undefined`. The signer
signs with the selected Entity key. The installed Habits app validates the
signed request, owns the records and sync session, and confirms a write only
after its receipt is durable. The host can supply its own records provider
through the typed interface or the endpoint adapter.

```tsx
import {App,connectHost,connectServices,refreshHost} from "waozi/habits/embedded";
connectHost(connectServices(call));
export default <window title="Habits"><App/></window>;
// Call refreshHost() after the embedding application's account or sync changes.
```

The caller supplies `call(endpoint, request): string | undefined`, using the
original eight `habits.v1.*` endpoint names. `connectHost` also accepts typed
records, links, account, Entity event and sync providers directly. The records
provider is required. A host that provides no account endpoint can supply
unscoped records. A host with an account endpoint returns `missing` to select
its own guest records and reports an explicit `unavailable` status when its
identity check is temporarily unavailable. `undefined` denotes an omitted
endpoint. Other providers remain optional and report unavailability when absent.
Hosts that scope records by Mesh node include the exact `node` in the account
reply alongside `id` and `name`. Changing either the account ID or the node
clears Habits' view state and binds the new records and links. Once a host
supplies a node, a later account reply without one clears the current scope
until the host confirms the complete identity again.
The native embedding check used one Entity account authenticated to two Mesh
nodes. Each node received only its own encrypted edit. Switching nodes cleared
the previous draft and prevented a write from its old view.

The neutral inter-app link ABI is owned by `ziran/app/links`, not Habits.
Providers import that SDK module directly. Habits' `links/contracts`,
`providers`, `wire`, `service`, `installed` and `transport` preserve their existing internal
export names as thin adapters. Session presentation, target selection and legacy
activity masks remain Habits policy; session edit validation delegates to the SDK
after Habits resolves legacy masks to an explicit view.

The installed compatibility names remain `xyz.waozi.habits.links` version 1 and
`habits.v1.links.describe`, `.read`, `.edit`, `.edit-result`, `.open`. Link encoders
return `undefined` for malformed requests; adapters report `invalid` before
contacting a provider. Valid v1 bytes retain field order and bounds, including
signed 32-bit rounds and opening a historical Diary day without an entry ID.
Generic providers use source zero and their own app ID; the historical Practice=1
and Diary=2 mapping exists only in the Habits adapter for persisted records.
It does not restrict discovery to those apps.

Run the focused SDK consumer/compatibility test from the Ziran checkout:

```sh
tools/private-app ./ziran run ../../waozi/habits/tests/links-protocol.ts
```

`host/` separates provider contracts, wire codecs, endpoint calls, coin events,
account/sync state, lifecycle requests and view reset. Changing owners replaces the records and link
snapshots, reloads that owner's locale and cancels drafts, drags and dialogs.
Editor, entry, reward and column-resize writes retain their starting owner.
Reentrant provider calls cannot restore a previous owner. Linked reads and
edit/open replies retain their starting owner, including asynchronous polls:
stale replies cannot change the new snapshot, status, notice or editor, or
replace a new pending operation. A durable edit receipt remains successful
when its refresh switches owners, without completing the old editor. A failed
read of a previously known account clears its stores and blocks edits until the host
confirms an account or an explicit guest identity. An unchanged records
revision retains its snapshot, avoiding needless view-cache invalidation.

Successful record receipts publish the original stable daily half-coin facts,
undo facts and reward/daily-wallet events, then request host sync. Failed writes
publish neither. Entity delivery has its own status: it does not turn a durable
record save into a failed save. Identity is resolved before records, links or
sync are read. A failed identity check clears the account's records and links
until the embedding host confirms an account or explicitly selects guest access.
A failed records refresh clears the displayed snapshot
and blocks further writes until a successful read, while preserving the success
of an already durable receipt. Events and sync requests currently rely on the
embedding host; this does not implement login or authenticated transport.

Embedding hosts call `handleRequest({mode, language?, command?})` from
`embedded.tsx` and render `<App/>` inside their own window. The optional shared
`modules/app/protocol.ts` supplies `modes`: identify 1, frame 2, command 3, Save 4
and Back 5. Identification returns `inbe.habits`, its original name/icon metadata,
minimum API 1 and protocol `0x41505031`, without contacting services. Frame refreshes
the selected host, then applies its requested locale and consumes a pending
`leave`/`stay` reply once. Save returns `saved`/`failed`; Back returns
`handled`/`unhandled`. Explicit host refreshes advance pending record receipts
and link operations after confirming the current account. Successful receipts
request sync once. An account change discards stale completions.

The `leave` command returns `leave` immediately for a clean editor or `pending`
while the controlled confirmation offers Save, Discard and Keep editing. Failed
validation or writes retain the draft and produce `stay`; a successful save or
discard produces `leave` on the next frame. Switching owners invalidates the old
confirmation and reply. Save and discard return to the overview, matching the
original app. `navigation/` owns leave decisions and the Back order for
notices, dialogs, linked-round editing, habit editing and screens. Escape and
Android Back use that same navigation after top-layer dismissal.

Production commands `help:page`, `web:open`, `web:can-suspend` and first-day
coordinates retain their original semantics. Test-only screenshot seed commands
are not application features and are not included in the port.

Embedded hosts can supply `HabitsHost.profile` to read the selected profile
picture and open their shared Entity app. The service adapter preserves the
original `entity.profile` requests `picture` and `open`, including `queued`
open replies. Entity decodes the original public icon numbers and all 48
collection asset paths into its bundled picture atlases. Missing capabilities
and unknown pictures leave the image empty; an unavailable or failed open is
shown in a dismissible localized dialog. Host changes discard stale replies
without changing Entity's standalone profile. Standalone Habits continues to
open its composed Entity profile screen.

The plus beside today’s progress opens Quick add and Detailed add. Quick add
creates a named habit with the standard defaults. Detailed add opens the full editor.
