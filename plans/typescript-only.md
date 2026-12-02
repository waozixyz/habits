# Habits in TypeScript

Move all authored Habits application and behavior-test code to TypeScript and
TSX. Build through `ts2zi`, checked Ziran, ZIR and the requested target. Preserve
standalone and Inner Breeze behavior and expose every stage in the generic
Ziran extension with diagnostics pointing to the authored TypeScript.

## Current state

The source tree contains 18 `.ts` modules, 20 `.tsx` screens and 44 `.zi` files.
The latter comprise 36 module roots and eight loaded frame fragments. All nine
tests still use Ziran: eight behavior tests and the account-storage test.
The manifest selects verified and pushed compiler commit
`8adf49224089f3bb7b0104b3d439290c134862cc` with an exact selective lock update.

Habit models, calendars, schedules, day storage, session rules and the locale
catalog now use TypeScript. This batch passes locale validation, all existing
behavior and account-storage tests, standalone and embedded bundle builds,
native and web builds, and incremental-build validation. All 285 UI keys across
ten languages match the prior catalog; achievement JSON is unchanged. Private
Alpha GUI checks cover habit creation, calendar navigation, hosted Entity,
return to Habits and persistence after restarting the exact production binary.
Exact current Breeze embedding remains a separate integration milestone.

The checked-source exporter survey handles 31 of the 36 remaining module roots.
`document_store` and `host/habits_endpoints` require generic procedure export.
`habit_changes`, `host/habits_sql_records` and `model/frames` stop on converted
imports. Convert the eight loaded frame fragments through their owning frame
module. Successful export alone does not establish correctness.

Seven prepared behavior-test TypeScript sources pass checked conversion and
byte-exact roundtrips. Five run through normal VM builds; form and profile also
return 42 using diagnostic bindings to their checked module identities. Their
normal source-name provider bindings need a compiler fix. Calendar export and
account-storage TypeScript checking also need upstream fixes. Preparation stays
under `build/typescript-migration/test-preparation`; production test paths have
not switched.

## Compiler work

- Land and verify imported formal-parameter storage resolution in the callee
  module during source export. The current compiler fails `habit_changes` at
  `HabitChangeQuestion` calling converted `HabitQuestionText`, whose formal
  uses `__ts_import_1.HabitQuestion`. Calendar's reduced `HabitScheduleSet` and
  `HabitScheduleWrite` calls also fail converted-import export. Account-storage
  export emits unqualified `HabitsSqlSnapshot` pointer casts despite the
  `Store` import namespace.
- Resolve authored TypeScript provider names in `--bind` against their staged
  checked modules, preserving the existing form/profile callback bindings and
  program-export names. Diagnostic module identifiers are not a production fix.
- Land and verify checked symbolic generic requirements in saved IR. Export
  callback signatures and dependent pool fields from that metadata, retaining
  declared type relationships. Do not infer them from concrete specializations
  or unchecked source text.
- Keep checks scoped to their owning package, including during `ts2zi`.
- Consume further compiler fixes only after Ziran's full bootstrap gate and
  upstream push. Update only Habits' toolchain pin to the exact verified commit.
  A public release is not required for development. Never run `ziran lock` or
  add a local toolchain override.

## Remaining Habits work

1. Coordinate an exact locked Breeze dependency update and fresh embedded GUI
   verification with the Breeze owner, preserving its separate active work.
2. Convert the remaining habit rules and models, then the loaded frame family
   and screen state, then services, document storage, entry points and tests.
   Use `zi2ts` output and fix converter failures upstream. Resolve package
   imports and conditional declarations without changing their behavior.
3. Verify source roundtrips and behavior for each group with the locked tools.
   Run locale validation, `make test`, the account-storage test,
   `make build-bundle`, `make build-embedded`, `make native` and `make web`.
   Coordinate private-display standalone and embedded checks on Alpha.
4. Commit and push each verified milestone. Report local tests separately from
   Gitea Actions, and keep build, install and release status distinct.
5. Verify the generic extension's Run/Inspect view shows TypeScript → Ziran →
   ZIR → target for both standalone and embedded builds. Report any compiler
   or extension gap upstream with its exact reproduction.

Keep package export module names, exported names (`HabitsMain`,
`CanvasAppMain`), action codes, service endpoints, document keys, serialized
fields, locale keys including `habit_link_diary`, conditional builds
(`KRYON_HOSTED_UI`, `PLATFORM_WEB`), fixed-size arrays and enum values stable.
The final tree must contain no authored application or test `.zi` files and
must preserve the same host interfaces and data when embedded in Inner Breeze.
