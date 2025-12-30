All content must be in English. Do not write code, comments, UI text, logs, or documentation in Spanish.

CLI launch notes for dev:
- `tauri dev` does not pass app args reliably in this setup.
- Use two terminals:
  1) `npm run dev`
  2) `cd src-tauri && AI_DIFF_COMMENTS=1 cargo run -- --repo /path/repo --open-file /path/file`
- The app prints JSON to stdout on close when launched with args, unless `--export /path/out.json` is provided.

Operational rule:
- Do not ask the user to run commands. Run everything yourself and only notify when the application is 100% working.
- Do not tell the user that you will run commands; just do it and report the final working status.
- Never say: "I have not told you to run any commands. I will proceed to install the required system packages and relaunch the app, then report once it is 100% working."

Testing rule:
- Always add or update tests for every new feature and for all keyboard shortcuts, and run the relevant test suites.
