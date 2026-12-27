ZIRAN ?= ../../ziran/ziran/ziran
.PHONY: check test
check:
	cd ../../ziran/ziran && npm run check:habits
	$(MAKE) test
test:
	$(ZIRAN) run tests/reward-icons.ts
	node --experimental-strip-types --test tests/*.test.mjs
	$(ZIRAN) run tests/collection-vectors.ts
