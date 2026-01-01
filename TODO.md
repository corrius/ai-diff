# TODO

Review follow-ups captured from the latest reviewer run:

- [x] Allow repeated close shortcuts to flag close requests while a close is in progress.

- [x] Validate git refs in adapter before building range strings.
- [x] Remove timestamps from optimistic IDs to keep ordering stable.
- [x] Add a close-in-progress guard around window close logic.

- [x] Share Tauri runtime detection between API client and export-on-close.
- [x] Add a note for onError ref usage in startup hook.
- [x] Detect stdin truncation by peeking beyond the limit.

- [x] Schedule app-ready fallback for repo-based startup contexts too.
- [x] Strip path-like content from HTTP error messages.
- [x] Improve Tauri run error diagnostics instead of expect().

- [x] Add retry count context to startup fallback messaging.
- [x] Add a startup text truncated flag across Rust/TS and surface a warning.
- [x] Avoid scheduling timeouts when requests are already aborted.

- [x] Skip startup retries on abort errors to avoid unnecessary requests.
- [x] Guard comment save state updates after unmount.
- [x] Cap stdin reads to prevent memory exhaustion.

- [x] Sanitize API error messages returned from HTTP responses.
- [x] Require explicit close after repeated export failures to avoid silent data loss.
- [x] Validate URL text payloads for null bytes.

- [x] Select fetch mode based on same-origin vs cross-origin requests.
- [x] Track debounced search timeout with a ref for deterministic cleanup.
- [x] Add git root path sanity checks in startup detection.

- [x] Skip highlight class mutations for detached DOM nodes.
- [x] Add a max retry delay cap for startup jitter.
- [x] Log when stdout export is enabled by default.

- [x] Add startup app-ready fallback timer when only repo params are supplied.
- [x] Add active guard at startup retry entry.

- [x] Clear tracked search highlights when rebuilding results to avoid stale DOM refs.
- [x] Use ReturnType<typeof setTimeout> for startup retry timers.
- [x] Extract fallback mode parsing into a helper.

- [x] Stabilize startup error callbacks with a ref to avoid dependency churn.
- [x] Document maximum startup retry delay expectations.
- [x] Redact query strings in dev abort logging.

- [x] Make startup retry delay accept an injectable random source.
- [x] Consolidate error handlers into a memoized factory in App.
- [x] Include error details when stdin reads fail.

- [x] Add dev logging for AbortError contexts in the API client.
- [x] Extract startup retry jitter into a helper for easier testing.
- [x] Reorder comment save guard to avoid setting refs before checks.

- [x] Increase startup retry delay floor and add guidance to fallback error message.
- [x] Document nullable startup context in HTTP fallback path.
- [x] Document base64 portability in Makefile.

- [x] Avoid repeated DOM queries when clearing search highlights.
- [x] Initialize optimistic ID seed up-front when no crypto entropy is available.

- [x] Warn in DEV when optimistic IDs fall back to Math.random entropy.
- [x] Ensure startup retry jitter never schedules a 0ms delay.
- [x] Log a warning when --stdin cannot be read.

- [x] Switch startup retry backoff to full jitter.
- [x] Make Tauri fallback opt-in/opt-out mode explicit in logs.
- [x] Simplify startup mode selection around explicit refs.

- [x] Move optimistic ID fallback seed to per-ref storage to avoid module-level mutation.
- [x] Add retry jitter to startup context backoff and update tests.
- [x] Add Playwright timeout warnings for invalid env values.
- [x] Cover non-Tauri runtime detection in API client tests.

- [x] Restore dev fallback behavior for Tauri invoke failures while keeping an opt-out flag.
- [x] Add user-visible startup fallback messaging after repeated startup context failures.
- [x] Log HTTP startup context fallback for clearer diagnostics.
- [x] Stabilize error callbacks to avoid rerender loops in diff mode.
- [x] Document why same-origin HTTP base is accepted in dev and tests.
- [x] Clarify the force-diff startup arg logic in Tauri.
- [x] Make Playwright timeouts configurable via environment variables.
- [x] Document manual keyboard event dispatch in E2E tests.
- [x] Lazily initialize the optimistic ID fallback seed.
- [x] Make README base64 encoding portable across GNU and BSD.

- [x] Validate repo query params in the HTTP API adapter.
- [x] Guard startup query string length before parsing.
- [x] Document export-on-close retry behavior.
- [x] Validate author env value characters in App.
- [x] Improve HTTP timeout abort classification.
- [x] Add same-origin mode to HTTP fetches.
- [x] Remove unused pending abort flag in file loader.
- [x] Add ErrorBoundary componentDidCatch logging.
- [x] Document request timeout env variable.
- [x] Tighten rename status validation.
- [x] Remove per-render author helper recreation.
- [x] Remove optimistic comment on abort.
- [x] Remove Math.random from optimistic ID fallback.
- [x] Add mounted guard for comment creation state updates.
- [x] Refactor apiHttp helpers for readability.
- [x] Document close-request flag in E2E test.
- [x] Add export-on-close preventDefault comment.
- [x] Add session seed to optimistic ID fallback for collision resistance.
- [x] Remove mountedRef in comment creation in favor of abort guards.
- [x] Rebuild search results immediately on patch/content changes.
- [x] Add specific error context for Tauri close failures.
- [x] Validate repo params in Tauri code paths.
- [x] Strengthen optimistic ID fallback with extra entropy.
- [x] Add optimistic pending flag instead of ID prefix checks.
- [x] Guard comment creation against malformed responses.
- [x] Catch close errors in export-on-close handler.
- [x] Document timeout cleanup in HTTP request helper.
- [x] Report top-level window access failures in DEV.
- [x] Log abort fallback failures in HTTP request helper.
- [x] Report Tauri export listener import failures.
- [x] Log config load failures.
- [x] Make comment save guard assign ref before checking.
- [x] Use requestAnimationFrame for search rebuilds on patch updates.
- [x] Clear close poll state on blocked or closed.
- [x] Ensure export-on-close listener cleans up after close attempts.
- [x] Extract close poll cleanup helper in App.
- [x] Document search rebuild dependency strategy.
- [x] Switch close poll ref to cleanup function to avoid interval race.
- [x] Provide feedback for duplicate comment saves.
- [x] Simplify export-on-close handler control flow.
- [x] Add timeout classification comments in request helper.
- [x] Add explicit typing for optimistic ID ref.
- [x] Clarify duplicate save error message.
- [x] Update useConfig GetConfig signature to accept RequestOptions.
- [x] Strengthen optimistic ID entropy with crypto.getRandomValues fallback.
- [x] Throw explicit errors for unsupported HTTP commands.
- [x] Allow users to close the app after export-on-close failures.
- [x] Remove the unused diffStyle setter.
- [x] Normalize startup context error logging.
- [x] Add reducer exhaustiveness checks.
- [x] Show a saving state for comment drafts.
- [x] Remove unnecessary useCallback dependencies for module imports.
- [x] Simplify ref setter types to Dispatch<SetStateAction<string>>.
- [x] Clarify diffStyle as a split-only constant.
- [x] Clear search highlight classes when results reset or unmount.
- [x] Clear commits errors before reloading commits.
- [x] Document optimistic ID fallback behavior.
- [x] Avoid empty API base URL fallbacks in HTTP mode.
- [x] Add retry-aware export-on-close failure handling.
- [x] Enforce a size limit on startup URL text payloads.
- [x] Extract comment creation logic into a dedicated hook.
- [x] Centralize UI timing constants for search and key chords.
- [x] Tighten diff status schema validation.
- [x] Add architecture overview documentation.
- [x] Expand keyboard shortcut coverage tests.
- [x] Add negative schema validation tests.
- [x] Add design doc, release checklist, and security notes.
- [x] Add telemetry hooks for structured error reporting in DEV.
- [x] Add startup context edge-case tests.
- [x] Add CI typecheck and build steps.
- [x] Add performance notes and search highlight optimization.
- [x] Improve accessibility labels for search and jump overlay.
- [x] Add search highlight cleanup tests.
- [x] Fix ESLint immutability violation in search test helper.
- [x] Add missing App.tsx useCallback dependencies.
- [x] Make API request timeout configurable.
- [x] Address telemetry, comment author, date formatting, startup constants, optimistic ID, export retries, E2E dates, and CommentThread docs.
- [x] Replace console.warn with telemetry reporting in API client.
- [x] Persist export retry count with useRef.
- [x] Prevent concurrent comment saves with a ref guard.
- [x] Validate VITE_AI_DIFF_AUTHOR length.
- [x] Report Tauri invoke failures through telemetry in all modes.
- [x] Sanitize export failure messages.
- [x] Avoid optimistic timestamp display while saving.
- [x] Simplify close polling with interval-based checks.
- [x] Make Tauri fallback configurable and log it via telemetry.
- [x] Document URL text handling in security notes.
- [x] Extract default author/diff style and export retry constants.
- [x] Include comment author in add-comment schema and payload.
- [x] Extract close polling helper for readability.

- [x] Include TSX tests in Vitest config.
- [x] Remove duplicate await in the diff files e2e test.
- [x] Add a safer optimistic ID fallback.
- [x] Improve close window checks to avoid timing false positives.
- [x] Simplify comment loader cleanup branches.
- [x] Extract default ref constants.
- [x] Remove mutable API client state to avoid shared runtime coupling.
- [x] Remove search result type assertions.
- [x] Add typed React act environment setup.
- [x] Clean up keyboard shortcut test DOM teardown.
- [x] Simplify optimistic ID fallback logic.
- [x] Replace unsafe API client type assertions with schema parsing.
- [x] Add startup context schema validation.
- [x] Add DEV logging for startup context failures.
- [x] Guard appReady updates in async loaders after unmount.
- [x] Restrict Tauri fallback to DEV mode only.
- [x] Document optimistic ID entropy fallback.
- [x] Add double-tap and search debounce constants.
- [x] Clarify comment clearing behavior in loader hook.
- [x] Add context to API schema validation errors.
- [x] Simplify optimistic ID fallback to counter-based IDs.
- [x] Extract window handle type alias for export hook.
- [x] Add refresh guard to avoid comment refetch races.
- [x] Guard API base URL derivation to http/https only.
- [x] Add error handling for export-on-close listener setup.
- [x] Normalize startup context error logging across environments.
- [x] Add HTTP request timeout handling in API client.
- [x] Avoid clearing comments on every file load to prevent UI flash.
- [x] Add explicit refresh error messaging after comment save.
- [x] Memoize export error handler to stabilize effect dependencies.
- [x] Remove unsafe view mode casting in startup context.
- [x] Make Tauri runtime detection lazy to avoid early evaluation.
- [x] Add higher-entropy optimistic ID fallback.
- [x] Remove redundant comment replace after refresh failure.
- [x] Ensure keyboard shortcut test cleanup on failure.
- [x] Lazily detect Tauri runtime at call time.
- [x] Add fallback entropy for optimistic IDs.
- [x] Prevent close polling timers from leaking on unmount.
- [x] Stabilize comment reset tracking on rapid toggles.
- [x] Prevent export-on-close from shutting down after failed export.
- [x] Validate startup URL parameters before applying.
- [x] Harden API base derivation against iframe embedding.
- [x] Lazily resolve HTTP API base at call time.
- [x] Simplify optimistic ID fallback while keeping entropy.
- [x] Add abortable request support in API client and loaders.
- [x] Cancel in-flight comment saves on unmount.
