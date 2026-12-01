.DEFAULT_GOAL := build-bundle

ZIRAN ?= ziran
PACKAGE_FLAGS ?= --locked
BUNDLE ?= $(abspath build/habits.zx)
ZI2ZX ?= $(dir $(shell command -v $(ZIRAN)))zi2zx
SOURCES := $(shell rg --files src assets)
ENTITY_PLATFORM := linux-x86_64-gnu
CACHE := build/.ziran
ENTITY_ASSETS := $(CACHE)/desktop-entity-assets
WEB_ICONS := $(CACHE)/web-assets/icons
WEB_FAVICONS := build/web-icons
MAGICK ?= magick
ICON_MASTER := assets/habits/icon.png
DESKTOP_APP_ID := xyz.waozi.habits
DESKTOP_EXEC := habits
PREFIX ?= $(HOME)/.local
HICOLOR_SIZES := 16 24 32 48 64 128 256 512
HICOLOR_ICONS := $(foreach size,$(HICOLOR_SIZES),build/icons/hicolor/$(size)x$(size)/apps/$(DESKTOP_APP_ID).png)
WINDOW_ICON := build/icons/hicolor/256x256/apps/$(DESKTOP_APP_ID).png
WEB_FAVICON_TARGETS := $(WEB_FAVICONS)/favicon-16x16.png $(WEB_FAVICONS)/favicon-32x32.png \
	$(WEB_FAVICONS)/apple-touch-icon.png $(WEB_FAVICONS)/icon-192.png \
	$(WEB_FAVICONS)/icon-512.png $(WEB_FAVICONS)/site.webmanifest
BEHAVIOR_TESTS := $(patsubst tests/%.zi,$(CACHE)/tests/%.zx,$(wildcard tests/*_behavior.zi))

.PHONY: build-bundle build-embedded build-desktop-entity native run-desktop-entity web test locales locale-check install-desktop validate-desktop clean
locales:
	python3 scripts/generate-locales.py

locale-check:
	python3 scripts/generate-locales.py --check

build-bundle: $(BUNDLE)

$(BUNDLE): Makefile ziran.toml ziran.lock $(SOURCES) | locale-check
	mkdir -p $(dir $@) $(CACHE)
	@set -eu; \
		kryon=$$($(ZIRAN) pkg path kryon $(PACKAGE_FLAGS)); \
		atlas=$$(mktemp -d "$(CACHE)/kryon-icons.XXXXXXXX"); \
		trap 'rm -rf -- "$$atlas"' EXIT; \
		trap 'exit 1' HUP INT TERM; \
		cp "$$kryon/icons/ui.webp" "$$atlas/ui.webp"; \
		$(ZIRAN) bundle --project $(PACKAGE_FLAGS) --root src --entry app:main \
			--asset-dir assets=assets --asset-dir "icons=$$atlas" -o "$@" src/app.tsx

build-embedded: build/habits-embedded.zx

build/habits-embedded.zx: Makefile ziran.toml ziran.lock $(SOURCES) | locale-check
	mkdir -p $(dir $@)
	$(ZIRAN) bundle --project $(PACKAGE_FLAGS) --define KRYON_HOSTED_UI \
		--root src --entry embedded:main --asset-dir assets=assets -o "$@" src/embedded.zi

native: build-desktop-entity

build-desktop-entity: locale-check $(WINDOW_ICON)
	mkdir -p $(ENTITY_ASSETS)
	@set -eu; \
		descriptor=$$($(ZIRAN) pkg artifact entity:native-profile --platform $(ENTITY_PLATFORM) $(PACKAGE_FLAGS)); \
		kryon=$$($(ZIRAN) pkg path kryon $(PACKAGE_FLAGS)); \
		stage=$$(mktemp -d "$(ENTITY_ASSETS)/.stage.XXXXXXXX"); \
		trap 'rm -rf -- "$$stage"' EXIT; \
		trap 'exit 1' HUP INT TERM; \
		$(ZIRAN) bundle --project --offline $(PACKAGE_FLAGS) --define KRYON_HOSTED_UI \
			--root src --entry guest:main --asset-dir assets=assets \
			-o "$$stage/habits.zx" src/standalone_entity/guest.zi; \
		cp "$$(dirname "$$descriptor")/entity.zx" "$$stage/entity.zx"; \
		mkdir -p "$(ENTITY_ASSETS)/icons"; \
		cp "$$kryon/icons/ui.webp" "$(ENTITY_ASSETS)/icons/ui.webp"; \
		cp "$(WINDOW_ICON)" "$(ENTITY_ASSETS)/icons/app-icon.png"; \
		mv "$$stage/habits.zx" "$$stage/entity.zx" "$(ENTITY_ASSETS)/"
	LDLIBS="$(LDLIBS) -l:libgtk-3.so.0 -l:libgdk-3.so.0 -l:libsqlite3.so.0" \
		$(ZIRAN) tool kryon build --profile desktop_entity $(PACKAGE_FLAGS)

run-desktop-entity: build-desktop-entity
	./build/Habits-desktop_entity

web: locale-check $(WEB_FAVICON_TARGETS)
	mkdir -p $(WEB_ICONS)
	kryon=$$($(ZIRAN) pkg path kryon $(PACKAGE_FLAGS)) && cp "$$kryon/icons/ui.webp" "$(WEB_ICONS)/ui.webp"
	$(ZIRAN) tool kryon build --profile web $(PACKAGE_FLAGS)
	@set -eu; \
		page="build/Habits-web.html"; \
		test -f "$$page"; \
		if ! grep -aFq 'href="web-icons/site.webmanifest"' "$$page"; then \
			title="<title>Habits</title>"; \
			at=$$(grep -a -b -o -m 1 -e "$$title" "$$page" | cut -d: -f1); \
			test -n "$$at"; \
			length=$$(printf '%s' "$$title" | wc -c); \
			updated=$$(mktemp "$(CACHE)/Habits-web.XXXXXXXX"); \
			trap 'rm -f -- "$$updated"' EXIT; \
			trap 'exit 1' HUP INT TERM; \
			head -c "$$((at + length))" "$$page" > "$$updated"; \
			printf '\n%s' \
				'  <link rel="icon" type="image/png" sizes="16x16" href="web-icons/favicon-16x16.png">' \
				'  <link rel="icon" type="image/png" sizes="32x32" href="web-icons/favicon-32x32.png">' \
				'  <link rel="apple-touch-icon" href="web-icons/apple-touch-icon.png">' \
				'  <link rel="manifest" href="web-icons/site.webmanifest">' \
				'  <meta name="theme-color" content="#e5f4ea">' \
				>> "$$updated"; \
			tail -c "+$$((at + length + 1))" "$$page" >> "$$updated"; \
			chmod 644 "$$updated"; \
			mv -f "$$updated" "$$page"; \
			trap - EXIT; \
		fi

.PHONY: account-storage-test
account-storage-test:
	$(ZIRAN) build --project $(PACKAGE_FLAGS) --target=c --root tests \
		--entry account_storage_test:main -o $(CACHE)/account-storage-test tests/account_storage_test.zi
	$(CC) -std=c11 -O0 -I$(CACHE)/account-storage-test $(CACHE)/account-storage-test/*.c \
		-l:libsqlite3.so.0 -lm -o $(CACHE)/account-storage-test/run
	env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u DBUS_SESSION_BUS_ADDRESS \
		HARMONY_DESKTOP_RECOVERY=0 $(CACHE)/account-storage-test/run

test: locale-check $(BEHAVIOR_TESTS)
	@set -eu; for test in $(BEHAVIOR_TESTS); do \
		result=$$($(ZI2ZX) run "$$test"); \
		if [ "$$result" != 42 ]; then \
			echo "FAIL $$test ($$result)" >&2; exit 1; \
		fi; \
		echo "PASS $$test"; \
	done

$(CACHE)/tests/habit_form_behavior.zx: TEST_BUNDLE_FLAGS := --module-path tests --define KRYON_HOSTED_UI \
    --bind kryon__app_context:AppAreaInputHost=habit_form_behavior:AppAreaInputHost \
    --bind kryon__app_context:AppFieldInputHost=habit_form_behavior:AppFieldInputHost

$(CACHE)/tests/habit_profile_picture_behavior.zx: TEST_BUNDLE_FLAGS := --module-path tests --define KRYON_HOSTED_UI \
    --bind kryon__app_context:AppSupportsHost=habit_profile_picture_behavior:AppSupportsHost \
    --bind kryon__app_context:AppServiceHost=habit_profile_picture_behavior:AppServiceHost

$(CACHE)/tests/%.zx: tests/%.zi Makefile ziran.toml ziran.lock $(SOURCES)
	mkdir -p $(dir $@)
	$(ZIRAN) bundle --project $(PACKAGE_FLAGS) $(TEST_BUNDLE_FLAGS) --root tests --entry "$*:Answer" -o "$@" "$<"

# Desktop and web icons derive from the selected master at build time.
build/icons/hicolor/%/apps/$(DESKTOP_APP_ID).png: $(ICON_MASTER) Makefile
	@set -eu; \
		mkdir -p "$(@D)"; \
		partial="$@.partial$$$$"; \
		trap 'rm -f -- "$$partial"' EXIT; \
		trap 'exit 1' HUP INT TERM; \
		$(MAGICK) "$(ICON_MASTER)" -resize "$*" PNG:"$$partial"; \
		chmod 644 "$$partial"; \
		mv -f "$$partial" "$@"

build/web-icons/favicon-16x16.png: WEB_ICON_SIZE := 16x16
build/web-icons/favicon-32x32.png: WEB_ICON_SIZE := 32x32
build/web-icons/apple-touch-icon.png: WEB_ICON_SIZE := 180x180
build/web-icons/icon-192.png: WEB_ICON_SIZE := 192x192
build/web-icons/icon-512.png: WEB_ICON_SIZE := 512x512

$(filter %.png,$(WEB_FAVICON_TARGETS)): $(ICON_MASTER) Makefile
	@set -eu; \
		mkdir -p "$(@D)"; \
		partial="$@.partial$$$$"; \
		trap 'rm -f -- "$$partial"' EXIT; \
		trap 'exit 1' HUP INT TERM; \
		$(MAGICK) "$(ICON_MASTER)" -resize "$(WEB_ICON_SIZE)" PNG:"$$partial"; \
		chmod 644 "$$partial"; \
		mv -f "$$partial" "$@"

$(WEB_FAVICONS)/site.webmanifest: web/manifest.webmanifest Makefile
	@set -eu; \
		mkdir -p "$(@D)"; \
		partial="$@.partial$$$$"; \
		trap 'rm -f -- "$$partial"' EXIT; \
		trap 'exit 1' HUP INT TERM; \
		install -m 644 web/manifest.webmanifest "$$partial"; \
		mv -f "$$partial" "$@"

install-desktop: build-desktop-entity $(HICOLOR_ICONS) validate-desktop
	@set -eu; \
		bin_dir="$(PREFIX)/bin"; \
		share_dir="$(PREFIX)/share"; \
		for asset in habits.zx entity.zx icons/ui.webp icons/app-icon.png; do \
			install -Dm644 "build/Habits-desktop_entity.assets/$$asset" "$$bin_dir/$(DESKTOP_EXEC).assets/$$asset"; \
		done; \
		for icon in $(HICOLOR_ICONS); do \
			install -Dm644 "$$icon" "$$share_dir/$${icon#build/}"; \
		done; \
		install -Dm755 build/Habits-desktop_entity "$$bin_dir/$(DESKTOP_EXEC)"; \
		install -Dm644 packaging/$(DESKTOP_APP_ID).desktop "$$share_dir/applications/$(DESKTOP_APP_ID).desktop"; \
		echo "Installed Habits under $(PREFIX)"

validate-desktop:
	desktop-file-validate packaging/$(DESKTOP_APP_ID).desktop

clean:
	rm -rf build
