# Habits in TypeScript

Move all authored Habits application and behavior-test code to TypeScript and
TSX. The build runs `ts2zi`, checks the resulting Ziran, and lowers it to ZIR.
Kryon uses that output for the standalone and embedded `.zx` bundles, native
application, and web build. The same pipeline should work in Inner Breeze.
The generic Ziran extension should show the TypeScript, Ziran, ZIR, and target
outputs and point diagnostics to the authored TypeScript.

## Current state

Habits has 20 `.tsx` screens, 52 `.zi` modules and 8 `.zi` behavior tests.
The screens pass the Ziran 0.10.x TypeScript checker without `nativeInit`:
components take partial native props as JSX, and records built outside JSX
are complete literals. Habits pins Ziran 0.10.5 with Kryon, Plot and Entity
revisions whose TSX adapters take `NativeSlice` props, so `ziran check
--project` runs ts2zi lowering on every screen.

`ziran build --target=ts` lowers checked LIR into a byte-level TypeScript
runtime, so its output cannot become authored Habits code. Conversion uses a
new zi2ts mode that writes the native TypeScript dialect from checked ZIR, as
`zi2go` writes Go. It is developed in the Ziran checkout and lands through
the Ziran gate. `list/layout.zi`, `shared/coin_color.zi` and `model/rules.zi`
convert with it: Habits passes its check, tests and both bundles with them
as `.ts`, and all three reproduce byte-identically through `ts2zi` and
back. 19 of the 52 modules export today. Ziran master adds the spellings
they use (module constants, `NativeArray<T, N>`, numeric enums,
`nativeZero<T>()`, `ProgramExport`, `nativeDefined`, `try/finally` for
`defer` and `NativePtr<T>`), and Habits checks them after the next Ziran
release.

## Ziran work before conversion

- Spellings for an empty borrowed slice, which blocks 10 modules, and for
  borrowing an array or `Vec` element in place.
- The exporter: `NativePtr<T>` record fields and globals.
- Saving checked IR for generic procedures with default arguments is fixed
  in 0.10.5. `DocumentRecords`, `HabitsConnectServices` and the standalone
  Entity `Host` pass records of procedures across the host boundary and stay
  out of TypeScript exports.

## Habits work

1. Drop the `habit_`/`habits_` prefix from test names and locale keys, after
   the account-sync work lands.
2. Give the `model/frames.zi` family explicit imports for the package-scope
   names it uses (`HABIT_*` capacities, `FrameText`, the frame records), and
   move its top-level `#if` declarations into the package configuration.
   Have `AppTextFromCString` take a byte slice instead of a pointer and
   length.
3. Convert in groups as the exporter covers them: `list/layout.zi`,
   `shared/coin_color.zi` and `model/rules.zi` first, then the habit rules and
   models, then frame and screen state, and last the endpoints, document
   store, entry points, locale catalog and behavior tests.

Keep module and export names (the package's `[exports]` upstream contract),
`HabitsMain` and `CanvasAppMain`, action codes, service endpoints, document
keys, serialized field values, locale keys, conditional builds
(`KRYON_HOSTED_UI`, `PLATFORM_WEB`), fixed-size arrays and enum values stable.
After each group, run locale validation, `make test`, `make build-bundle`,
`make build-embedded`, `make native`, and `make web` with the locked
toolchain, check standalone and embedded Habits on a private display, and
confirm Gitea CI on the pushed revision. The last group must build through
`ts2zi` from a clean export and expose the same host interfaces and data to
Inner Breeze.
