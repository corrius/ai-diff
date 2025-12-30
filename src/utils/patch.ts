// Normalize diff patches for the UI by stripping empty/binary payloads.
export function normalizePatch(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }
  const hunkPattern = /@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/;
  const match = hunkPattern.exec(trimmed);
  if (!match) {
    return "";
  }
  // Binary markers live in the diff header before the first hunk.
  const header = trimmed.slice(0, match.index);
  const looksBinary =
    header.includes("GIT binary patch") || /^Binary files /m.test(header);
  return looksBinary ? "" : trimmed;
}
