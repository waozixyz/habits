# Habits in TypeScript

Move all authored Habits application and behavior-test code to TypeScript and
TSX. Build through `ts2zi`, checked Ziran, ZIR and the requested target. Preserve
standalone and Inner Breeze behavior and expose every stage in the generic
Ziran extension with diagnostics pointing to the authored TypeScript.

## Current state

The source tree contains 12 `.ts` modules, 20 `.tsx` screens and 50 `.zi` files.
The latter comprise 42 module roots and eight loaded frame fragments. All nine
tests still use Ziran: eight behavior tests and the account-storage test.
The locked toolchain is Ziran 0.10.7 at
`f8e7d9c86bead3a0f778bbff5c2b4b15fc5227f1`.

The private checked-source exporter survey handles 40 of the 42 remaining
module roots. `document_store` and `host/habits_endpoints` require generic
procedure export. Successful export alone does not establish correctness;
pointer and nullable-reference fixes must land before further conversion.

## Compiler work

- Gate the prepared pointer dialect changes upstream: shared conservative
  nullability classification for declarations and source, borrowed places,
  exact module selection, checked enum aliases and lossless raw strings.
- Gate the prepared `ts2zi` callable and structural generic constraints.
- Add checked symbolic generic requirements and preserve them in saved IR.
  Export callback signatures and dependent pool fields from that metadata,
  retaining declared type relationships. Do not infer them from concrete
  specializations or unchecked source text.
- Fix qualified generic fields such as `Vectors.Vec(WireGroup(T))` in the
  native checker. The equivalent unqualified form currently checks.
- Keep checks scoped to their owning package, including during `ts2zi`.
- Publish the required compiler fixes through Ziran's bootstrap gate, then
  update only Habits' toolchain pin to that exact verified and pushed commit.
  A public release is not required for development. Never run
  `ziran lock` or add a local toolchain override.

## Remaining Habits work

1. Finish the pending locale and incremental-build cleanup. Author the locale
   catalog in TypeScript, remove Python generation, preserve all locale keys
   and translations, and validate the Inner Breeze translation consumer.
2. Convert the remaining habit rules and models, then the loaded frame family
   and screen state, then services, document storage, entry points and tests.
   Use `zi2ts` output and fix converter failures upstream. Resolve package
   imports and conditional declarations without changing their behavior.
3. Verify source roundtrips and behavior for each group with the locked tools.
   Run locale validation, `make test`, the account-storage test,
   `make build-bundle`, `make build-embedded`, `make native` and `make web`.
   Coordinate private-display standalone and embedded checks on Alpha.
4. Commit and push each verified milestone. Report local tests separately
   from Gitea Actions, read the pushed revision's CI result without waiting
   for CI, and keep build, install and release status distinct.
5. Verify the generic extension's Run/Inspect view shows TypeScript → Ziran →
   ZIR → target for both standalone and embedded builds. Report any compiler
   or extension gap upstream with its exact reproduction.

Keep package export module names, exported names (`HabitsMain`,
`CanvasAppMain`), action codes, service endpoints, document keys, serialized
fields, locale keys including `habit_link_diary`, conditional builds
(`KRYON_HOSTED_UI`, `PLATFORM_WEB`), fixed-size arrays and enum values stable.
The final tree must contain no authored application or test `.zi` files and
must preserve the same host interfaces and data when embedded in Inner Breeze.
