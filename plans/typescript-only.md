# Habits in TypeScript

Move all authored Habits application and behavior-test code to TypeScript and
TSX. The build runs `ts2zi`, checks the resulting Ziran, and lowers it to ZIR.
Kryon uses that output for the standalone and embedded `.zx` bundles, native
application, and web build. The same pipeline should work in Inner Breeze.
The generic Ziran extension should show the TypeScript, Ziran, ZIR, and target
outputs and point diagnostics to the authored TypeScript.

## When to start

Habits' current compiler pin predates the packaged `ts2zi` path. Start when a
shipped Ziran revision includes the converter and package integration, passes
its TSX parity checks, and supports the generic extension's build stages. Test
that revision with both Habits entry points before migrating the first module.

The current lockfile builds 20 `.tsx` files and 52 `.zi` modules. Gitea Actions
runs the six behavior tests and four build targets on every push.

These parts need additional compiler support or refactoring during migration.

- Preserve fixed-size arrays, typed constants, and enum values in habit
  records, schedules, statistics, frame state, and action codes.
- Preserve conditional builds such as `KRYON_HOSTED_UI` and `PLATFORM_WEB`,
  the native functions in `habit_days.zi`, and exported names such as
  `HabitsMain` and `CanvasAppMain` across the host boundary.
- Give the `model/frames.zi` family explicit imports before converting its
  shared scope. Extend the locale generator's source checks and output when
  moving `locale/catalog.zi` to TypeScript.

## Conversion order

1. Start with `list/layout.zi`, `shared/coin_color.zi`, and `model/rules.zi`.
   These small modules exercise layout math, Kryon values, and string handling.
   Then move `habit/habit_date.zi` and `habit/habit_session_rules.zi` with
   their behavior tests.
2. Convert the remaining habit rules and models, then frame and screen state
   once the compiler supports their arrays, constants, and enum layouts.
3. Convert the endpoint declarations, document store, and standalone and
   embedded entry points after checking their wire and host interfaces. Move
   the generated locale catalog and all six behavior fixtures to TypeScript.

Keep module and export names (the package's `[exports]` upstream contract),
action codes, service endpoints, document keys, serialized field values, and
locale keys stable throughout. After each group,
run locale validation, `make test`, `make build-bundle`, `make build-embedded`,
`make native`, and `make web` with the locked toolchain. Check the relevant
standalone or embedded behavior on a private display and confirm Gitea CI on the
pushed revision. The last group must build through `ts2zi` from a clean export
and expose the same host interfaces and data to Inner Breeze.
