# Habits in TypeScript

Move every authored application and test source to TypeScript and TSX through
`zi2ts` → `ts2zi` → checked Ziran → ZIR → target. Preserve standalone and Inner
Breeze behavior and the public package contracts.

## Remaining conversions

Ten application `.zi` files remain: `draw`, `model/frames` and its eight loaded
frame fragments. The other application modules and all nine retained tests use
TypeScript. Adopt exporter output without handwritten replacements.

- Preserve the hosted deferred `Context.AppKeyboard(KeyboardFocused())` branch
  in `draw`, including its lexical defer scope.
- Preserve every conditional declaration and body in the frame family before
  adoption. Keep `KRYON_HOSTED_UI`, `ANDROID_BUILD`, `PLATFORM_WEB`, target
  ZX/WASM and OS WEB behavior.
- Fix general parser, checked IR, serialization and export support upstream.
  Existing `nativeDefined`, `nativeTarget` and `nativeOS` contracts cannot recover
  inactive branches already discarded by the configured checked graph. Do not
  weaken brands, waive checks, introduce facades or combine target snapshots.

The upstream `codex-ziran-whats-the-curernt-stat-of-ziran` task owns authored
source preservation and the checked conversion pipeline.
Adopt further compiler milestones through normal selective updates after their
full upstream gates. Never run `ziran lock` or create a local toolchain override.
Keep generated maps and IR paired with the exact toolchain that wrote them.

## Open verification and publication

- After the final conversions, coordinate a normal exact Breeze dependency update
  and fresh embedded GUI verification. Preserve the separate Breeze work.
- After the remaining conversions, run every existing behavior and account-storage
  test, standalone and embedded bundles, native desktop and web builds, incremental
  verification and private-display standalone and embedding checks.
- Verify the generic extension's Run/Inspect view shows TypeScript → Ziran → ZIR
  → target for standalone and embedded builds. Report any remaining gap upstream.

Use the manifest's exact locked toolchain, `GOMAXPROCS=2` and `ZIRAN_JOBS=1`.
Coordinate the shared heavy-build allocation. Kryon's project CLI accepts
`--locked`; pass `--checks` to compiler commands. Compare native controls using
that same checking flag. Keep local test results distinct from Gitea Actions and
keep pushed, installed and released status distinct.

Keep exported names (`HabitsMain`, `CanvasAppMain`), action codes, service
endpoints, document keys, serialized fields, locale keys including
`habit_link_diary`, fixed-size arrays and enum values stable. The final tree must
have no authored application or test `.zi` files and must preserve host interfaces
and data when embedded in Inner Breeze.
