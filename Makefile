ZIRAN ?= ../../ziran/ziran/ziran
.PHONY: check test
check: typecheck
	$(MAKE) test

.PHONY: typecheck
typecheck:
	python3 ../../ziran/ziran/tools/check-installed-types.py tsconfig.json
	$(ZIRAN) check app.tsx

.PHONY: run
run:
	$(ZIRAN) run app.tsx

test:
	$(ZIRAN) run tests/reward-icons.ts
	node --experimental-strip-types --test tests/*.test.mjs
	$(ZIRAN) run tests/collection-vectors.ts
