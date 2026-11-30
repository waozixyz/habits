.DEFAULT_GOAL := build-bundle

ZIRAN ?= ziran
PACKAGE_FLAGS ?= --locked
BUNDLE ?= $(abspath build/habits.zx)
ZI2ZX ?= $(dir $(shell command -v $(ZIRAN)))zi2zx
SOURCES := $(shell rg --files src assets)
ENTITY_PLATFORM := linux-x86_64-gnu
ENTITY_ASSETS := build/desktop-entity-assets
WEB_ICONS := build/web-assets/icons
BEHAVIOR_TESTS := $(patsubst tests/%.zi,build/tests/%.zx,$(wildcard tests/*_behavior.zi))

.PHONY: build-bundle build-embedded build-desktop-entity native run-desktop-entity web test locales locale-check
locales:
	python3 scripts/generate-locales.py

locale-check:
	python3 scripts/generate-locales.py --check

build-bundle: $(BUNDLE)

$(BUNDLE): Makefile ziran.toml ziran.lock $(SOURCES) | locale-check
	mkdir -p $(dir $@)
	@set -eu; \
		kryon=$$($(ZIRAN) pkg path kryon $(PACKAGE_FLAGS)); \
		atlas=$$(mktemp -d "$(dir $@).kryon-icons.XXXXXXXX"); \
		trap 'rm -rf -- "$$atlas"' EXIT; \
		cp "$$kryon/icons/ui.webp" "$$atlas/ui.webp"; \
		$(ZIRAN) bundle --project $(PACKAGE_FLAGS) --root src --entry app:main \
			--asset-dir assets=assets --asset-dir "icons=$$atlas" -o "$@" src/app.tsx

build-embedded: build/habits-embedded.zx

build/habits-embedded.zx: Makefile ziran.toml ziran.lock $(SOURCES) | locale-check
	mkdir -p $(dir $@)
	$(ZIRAN) bundle --project $(PACKAGE_FLAGS) --define KRYON_HOSTED_UI \
		--root src --entry embedded:main --asset-dir assets=assets -o "$@" src/embedded.zi

native: build-desktop-entity

build-desktop-entity: locale-check
	mkdir -p $(ENTITY_ASSETS)
	@set -eu; \
		descriptor=$$($(ZIRAN) pkg artifact entity:native-profile --platform $(ENTITY_PLATFORM) $(PACKAGE_FLAGS)); \
		kryon=$$($(ZIRAN) pkg path kryon $(PACKAGE_FLAGS)); \
		stage=$$(mktemp -d "$(ENTITY_ASSETS)/.stage.XXXXXXXX"); \
		trap 'rm -rf -- "$$stage"' EXIT; \
		$(ZIRAN) bundle --project --offline $(PACKAGE_FLAGS) --define KRYON_HOSTED_UI \
			--root src --entry guest:main --asset-dir assets=assets \
			-o "$$stage/habits.zx" src/standalone_entity/guest.zi; \
		cp "$$(dirname "$$descriptor")/entity.zx" "$$stage/entity.zx"; \
		mkdir -p "$(ENTITY_ASSETS)/icons"; \
		cp "$$kryon/icons/ui.webp" "$(ENTITY_ASSETS)/icons/ui.webp"; \
		mv "$$stage/habits.zx" "$$stage/entity.zx" "$(ENTITY_ASSETS)/"
	LDLIBS="$(LDLIBS) -l:libgtk-3.so.0 -l:libgdk-3.so.0" \
		$(ZIRAN) tool kryon build --profile desktop_entity $(PACKAGE_FLAGS)

run-desktop-entity: build-desktop-entity
	./build/Habits-desktop_entity

web: locale-check
	mkdir -p $(WEB_ICONS)
	kryon=$$($(ZIRAN) pkg path kryon $(PACKAGE_FLAGS)) && cp "$$kryon/icons/ui.webp" "$(WEB_ICONS)/ui.webp"
	$(ZIRAN) tool kryon build --profile web $(PACKAGE_FLAGS)

test: locale-check $(BEHAVIOR_TESTS)
	@set -eu; for test in $(BEHAVIOR_TESTS); do \
		result=$$($(ZI2ZX) run "$$test"); \
		if [ "$$result" != 42 ]; then \
			echo "FAIL $$test ($$result)" >&2; exit 1; \
		fi; \
		echo "PASS $$test"; \
	done

build/tests/habit_form_behavior.zx: TEST_BUNDLE_FLAGS := --module-path tests --define KRYON_HOSTED_UI \
    --bind kryon__app_context:AppAreaInputHost=habit_form_behavior:AppAreaInputHost \
    --bind kryon__app_context:AppFieldInputHost=habit_form_behavior:AppFieldInputHost

build/tests/%.zx: tests/%.zi Makefile ziran.toml ziran.lock $(SOURCES)
	mkdir -p $(dir $@)
	$(ZIRAN) bundle --project $(PACKAGE_FLAGS) $(TEST_BUNDLE_FLAGS) --root tests --entry "$*:Answer" -o "$@" "$<"
