# Routines in Habits

**Open for review · 2026-12-10.** This plan records the design and proposed implementation order.
Implementation starts after owner approval.

## Product direction

Use the Routine habit-page proposal as the visual starting point. Put the habit’s identity and
today’s action first, with linked practices next to the action and progress below on narrow screens.
A routine is a named, ordered sequence of existing Habits records. It can start with a single habit
and grow at the user’s pace. Today’s routine gets its own checklist, and a habit page can show where
that habit belongs and open the checklist at that step.

The owner wants the page without a rewards section. History dots run continuously from the first
recorded date through the latest recorded date, including dates in between, with no Monday
alignment, leading blanks, or trailing padding. The existing Shop and habit accounting are outside
the scope of this page design. The proposed routine outcome has no reward or wallet entry of its
own.

## What Fabulous documented

| Evidence | What it establishes |
| --- | --- |
| Fabulous’s own origin account and its December 2018 magazine retrospective | The team describes breaking broad goals into small actions, and the retrospective dates the app’s launch to 2014. These sources give an origin and a product principle. The early release-by-release sequence remains unverified. [Fabulous origin story](https://www.thefabulous.co/about-the-fabulous.html) · [2018 launch retrospective](https://blog.thefabulous.co/fabulous-the-morning-routine-app-loved-by-ceos/) |
| Google’s 2016 award coverage and its July 2017 case study with co-founder Taylor Ling and app screenshots | Google dates the Material redesign rollout to 2015 and documents the redesigned onboarding asking for a commitment to water, breakfast, and exercise. The pictured first action is water in a Morning Ritual. An alert could lead straight to a timed activity with an illustration and sound. The case study describes the redesigned experience, and supplies no feature-by-feature date for the 2014 build. [2016 Material Design Awards](https://design.google/library/material-design-awards-2016) · [Google Design case study](https://design.google/library/engagement-is-fabulous-health-app) |
| Duke Clinical Research Institute’s 2017 presentation and Fabulous Magazine’s March 2018 first-person account | Duke displays an early Journey roadmap with Drink Water and later locked Great Breakfast and Dance Your Way. A participant describes starting with three mornings of water before adding breakfast and dancing. This supports gradual introduction in the observed versions. It does not establish a universal day-by-day unlock schedule or a date for the first release of custom routines. [Duke presentation, slide 28](https://rethinkingclinicaltrials.org/wp-content/uploads/2017/05/GR-Slides-01-27-17.pdf#page=28) · [Participant account published by Fabulous](https://blog.thefabulous.co/5-fabulous-strangers-unexpected-journey/) |
| Fabulous’s 2019 cue article and current help | Fabulous gives a bedside bottle as a cue for the first morning action. Current help describes stacked habits in an ordered checklist, routine-level weekday alarms, reordering, and a configurable after-midnight reset. Those help pages describe current product behavior. [Fabulous on cues](https://blog.thefabulous.co/why-you-should-create-a-reminder-every-day/) · [Routines and habits](https://help.thefabulous.co/en/articles/101000427095) · [Weekday schedules](https://help.thefabulous.co/en/articles/101000431973) · [Reordering](https://help.thefabulous.co/en/articles/101000431993) · [Reset time](https://help.thefabulous.co/en/articles/101000561634) |

For Habits, the inference is that a first routine should be useful with one small step, a cue the
user recognizes, and an obvious next action. Suggest starting small during creation and let people
add or rearrange steps whenever they choose. Prescribed journeys, timed unlocks, and full-screen
alarm experiences are beyond this proposal.

## Current app and account baseline

The source review used Ziran `7ff42ad`, Habits `e11d5d9` plus the current working tree, Practice
`9c41264`, and Breeze `22fe05b`. The separate Habits design lane owns
`design/habit-page-proposal.tsx`, a fixture-driven prototype in the Habits checkout. The current
product enters through `app.tsx` or `embedded.tsx` and renders `app-view.tsx` and
`screens/habit-details.tsx`. The prototype’s check-in and practice controls illustrate placement.
The production actions, record selectors, and navigation supply their behavior.

| Current surface | Implication for routines |
| --- | --- |
| Habits `habit/actions.ts`, `habit/day-view.ts`, `habit/completion.ts`, `day/entries.ts`, and `habit/schedules.ts` | A habit day is keyed by `habit_id` and integer `local_date` (`YYYYMMDD`). Plain check-offs, count targets, recorded zero for avoidance, spans, questions, and linked session floors use different action paths. Schedules already support dated revisions and daily, weekly, monthly, yearly, formula, and none. Routine order has a separate meaning from the overview’s `sort_order`. |
| Habits `history/` and `statistics/` | The existing calendar uses Monday-first weeks. Use the same dated selectors and day-detail paths for a new chronological dot view. Keep existing calendar and detailed statistics accessible. |
| Habits `data/{records,wire,document,account,standalone}.ts` and `data/sync/` | Guest and selected account are separate. Native and Android use the document provider, and browser uses IndexedDB. Entity selects an exact owner and preferred node. Account reads wait for the first complete download. Commits have revision checks, canonical v1 receipt bytes, durable writes, and an outbox. `serverVersion` and `syncCopies` keep the sync cursor and retained peer documents. The six private Mesh collections cover habits, days, entries, changes, rewards, and coins. Settings are a local record group. |
| Practice `registry.ts`, `account.ts`, `sessions.ts`, `habits.ts`, and Habits `links/` | Practice owns `practice-sessions-v1.json` and `private.inbe.v1.sessions`, with stable activity IDs and saved start-day, round, duration, repetition, and mood data. Habits discovers qualified targets and reads or edits sessions through `xyz.waozi.habits.links` v1. The general link contract includes an open operation, but the current Practice provider supplies read and edit. Launching a specific Practice runner and resuming the originating routine need an explicit contract. |
| Breeze `app.tsx`, `state.ts`, and Habits `embedded.tsx` / `host/installed-client.ts` | Breeze hosts published Habits, Practice, and Diary panels against the same Entity owner and node. Installed Habits owns the Habits records and the versioned service. Breeze owns tab selection and hosts the panels. Its Practice panel reads sessions through the installed app and has no routine runner or Practice replica. |

Read-only local evidence included a native v1 guest document with habits, date-keyed day rows,
settings, and commit receipts. An original account SQLite snapshot had populated habits, days,
entries, change history, receipts, and retained synced record copies. Its outbox, local deletion
authorization, and remote ID map tables were present and empty in the inspected snapshot. The
current account envelope and encrypted collection mapping were traced through `data/account.ts`,
`data/sync/{state,collections,encode,exchange}.ts`, and the Linux exporter in
`tools/export-account.py`. Live Mesh validation is reserved for a dedicated account during
implementation. The adjacent Practice/Breeze work has its own plan and provider prerequisites.
[Practice and Breeze open work](2026-12-09-practice-breeze.md)

## Creation, editing, and daily use

1. Put a Routines entry in the Habits overview with due routines, next scheduled date where useful,
   and a way to create one. Add **Add to routine** on the single-habit page. The overview remains
   usable for individual check-ins throughout. Confirm the exact placement with the design lane.
2. Create a draft with a name, an optional cue such as “After my first coffee,” and one selected
   existing habit. The same picker can open the normal habit editor and return with the new habit
   selected. If a user abandons routine creation after saving a new habit, that habit remains
   available in Habits. An empty draft cannot activate. Suggest one step, and let the user add more
   immediately. Allow a routine name that matches a habit name, and use stable IDs throughout.
3. Append additional habits from a searchable list. Allow reorder by drag and by explicit Move up /
   Move down controls. Save a single ordered draft. Removing a step removes the membership. A habit
   can appear once per routine and, under the proposed default, in several different routines. When
   two routines reference the same habit, a recorded habit day can satisfy both. Show “Already done
   today” instead of asking for the same log again. Warn when a selection has no upcoming overlap
   with the routine’s planned days. Support edit, pause/resume and archive. Require explicit
   confirmation for a permanent removal if that action is approved later. Archive is the initial
   removal path and keeps history available.
4. A due routine can start early or late on its scheduled date. **Start** opens the ordered
   checklist and focuses the first unresolved eligible step. **Continue** restores the same
   occurrence after navigation or relaunch. Users can do any eligible step. Tapping its name opens
   the habit or dated record. The step action opens the corresponding check-in, counter, entry or
   linked practice flow. Escape, Android Back, and browser navigation return to the same date,
   routine, and focused step. Opening a habit from the overview still behaves like a normal
   single-habit visit.
5. The habit page keeps its own primary action and daily goal. If it belongs to a due routine, show
   the routine name and its next action with a link into that checklist. Show a compact list when
   several memberships apply. Without a due membership the same page still supports the normal
   check-in, linked practices, chronological history and details. On the routine page show the
   ordered checklist, a short summary of the day, and the routine’s own history.

## Schedule and reminder policy

- Initial schedule types are **On selected days** (daily is all seven days) and **Manual**. A
  scheduled routine has an optional minute-precision wall-clock time. The day list determines which
  dates are expected, the time is a cue, and a separate reminder preference controls delivery. A
  written cue is always allowed. Text such as “after breakfast” appears in the app and is never
  evaluated as a sensed event. Manual mode creates an occurrence only when the user starts it and
  has no missed days. The first version has at most one occurrence per routine and civil date,
  including manual use. On an off-day, the existing individual habit actions are available.
  Routine-specific ad hoc runs on off-days are a later decision.
- A routine’s schedule is evaluated first. Within a scheduled or manually started occurrence, use
  each member’s dated habit schedule and activation state. A habit explicitly configured with no
  schedule can participate whenever the routine runs. A scheduled habit outside its own plan, or a
  member already inactive at occurrence creation, is **Not due** and does not enter the completion
  denominator. If all members are ineligible, show **No steps due** and do not create a missed day
  or send a reminder. Show a missing/deleted member clearly, offer replacement in the editor, and
  preserve any prior occurrence snapshot. For unstarted historical dates, resolve the effective
  routine revision and dated habit schedule, including activation changes where supported by
  `habit/changes.ts`. When old records leave past eligibility unknown, display **Unrecorded** and
  exclude that date from the missed and planned totals. Today’s activation state must never rewrite
  prior planned dates.
- Use floating device-local wall time for future reminders. Persist the civil date on creation and
  keep the observed zone/offset and close time for an existing occurrence. Never derive the identity
  from an alarm timestamp or re-bucket historical dates after travel. Two devices on different
  calendar dates can legitimately open different dates. If they open the same date, converge on one
  occurrence and one frozen checklist. The default day boundary is local midnight. If a view stays
  open across it, finish only the captured date via explicit history review. Where a form already
  captured a habit date, let the existing action handle and identify that date. Keep both a
  23:59–00:01 span and a Practice session’s original start-date attribution under their current
  rules.
- `modules/time/native.c` returns the first matching instant in a DST fold and no instant for a
  missing local minute. Specify and test one reminder per date, earliest instant in the fold, and
  the first valid minute later that same date for a gap. If the whole local date is absent, skip its
  reminder. Keep stored minute-of-day separate from any one-based minute used by existing time
  fields. Test date-line travel, resume from sleep, wall-clock changes, leap days and zone changes
  while a checklist is open.
- Android habit reminders already use the `alarms` service, app-local pending occurrences, and a
  `reminder-` prefix. For routines, own a distinct prefix and bounded queue, use the same
  replace/permission/status lifecycle, and reconcile after schedule, account/node, locale, clock or
  zone changes and on startup/resume. Cancel obsolete alarms on pause, archive, account switch, or
  completion/skip on this client. Offer reminders only for providers that can actually deliver them.
  Denied or unavailable delivery stays visible in settings, while planning and check-ins remain
  usable. If both a routine alarm and a member alarm are enabled, disclose the two reminders and let
  the user disable one. Avoid changing existing habit alarms implicitly.

## Completion, skips, and history

The date’s checklist separates **what was planned**, **what the habit currently reports**, and
**what the user recorded for the routine**. Opening the routine or a practice does not record
completion. Existing habit data can supply evidence for a routine step, including a same-day action
recorded outside the routine. A pending write can show as pending, and successful completion
requires durable data. Keep the routine resumable when a save or provider read fails.

| Action or condition | Proposed result |
| --- | --- |
| Check off a simple habit, save an entry, adjust a counter, or stop a span | Call the normal action with the selected habit and captured date. Use the existing Habits day-completion predicate for the result. Observe a valid recorded zero for avoidance and the linked session floor. An open span shows **Running**. Entry Save, answer Skip, back, and cancel keep their current meanings. Routine skip is a separate control. |
| Skip this step / undo skip | Record an explicit routine-only choice. Keep it visible and move focus to the next unresolved step. Undo restores the live step state. A step skipped here may still be logged normally on its habit page. Before finishing, that later log is available if the user undoes the routine skip. |
| Finish routine | Enable when all eligible steps are resolved by evidence or an explicit step skip. Capture a reviewed outcome and references to the evidence. **Complete** means all eligible steps satisfied. At least one done plus at least one skipped gives **Partial**. All eligible steps skipped gives **Skipped**. A zero-eligible checklist gives **No steps due**. One confirmation records the result and returns to the summary, with a way to reopen that date. No bulk habit log or separate wallet action. |
| Leave mid-session / Skip routine | Leaving preserves the resumable occurrence and already saved habit activity. Once the date closes, an unfinalized occurrence with a recorded action is **Unfinished**, even if all checks were ready. A due date with eligible steps and no routine activity is **Missed**, derived without a write. **Skip routine** records an intentional **Skipped** outcome and keeps any completed step evidence visible in its details. Undo that skip returns to the existing checklist. |
| Correct a prior day | Open the date’s details, then explicitly review and reopen the occurrence to revise its outcome. Use existing dated habit editors for corrections to actual habit facts. A closed routine reflects the facts recorded at its finish. If a referenced habit entry or Practice session is later corrected, show current evidence and a review state without silently rewriting the saved routine outcome. Keep ordinary per-habit history live. |

For routine history, the first and latest records come from explicit occurrences (start, step skip,
routine skip, or finish/correction). For the habit history strip, use genuine saved day/entry or
matching linked-session dates, including a recorded avoidance zero. Exclude tombstones, empty
generated/default rows, and future records. A started span can be a running day. Before the first
record, show an empty history message. After the latest record, show today’s due state in the
check-in card. Missed dates beyond the last dot can be inspected from the existing dated navigation
or routine schedule view.

Between the bounds, emit one dot per civil date in chronological reading order. Unscheduled and
paused dates are neutral. Distinguish done, partial, explicitly skipped, missed, running/unfinished,
and unavailable where applicable, with text or shape alongside color. A tap, keyboard activation, or
assistive technology opens that exact date. Date range labels and optional month markers must never
insert columns or reset the flow. Virtualize rows or page by contiguous ranges for long history. If
routine summary totals are shown, include eligible scheduled dates in planned totals and count
manual runs separately. Keep streak metrics out of the initial routine summary until skip policy is
approved.

For example, a Wednesday-and-Friday routine finished on Wednesday and explicitly skipped the
following Wednesday shows eight consecutive dates. Friday is missed if it had eligible steps. The
other intervening days are off-schedule. The following Wednesday is skipped. The first Wednesday
occupies the first slot even on a wide screen.

## Practice, Diary, and Breeze

- A routine step initially references a habit. Existing linked practices surface through that habit
  using qualified `app` plus target ID, the existing links read path, and `links/counts.ts` /
  `links/sessions.ts`. Use installation and account scope to resolve these links. Practice keeps
  session creation, details, rounds, mood, and edits. Diary keeps its own records. A routine may
  store a compact evidence reference, never an imported session, answers, or journal content.
- Where a linked activity already has a supported open action, use it. Expose running a specific
  Practice activity only after Practice publishes a scoped capability for launch and return. The
  request needs a target, originating routine/step/date, and an opaque return token bound to the
  selected owner/node. Practice keeps its own runner minimums and save rules, and may return the
  durable `(app, session_id, local_date)` once saved. Habits refreshes the links snapshot and
  validates the session and date before presenting it as evidence. Handle cancellation,
  interruption, sessions too short to save, discard, pending writes, and deletion. After a lost
  callback, refresh and resolve the normal link reference without issuing a second save or taking
  credit for a different date. If the installed app or action is unavailable, show that on the step
  and keep explicit skip available.
- Breeze should render the same embedded Habits view and use the installed Habits owner for reads
  and writes. Changing tabs, reopening the shell, or running standalone and embedded together must
  preserve a single occurrence. Account/node changes clear drafts, pending return tokens, and
  notices from the previous scope. Browser support for installed providers uses Ziran’s browser app
  registry. Verify the actual package cohort, Linux UI provider lifecycle, and closure of the
  relevant Breeze pin and service work.
  [Practice and Breeze integration dependencies](2026-12-09-practice-breeze.md)

## Persistence and synchronization proposal

| Record | Identity and contents |
| --- | --- |
| Routine and definition revisions | Stable opaque `routine_id`. Each version has `revision_id`, `effective_from` civil date, name, optional cue, schedule kind/weekday mask/minute, active/paused/archived state, schema version, and one ordered list of stable `step_id` → `habit_id` references. Revisions apply prospectively. A new routine can start today. A later edit applies today only if that date has no started occurrence locally, otherwise from the next local date. In either case an existing occurrence keeps its snapshot. |
| Occurrence | One key `routine_id + local_date`, with definition revision, snapshot of ordered step IDs and label/eligibility needed for history, zone/offset and close instant. Persist the snapshot at first Start or Skip. Keep current habit references resolvable from IDs. Display the saved label when the underlying habit disappears. Store an explicit finish/skip/reopen decision and enough evidence to reconstruct the accepted outcome. |
| Per-step decisions and evidence | Key by occurrence and step ID. Store explicit skip/undo and, on finish, minimal habit-day or provider-session references and observed revisions. Keep time of action separate from the civil date. If representation needs deletion or resets, retain tombstones or explicit undo revisions so an offline replica cannot resurrect the old state. Keep delivery authorization and pending alarm handles device-local. |

**Local durability.** Prefer an additive, versioned routine section in the existing `habits-v1.json`
envelope, validated independently from the v1 records payload. Then routine state, its durable
receipt, and queued sync operations can share the same conditional document write. `storage.writeIf`
protects read-modify-write operations against a single document. Keep the original v1 field
order, canonical bytes, baseline revision/receipt comparison, and collections. Use separately
versioned routine requests and receipts for new operations. If the current v1 account path cannot
preserve and advance the routine additions through every write, compaction and reconciliation path,
resolve this before enabling routines. A habit action can commit and the app can exit before the
routine records progress. On reopen, reread habit evidence and reuse it. A failed routine save must
never reverse a committed habit or Practice action.

**Encrypted synchronization.** Add separately named private routine collections under the existing
account Mesh protocol for definitions and occurrence data, with explicit versioned schemas. Keep
routine edits out of old habit rows, settings, and Practice sessions. Give routine operations their
own queue and peer copies inside the additive envelope. The v1 sync code rejects unfamiliar groups
when refreshing queued rows, so appending routine writes to the legacy outbox would break an old
client. Extend the collection filter, encode/decode, staged inbox, sequence mapping and
acknowledgment in a routine-aware account adapter. Apply accepted sync state through the same
conditional document replacement. Prove that an old client’s filtered sync, full refill and pending
outbox writes preserve routine rows on the node and do not lose local routine queues when clients
share a store. If same-store compatibility cannot be proved, require a negotiated schema gate or a
verified non-writing old client before activation. Extend the installed records interface by
capability or a versioned companion and leave v1 endpoints usable for existing consumers. An older
Breeze/host must continue providing its existing Habits functions without presenting writable
routines.

**Conflicts.** At local save use a base revision and stable operation IDs. A retry after an unknown
receipt reuses the ID and the same payload. A stale editor reloads the winning revision and offers
the draft again for deliberate reapply. Across devices, treat order and schedule within an effective
revision as one value so concurrent reorder cannot produce duplicates or half an order. Pick a
stable winner per same-date revision using a monotonic causal counter and stable operation ID as
tie-breaker. Use the same ordering for competing decisions on one step, but merge decisions on
different steps. The occurrence header and terminal decision each need a deterministic winner. When
two offline snapshots differ, keep one header and retain losing decisions for review. Apply only
matching step IDs with matching habit identity. A finish against a different snapshot or superseded
explicit decisions requires review before it counts as complete. Distinct-day occurrences never
conflict. Support duplicate delivery and out-of-order pages. Existing Habits inbox reconciliation
can merge duplicate habit IDs in `data/sync/reconcile.ts`. Apply its verified ID map to live
routine memberships and new evidence in the same reconciliation, collapse duplicates in order, and
keep historical labels. Never resolve a routine reference by display name alone.

**Migration and rollback.** A guest or account document with no routine section opens with an empty
routine index. This includes an original SQLite import. A routine-aware recovery rebuilds the index
from the encrypted routine collections on the selected node. Preserve existing habit IDs, dated
schedules, days, entries, links, wallet, settings, receipts, remote versions, peer copies, and queued
writes.
Adding a habit to a routine creates prospective membership only. Never infer old routines from
labels, reminders or synchronized Practice history. Account/guest switching selects a different
store and never copies routine data into another scope. Keep old documents readable, and confirm
restore on a fresh client before enabling the feature. Validate new schema bounds, IDs, dates,
sizes, ordering and references. Fail a malformed routine extension without presenting it as an empty
account or deleting unrelated data.

## App and reusable C boundaries

Habits owns routine rules and copy, reference resolution, editing and history projections, the
app-specific sync schemas, and routing to existing check-ins. Practice owns activity execution and
data. Breeze owns composition through published contracts. Shared code gets no Habits scope
selection, rewards, or Practice identity rules.

Reuse `modules/time/native.c` for dates and host time conversion, `modules/records/native.c` for
generic record/order primitives, `modules/storage` for document I/O, `modules/sync` for outbox/inbox
primitives, and `modules/mesh` for signed encrypted account transport. Use `modules/ui`,
`modules/mui`, `modules/i18n`, and existing Ziran app/service bindings for controls and installed
integration. If a reusable operation is missing, add it in the owning C99 module with a thin typed
native entry and one `native.json` for Linux, Android, and browser WebAssembly. Examples are a
calendar resolver for DST gaps or a generic accessible reorder control with independently useful
consumers. Keep the existing Habits recurrence policy and history interpretation in Habits. The
Android alarm host is a provider, with app-owned schedule rules. Any reusable UI is built with the C
ZX UI builder and CSS resources. Follow the app package manifests and lockfiles when consuming
published modules. [Ziran architecture](../docs/vision.md)

## Platform parity and accessibility

| Target | Required checks before calling the feature available |
| --- | --- |
| Linux | Standalone and Breeze on a private display. Verify keyboard order, focus recovery, month and date navigation, offline close/reopen, and an actual installed-provider round trip. A background system reminder requires a separate supported provider. |
| Android | Phone layouts, touch reorder with scrolling, system Back, process death and restart, alarms with permission granted and denied, reboot/zone replacement, and the signed installed-provider path. Reuse the alarm service within its actual capabilities. A tap directly into a routine requires adding and testing scoped launch payloads, since current alarm notifications do not provide that route. Breeze and standalone must not both arm the same routine. |
| Browser | Same product actions, dates, history, scope and encrypted sync with WebAssembly and IndexedDB. Exercise two tabs competing on one local revision, reload while saving, and installed-link paths in the supported browser environment. A closed-tab reminder requires a proven browser delivery provider. A foreground timer earns no background parity claim. |

Use the current app’s locale registry, direction, and theme. Add complete translations for every
shipped Habits catalog touched (109 at review), with named placeholders for dates, counts and action
labels. Format times according to locale/clock preference and give weekday labels accessible full
names. Preserve user-entered text across locales. Mirror layout and reading order in RTL without
reversing the underlying dates or saved step order. Announce the action state, position on reorder,
progress and write failures through suitable accessibility labels and live status. Support
keyboard-only operation, visible focus, screen readers on each host, reduced motion, large text,
narrow widths and high-contrast light/dark themes. Make each dot’s hit area or equivalent date
navigation operable without requiring precision tapping. Preserve the full selected date and state
in its accessible name.

## Implementation stages and focused acceptance checks

1. **Review product and data contracts.** Agree on the owner decisions below, the exact links
   capability with Practice/Breeze, and the old-client/mixed-version matrix. Confirm habits data
   samples and stable source paths against the current tree. Validate a written state table before
   building controls.
2. **Deliver guest creation and daily use on the shared screen.** Reuse real habit selectors and
   actions. On the three hosts, create a one-step routine, add a second existing habit, reorder it
   with and without dragging, remove membership, and reopen after restart. Verify manual/weekday
   schedules, empty and all-ineligible drafts, paused/deleted/missing habits, a habit in two
   routines, and scope exit. Exercise a check-off, target above one, avoidance zero, required
   answers, running span, and pre-completed linked habit. Verify cancel, durable retry, skip, undo,
   partial, complete, explicit skip, unfinished and missed separately. A save followed by process
   exit before routine finish should preserve the habit and allow a single finish after restart.
3. **Finish history and account sync before enabling routines on signed accounts.** Verify a first
   record on Wednesday, month/year crossing and neutral gaps, a latest record before today, one-day
   and empty histories, and long histories on narrow screens. Confirm exact date focus and
   accessible states. Use an existing-style v1 SQLite export and account document with pending
   writes, receipts, tombstones, unknown peer fields and original identifiers. With two signed
   clients and a dedicated node/account, exercise full refill, account recovery onto a fresh client,
   offline order conflicts and same-day starts, duplicate deliveries, delete/undo races, habit ID
   reconciliation, and old client interoperability. Inspect stored routine IDs, outcomes and queued
   writes after cold restart or browser reload. Verify that changing the node or owner while a
   commit is pending leaves the new scope clean.
4. **Verify reminders and linked execution with the adjacent lanes.** Test supported notification
   behavior across permission, timezone, DST, midnight, pause and archive cases, and absence of
   stale/doubled alarms in Breeze/standalone. Walk a real Practice session from start through a
   durable save and routine return, plus cancelled, too-short, deleted, provider-missing, scope
   mismatch and duplicate callback cases. Confirm old linked sessions and Diary still open through
   their normal paths. Use the current installed contracts rather than prototype data. Verify locale
   and accessibility behavior across the platform matrix before acceptance.

Start verification with the current `npm run check:habits`, Breeze’s documented source checks, and
the existing Habits record, schedule, and sync verification paths. Exercise the platform cases with
private GUI sessions and disposable account data when implementing. Record local and CI evidence
separately. This planning task verified the document and source references only.

## Owner decisions still open

| Decision | Recommended first version |
| --- | --- |
| Where are routines most discoverable? | Overview entry with a small due list plus **Add to routine** and a membership link on the habit page. A manual starter can suggest a name and cue, but create only on confirmation. Decide whether to add an optional first-run prompt. |
| Should a habit count in several routines and follow its own weekdays? | Allow shared daily evidence, respect each habit’s dated schedule, and include habits configured with no schedule on routine days. Decide if any member should be routine-only or require a separate check-in per routine. |
| How strict are completion and backdating? | Explicit Finish, partial credit visible as a distinct outcome, one occurrence per date, and explicit prior-day reopen. Decide whether all-green should finish automatically, how much history can be reopened, and whether a skipped day is neutral for future routine streaks. |
| How should late-night and notification behavior work? | Local midnight and a floating wall-clock cue with device-level opt-in where delivery is supported. Decide whether a configurable cutoff, fixed time zone, and Linux/browser background delivery must ship with the first version. |
| How far should Practice integration go? | Ship existing linked-habit support with the checklist, and add direct Practice launch and return once the scoped contract is proven. Decide whether standalone practice steps without an associated habit are needed in the initial version. |
