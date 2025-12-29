export function validateRepoPath(repo) {
  if (typeof repo !== "string") {
    throw new Error("Repo path must be a string");
  }
  if (repo.includes("\0") || /[\r\n]/.test(repo)) {
    throw new Error("Repo path contains invalid characters");
  }
  const trimmed = repo.trim();
  if (!trimmed) {
    throw new Error("Repo path is required");
  }
}

export function validateRef(value, name) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${name} is required`);
  }
  if (/[\s\0]/.test(value)) {
    throw new Error(`${name} contains invalid characters`);
  }
  if (value.startsWith("-")) {
    throw new Error(`${name} cannot start with '-'`);
  }
  if (value.includes("..")) {
    throw new Error(`${name} contains invalid sequences`);
  }
  if (value.includes(":")) {
    throw new Error(`${name} contains invalid characters`);
  }
}

export function validateSide(value) {
  if (value !== "additions" && value !== "deletions") {
    throw new Error("Side must be additions or deletions");
  }
}

export function validateLine(value) {
  const numberValue = Number(value);
  if (!Number.isInteger(numberValue) || numberValue <= 0) {
    throw new Error("Line must be a positive integer");
  }
  return numberValue;
}

export function validateFilePath(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("File path is required");
  }
  if (value.includes("..") || value.startsWith("/") || value.includes("\0")) {
    throw new Error("File path must be repo-relative");
  }
}
