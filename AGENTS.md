All content must be in English. Do not write code, comments, UI text, logs, or documentation in Spanish.

Development philosophy:
- This app has NOT been published yet. We do NOT need backwards compatibility.
- Feel free to delete, rename, or completely restructure any code without worrying about legacy.
- Prioritize clean, idiomatic code over preserving existing patterns.
- When in doubt, rewrite rather than patch.

CLI launch notes for dev:
- Use Makefile targets: `make readme` or `make diff`
- For MCP debugging: `TAURI_FEATURES=mcp-debug make readme`
- The app prints JSON to stdout on close when launched with args, unless `--export /path/out.json` is provided.

MCP Debugging:
- The Tauri MCP plugin is available for debugging. Enable it with `TAURI_FEATURES=mcp-debug`.
- ALWAYS use the Tauri MCP tools to test the app yourself before asking the user to verify.
- Use MCP to take screenshots, read console logs, inspect IPC calls, and interact with the webview.
- Only report "working" status after YOU have verified functionality through MCP.

Operational rule:
- Do not ask the user to run commands. Run everything yourself and only notify when the application is 100% working.
- Do not tell the user that you will run commands; just do it and report the final working status.
- Never say: "I have not told you to run any commands. I will proceed to install the required system packages and relaunch the app, then report once it is 100% working."

Testing rule:
- Always add or update tests for every new feature and for all keyboard shortcuts, and run the relevant test suites.
- Before finishing any feature, always run the full test suite and review logs for errors or warnings.
