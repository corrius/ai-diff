import { describe, expect, it } from "vitest";
import { normalizePatch } from "./patch";

describe("normalizePatch", () => {
  it("returns empty string for empty input", () => {
    expect(normalizePatch("")).toBe("");
    expect(normalizePatch("  \n")).toBe("");
  });

  it("returns empty string when no hunks are present", () => {
    const headerOnly = [
      "diff --git a/a.txt b/a.txt",
      "index 0000000..1111111 100644",
      "--- a/a.txt",
      "+++ b/a.txt",
    ].join("\n");
    expect(normalizePatch(headerOnly)).toBe("");
  });

  it("ignores non-hunk @@ markers", () => {
    const notAHunk = [
      "diff --git a/a.txt b/a.txt",
      "index 0000000..1111111 100644",
      "--- a/a.txt",
      "+++ b/a.txt",
      "@@ not a hunk @@",
      "+change",
    ].join("\n");
    expect(normalizePatch(notAHunk)).toBe("");
  });

  it("returns the patch for valid hunks", () => {
    const patch = [
      "diff --git a/a.txt b/a.txt",
      "index 0000000..1111111 100644",
      "--- a/a.txt",
      "+++ b/a.txt",
      "@@ -1,1 +1,2 @@",
      "-old",
      "+new",
    ].join("\n");
    expect(normalizePatch(patch)).toBe(patch);
  });

  it("trims leading and trailing whitespace", () => {
    const patch = [
      "diff --git a/a.txt b/a.txt",
      "index 0000000..1111111 100644",
      "--- a/a.txt",
      "+++ b/a.txt",
      "@@ -1,1 +1,2 @@",
      "-old",
      "+new",
    ].join("\n");
    expect(normalizePatch(`\n${patch}\n`)).toBe(patch);
  });

  it("drops binary patches based on header markers", () => {
    const binaryPatch = [
      "diff --git a/image.png b/image.png",
      "new file mode 100644",
      "index 0000000..1111111",
      "GIT binary patch",
      "@@ -0,0 +1,2 @@",
      "literal 0",
      "literal 1",
    ].join("\n");
    expect(normalizePatch(binaryPatch)).toBe("");
  });

  it("ignores binary markers inside hunks", () => {
    const patch = [
      "diff --git a/a.txt b/a.txt",
      "index 0000000..1111111 100644",
      "--- a/a.txt",
      "+++ b/a.txt",
      "@@ -1,1 +1,2 @@",
      "-Binary files",
      "+Binary files are not actually here",
    ].join("\n");
    expect(normalizePatch(patch)).toBe(patch);
  });
});
