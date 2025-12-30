# Architecture

## Overview
AI Diff is a React + Tauri diff review desk. The UI consumes a typed API that can be served
either from the Tauri backend or the HTTP development server.

## Core Data Flow
1. Startup context is resolved in `src/hooks/useStartupContext.ts`.
2. Diff mode loads refs, commits, files, and patches via loader hooks:
   - `src/hooks/useRefsLoader.ts`
   - `src/hooks/useCommitsLoader.ts`
   - `src/hooks/useFilesLoader.ts`
   - `src/hooks/usePatchLoader.ts`
3. Comments are loaded and managed via:
   - `src/hooks/useCommentsLoader.ts`
   - `src/hooks/useCommentCreation.ts`

All API results are validated with Zod schemas in `src/api/schemas.ts`.

## State Boundaries
- Repo state lives in `src/hooks/useRepoState.ts`.
- UI state (view mode, exports, error, etc.) lives in `src/hooks/useAppUiState.ts`.
- Diff and comment data are managed by reducers in `src/state/reducers.ts`.

## Error Handling
- Runtime errors are captured by `src/components/ErrorBoundary.tsx`.
- Operational errors are surfaced through the footer banner and tagged by source.
- Export-on-close retries up to three times before allowing the window to close.

## API Contract
API calls are centralized in `src/api/client.ts`.
The HTTP adapter maps commands to routes and enforces a strict base URL policy.
All responses are validated before being consumed by the UI.
The HTTP request timeout can be tuned with `VITE_AI_DIFF_REQUEST_TIMEOUT_MS`.
