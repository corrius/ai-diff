import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateFilePath,
  validateLine,
  validateRef,
  validateRepoPath,
  validateSide,
} from "./validators.js";
import os from "node:os";
import path from "node:path";

test("validateRepoPath rejects empty and control characters", () => {
  const repoPath = path.join(os.tmpdir(), "ai-diff-test");
  assert.throws(() => validateRepoPath(""), /required/);
  assert.throws(() => validateRepoPath("\n/invalid/path"), /invalid/);
  assert.doesNotThrow(() => validateRepoPath(repoPath));
});

test("validateRef rejects unsafe refs", () => {
  assert.throws(() => validateRef("", "ref"), /required/);
  assert.throws(() => validateRef("bad ref", "ref"), /invalid/);
  assert.throws(() => validateRef("-head", "ref"), /cannot start/);
  assert.throws(() => validateRef("main..dev", "ref"), /invalid/);
  assert.doesNotThrow(() => validateRef("main", "ref"));
});

test("validateSide only allows additions/deletions", () => {
  assert.throws(() => validateSide("left"), /Side/);
  assert.doesNotThrow(() => validateSide("additions"));
});

test("validateLine enforces positive integers", () => {
  assert.throws(() => validateLine(0), /positive/);
  assert.throws(() => validateLine("2.5"), /positive/);
  assert.equal(validateLine("3"), 3);
});

test("validateFilePath blocks traversal", () => {
  assert.throws(() => validateFilePath("../secret"), /repo-relative/);
  assert.throws(() => validateFilePath("/abs/path"), /repo-relative/);
  assert.doesNotThrow(() => validateFilePath("src/app.ts"));
});
