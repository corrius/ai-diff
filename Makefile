.PHONY: readme diff app-readme app-diff test test-e2e lint typecheck help app-run

REPO := $(abspath $(CURDIR))
README_PATH := $(abspath README.md)
DEV_URL ?= http://localhost:5173
DEV_WAIT ?= 1

help:
	@printf "%s\n" \
	  "readme     Open README.md in the app" \
	  "diff       Open HEAD~1..HEAD in the app" \
	  "app-readme Alias for readme" \
	  "app-diff   Alias for diff" \
	  "test       Run unit tests" \
	  "test-e2e   Run Playwright tests" \
	  "lint       Run ESLint" \
	  "typecheck  Run TypeScript typecheck"

readme:
	@$(MAKE) app-run APP_ARGS="--open-file $(README_PATH)"

diff:
	@BASE=$$(git rev-parse --verify HEAD~1 2>/dev/null) || { echo "HEAD~1 not available."; exit 1; }; \
	HEAD=$$(git rev-parse HEAD); \
	$(MAKE) app-run APP_ARGS="--mode diff --repo $(REPO) --base $$BASE --head $$HEAD"

app-readme: readme

app-diff: diff

TAURI_FEATURES ?=

app-run:
ifeq ($(TAURI_FEATURES),)
	@AI_DIFF_COMMENTS=1 npx tauri dev -- -- $(APP_ARGS)
else
	@AI_DIFF_COMMENTS=1 npx tauri dev --features $(TAURI_FEATURES) -- -- $(APP_ARGS)
endif

test:
	@npm test

test-e2e:
	@npm run test:e2e

lint:
	@npm run lint

typecheck:
	@npm run typecheck
