# Habits

<img src="assets/habits/icon.png" alt="" width="80" height="80">

Habits is a Kryon app for tracking recurring goals, reviewing your history,
and earning rewards. The standalone app stores your habits on your device
through Kryon document storage.

## Build and run

Use the Ziran toolchain pinned in `ziran.lock`. The native Entity profile
build targets Linux x86-64 and needs a C toolchain, SDL2, GTK 3, Cairo, Pango,
Fontconfig, FreeType, and libcurl. Native and web builds use ImageMagick to
size the app icon. The web build uses Emscripten.

```sh
ziran fetch --locked
make test
make build-bundle
make run-desktop-entity
make web
```

`make build-bundle` produces `build/habits.zx` for the Kryon desktop runtime.
`make run-desktop-entity` opens the Linux application with the Entity account
screen accessible from the profile button in the upper right. Profile access
requires an Entity service from the runtime.
`make install-desktop` installs the native app and launcher using
`desktop-file-validate` from `desktop-file-utils`. Set `PREFIX` to choose the
install directory, which defaults to `~/.local`.
`make web` produces `build/Habits-web.html` and `build/web-icons/`. Serve them
together over HTTP or HTTPS to use the browser's document storage and open
the Entity account screen from the profile button.
Intermediate files stay in `build/.ziran/`, and `make clean` removes `build/`.

## TypeScript editing

`ziran.toml` declares separate desktop, embedded and web check contexts. Generate
their native declarations with the pinned compiler:

```sh
ziran api --typescript --out build/.ziran/types --project src/app.tsx
```

The root `tsconfig.json` references the generated solution. The Ziran editor
extension selects bindings from the TypeScript project's configuration, keeping
each target's native declarations separate. Its **Refresh TS Bindings** command
runs the same generation step.

Use JSX for composition. When logic uses a component's result, call the component
as an ordinary typed function. Native records that need their default fields can
be initialized with `nativeInit<RecordType>({...})`, including a component's
nested `props` record:

```tsx
const clicked = Button({
    session,
    props: nativeInit<NativeButton.Props>({ id: 42n, label }),
});
```

## Translations and achievements

Interface text lives in `src/locale/catalog.ts`: each key lists its text in
every language, in the order of `languages`.

Achievement definitions live in `data/achievements.json`, and their display
text lives in the `achievements` section of `locales/<language>.json`. Habits
does not read either file; an embedding app uses them to package the
achievements.

## Publish a release

Advance `version` and `sequence` in `release.json`, add a dated changelog section
for that version, and push the matching `v<version>` tag to Gitea. The workflow
tests the locked build, attaches `habits.zx` to the release, and signs and sends
the verified download to `api.waozi.xyz` as `xyz.waozi.habits`.

Other modules can call `.gitea/workflows/publish-zx.yml` at a pinned Habits
revision. They provide a reverse-domain app ID, the host and module API versions,
and the public publisher-pin revision. Their `make test build-bundle` target
must accept the `BUNDLE`, `ZIRAN`, and `PACKAGE_FLAGS` overrides.

Configure the Gitea Actions variable `INBE_PACKAGE_KEY_ID` and secrets
`INBE_PACKAGE_SIGNING_KEY`, `INBE_NODE_SSH_KEY`, `INBE_NODE_KNOWN_HOSTS`,
`INBE_NODE_SSH_TARGET`, and `INBE_NODE_PACKAGE_STORE`. The app ID must appear
in `node_app_ids` for that key on the app server and in the public publisher
pins referenced by the workflow. The app server registration must be active
and include the same signing key.

## Embed Habits

Use `make build-embedded` to build the Habits guest for a Kryon nested app
host. The guest draws its own screens. The host provides the endpoints in
`src/host/` for habit records, rewards, account state, Entity events, link
history and sync. These endpoints connect Habits to the host's existing
data and account.

Licensed under the BSD 3-Clause License.
