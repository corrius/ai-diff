import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

import { invoke } from "@tauri-apps/api/core";
import { getConfig, getStartupContext, getDiffFiles, getDiffFile, resetTauriInvokeState } from "./client";

describe("api client", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    resetTauriInvokeState();
    (invoke as Mock).mockResolvedValue({ commentsEnabled: true });
    const internals = (window as Window & {
      __TAURI_INTERNALS__?: Record<string, unknown>;
    }).__TAURI_INTERNALS__;
    const value = internals && typeof internals === "object" ? internals : {};
    value.invoke = invoke;
    (window as Window & { __TAURI_INTERNALS__?: Record<string, unknown> })
      .__TAURI_INTERNALS__ = value;
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ commentsEnabled: false }),
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    delete (window as Window & { __TAURI_INTERNALS__?: Record<string, unknown> })
      .__TAURI_INTERNALS__;
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("uses invoke in Tauri dev over HTTP", async () => {
    const result = await getConfig();
    expect(result.commentsEnabled).toBe(true);
    expect(invoke).toHaveBeenCalledWith("get_config", undefined);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to HTTP when invoke fails in dev mode", async () => {
    (invoke as Mock).mockRejectedValueOnce(new Error("Tauri not available"));
    const result = await getConfig();
    expect(result.commentsEnabled).toBe(false);
    expect(fetchMock).toHaveBeenCalled();
  });

  describe("getStartupContext for file mode", () => {
    it("parses file mode startup context correctly", async () => {
      const mockContext = {
        mode: "file",
        repo: "/home/user/repo",
        base: null,
        head: null,
        file: "/home/user/repo/README.md",
        filePath: "/home/user/repo/README.md",
        name: "README.md",
        text: "# Hello World\n\nThis is content.",
        textTruncated: null,
        exportPath: null,
        exportStdout: true,
        exportAll: false,
      };
      (invoke as Mock).mockResolvedValueOnce(mockContext);

      const result = await getStartupContext();

      expect(result).not.toBeNull();
      expect(result!.mode).toBe("file");
      expect(result!.text).toBe("# Hello World\n\nThis is content.");
      expect(result!.name).toBe("README.md");
      expect(result!.filePath).toBe("/home/user/repo/README.md");
      expect(result!.repo).toBe("/home/user/repo");
    });

    it("handles file mode without text (file read failure)", async () => {
      const mockContext = {
        mode: "file",
        repo: "/home/user/repo",
        filePath: "/home/user/repo/nonexistent.md",
        name: "nonexistent.md",
        // text is missing - simulates fs::read_to_string failure
      };
      (invoke as Mock).mockResolvedValueOnce(mockContext);

      const result = await getStartupContext();

      expect(result).not.toBeNull();
      expect(result!.mode).toBe("file");
      expect(result!.text).toBeUndefined();
    });
  });

  describe("getStartupContext for diff mode", () => {
    it("parses diff mode startup context correctly", async () => {
      const mockContext = {
        mode: "diff",
        repo: "/home/user/repo",
        base: "abc123",
        head: "def456",
        file: null,
        filePath: null,
        name: null,
        text: null,
        textTruncated: null,
        exportPath: null,
        exportStdout: true,
        exportAll: false,
      };
      (invoke as Mock).mockResolvedValueOnce(mockContext);

      const result = await getStartupContext();

      expect(result).not.toBeNull();
      expect(result!.mode).toBe("diff");
      expect(result!.repo).toBe("/home/user/repo");
      expect(result!.base).toBe("abc123");
      expect(result!.head).toBe("def456");
    });
  });

  describe("getDiffFiles", () => {
    it("fetches diff files via Tauri invoke", async () => {
      const mockFiles = {
        files: [
          { status: "M", path: "src/app.ts", oldPath: null },
          { status: "A", path: "src/new.ts", oldPath: null },
        ],
      };
      (invoke as Mock).mockResolvedValueOnce(mockFiles);

      const result = await getDiffFiles("/repo", "main", "HEAD");

      expect(result).toHaveLength(2);
      expect(result[0].path).toBe("src/app.ts");
      expect(invoke).toHaveBeenCalledWith("get_diff_files", {
        repo: "/repo",
        base: "main",
        head: "HEAD",
      });
    });
  });

  describe("getDiffFile", () => {
    it("fetches single file diff via Tauri invoke", async () => {
      const mockPatch = {
        patch: "diff --git a/file.ts b/file.ts\n--- a/file.ts\n+++ b/file.ts\n@@ -1 +1 @@\n-old\n+new",
      };
      (invoke as Mock).mockResolvedValueOnce(mockPatch);

      const result = await getDiffFile("/repo", "main", "HEAD", "src/app.ts");

      expect(result.patch).toContain("diff --git");
      expect(invoke).toHaveBeenCalledWith("get_diff_file", {
        repo: "/repo",
        base: "main",
        head: "HEAD",
        path: "src/app.ts",
      });
    });
  });
});
