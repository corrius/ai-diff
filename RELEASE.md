# Release Checklist

## Preflight

- Ensure `package.json` version matches `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`.
- Run `npm run test:versions`.
- Update `CHANGELOG.md`.
- Verify repo URLs and security contact placeholders.

## Build

- `npm run lint`
- `npm test`
- `npm run test:server`
- `npm run test:e2e`
- `cargo test --manifest-path src-tauri/Cargo.toml`
- `npm run tauri:build`

## Artifacts

- macOS: `.app` and `.dmg`
- Windows: `.msi` and `.exe` installer
- Linux: `.deb`, `.AppImage`, `.rpm`

## Publish

- Create a Git tag: `vX.Y.Z`
- Attach bundles from `src-tauri/target/release/bundle/` to the release.
