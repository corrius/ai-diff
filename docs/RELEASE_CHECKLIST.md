# Release Checklist

## Pre-flight
- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run test:server`
- [ ] `npm run test:e2e`
- [ ] `cargo test --manifest-path src-tauri/Cargo.toml`
- [ ] `npm run build`

## Manual QA
- [ ] Startup with URL params (`repo`, `base`, `head`, `text`).
- [ ] Keyboard shortcuts for navigation, search, and close.
- [ ] Comment create/save/refresh flow.
- [ ] Export-on-close behavior in Tauri.

## Release
- [ ] Update `CHANGELOG.md`
- [ ] Tag release
- [ ] Publish artifacts
