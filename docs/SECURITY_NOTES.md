# Security Notes

## Threat Model
- Untrusted URL parameters (`repo`, `base`, `head`, `text`, `name`).
- Malformed API responses in HTTP dev mode.
- Path traversal attempts in file and repo parameters.

## Mitigations
- URL parameters are length-limited and checked for traversal.
- `text` is treated as plain text (not HTML) and rejected when oversized.
- API responses are validated with Zod before use.
- HTTP mode refuses commands that must run in Tauri.
- Export-on-close only activates in Tauri with explicit opt-in.

## Future Hardening
- Add allowlists for repo paths and diff status values across the stack.
- Add audit logging for export flows.
- Consider content-size limits on server endpoints.
