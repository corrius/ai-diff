# Contributing

Thanks for taking the time to contribute.

## Workflow

1. Fork the repository and create a feature branch.
2. Keep changes focused and add tests when behavior changes.
3. Run the full test suite:

```bash
npm run lint
npm test
npm run test:server
npm run test:e2e
cargo test --manifest-path src-tauri/Cargo.toml
```

## Code style

- TypeScript/React: ESLint.
- Rust: Clippy (`npm run lint:rust`).

## Reporting issues

Please include:

- OS and version
- Steps to reproduce
- Expected vs. actual behavior
- Logs when relevant
