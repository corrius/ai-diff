# Performance Notes

## Areas to Watch
- Diff rendering and annotation overlays.
- Search highlight updates across large patches.
- Comments list rendering with long threads.

## Current Optimizations
- Search highlights are only updated when results change.
- DOM queries for highlights are minimized to the active hit.
- API calls use AbortController to avoid stale updates.

## Profiling Tips
- Use the React DevTools profiler on diff navigation.
- Use Performance tab to inspect long diff renders.
- Watch for layout thrash when scrolling or highlighting lines.
