# Design

## Goals
- Keyboard-first diff review with fast navigation.
- Safe, typed API integration across Tauri and HTTP dev modes.
- Clear state boundaries to keep App orchestration simple.
- Predictable error handling and recoverable flows.

## Constraints
- The Tauri runtime and the HTTP dev server must share a single UI.
- Startup context may be injected from the URL or from Tauri.
- Comments must remain responsive even with slow I/O.

## Key Decisions
- Use Zod for runtime validation to keep UI behavior deterministic.
- Use reducer-based state for diff/comments to avoid sprawling useState trees.
- Enforce strict API base configuration instead of guessing relative URLs.

## Tradeoffs
- The UI favors explicit effects and loaders over a global store to keep data flow
  easy to follow, at the cost of more hook wiring.
- HTTP mode disables some commands by design to avoid false success states.

## Extension Points
- Add new API commands by extending `src/api/client.ts` and `src/api/schemas.ts`.
- Add UI panels by composing `src/components/*` with state in `src/hooks/*`.
- Add export destinations by extending the `export_comments` command.

## Performance Notes
- Diff rendering uses virtualization from `@pierre/diffs`.
- Search highlights update only when inputs or results change.
- Large file handling relies on server-side diff pre-processing.
