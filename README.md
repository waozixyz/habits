# Habits

Habits is a Kryon app for tracking recurring goals, reviewing your history,
and earning rewards. The standalone app stores your habits on your device
through Kryon document storage.

## Build and run

Use the Ziran toolchain pinned in `ziran.lock`. The native Entity profile
build targets Linux x86-64 and needs a C toolchain, SDL2, GTK 3, Cairo, Pango,
Fontconfig, FreeType, and libcurl. The web build uses Emscripten.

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
`make web` produces `build/Habits-web.html`. Serve the file over HTTP or HTTPS
to use the browser's document storage for that origin and open the Entity
account screen from the profile button.

## Embed Habits

Use `make build-embedded` to build the Habits guest for a Kryon nested app
host. The guest draws its own screens. The host provides the endpoints in
`src/host/` for habit records, rewards, account state, Entity events, link
history and sync. Breeze uses these endpoints to keep Habits connected to
its existing data and account.

Licensed under the BSD 3-Clause License.
