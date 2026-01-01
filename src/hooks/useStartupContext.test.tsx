import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { useStartupContext } from "./useStartupContext";
import type { RequestOptions } from "../api/client";
import type { SingleFileState, StartupContext, ViewMode } from "../types";

type HarnessProps = {
  getStartup: (options?: RequestOptions) => Promise<StartupContext | null>;
  onSetViewMode: (mode: ViewMode) => void;
  onSetRepo: (repo: string) => void;
  onSetBaseRef: (base: string) => void;
  onSetHeadRef: (head: string) => void;
  onSetExportPath: (path: string | null) => void;
  onSetExportStdout: (value: boolean) => void;
  onSetExportAll: (value: boolean) => void;
  onSetStartupFilePath: (path: string | null) => void;
  onSetSingleFile: (file: SingleFileState | null) => void;
  onSetAppReady: (ready: boolean) => void;
  onStartupError: (message: string) => void;
};

function Harness({
  getStartup,
  onSetViewMode,
  onSetRepo,
  onSetBaseRef,
  onSetHeadRef,
  onSetExportPath,
  onSetExportStdout,
  onSetExportAll,
  onSetStartupFilePath,
  onSetSingleFile,
  onSetAppReady,
  onStartupError,
}: HarnessProps) {
  useStartupContext({
    getStartup,
    setViewMode: onSetViewMode,
    setRepo: onSetRepo,
    setBaseRef: onSetBaseRef,
    setHeadRef: onSetHeadRef,
    setExportPath: onSetExportPath,
    setExportStdout: onSetExportStdout,
    setExportAll: onSetExportAll,
    setStartupFilePath: onSetStartupFilePath,
    setSingleFile: onSetSingleFile,
    setAppReady: onSetAppReady,
    onError: onStartupError,
  });
  return null;
}

describe("useStartupContext", () => {
  const originalUrl = window.location.href;
  const renderHarness = (getStartup: HarnessProps["getStartup"]) => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const spies = {
      onSetViewMode: vi.fn(),
      onSetRepo: vi.fn(),
      onSetBaseRef: vi.fn(),
      onSetHeadRef: vi.fn(),
      onSetExportPath: vi.fn(),
      onSetExportStdout: vi.fn(),
      onSetExportAll: vi.fn(),
      onSetStartupFilePath: vi.fn(),
      onSetSingleFile: vi.fn(),
      onSetAppReady: vi.fn(),
      onStartupError: vi.fn(),
    };
    act(() => {
      root.render(<Harness getStartup={getStartup} {...spies} />);
    });
    return { root, container, spies };
  };

  beforeEach(() => {
    const original = console.error.bind(console);
    vi.spyOn(console, "error").mockImplementation((...args) => {
      const message = String(args[0] ?? "");
      if (message.includes("[telemetry] startup.context")) {
        return;
      }
      original(...args);
    });
  });

  afterEach(() => {
    window.history.replaceState({}, "", originalUrl);
    vi.restoreAllMocks();
  });

  it("ignores oversized text payloads", async () => {
    const text = "a".repeat(60000);
    window.history.replaceState({}, "", `?text=${text}`);
    const harness = renderHarness(async () => null);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetSingleFile).not.toHaveBeenCalled();
      expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
    } finally {
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("short-circuits oversized query strings", async () => {
    const query = "a".repeat(6000);
    window.history.replaceState({}, "", `?${query}`);
    const harness = renderHarness(async () => null);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetRepo).not.toHaveBeenCalled();
      expect(harness.spies.onSetSingleFile).not.toHaveBeenCalled();
      expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
    } finally {
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("rejects oversized repo params", async () => {
    const repo = "r".repeat(2000);
    window.history.replaceState({}, "", `?repo=${repo}`);
    const harness = renderHarness(async () => null);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetRepo).not.toHaveBeenCalled();
      expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
    } finally {
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("ignores traversal base params", async () => {
    window.history.replaceState({}, "", "?repo=/safe/repo&base=../evil");
    const harness = renderHarness(async () => null);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetRepo).toHaveBeenCalledWith("/safe/repo");
      expect(harness.spies.onSetBaseRef).not.toHaveBeenCalled();
    } finally {
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("marks app ready on startup failures", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "?text=hello");
    const harness = renderHarness(async () => {
      throw new Error("boom");
    });
    try {
      await act(async () => {
        await Promise.resolve();
      });
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
      expect(harness.spies.onStartupError).toHaveBeenCalledWith(
        "Startup context unavailable after 2 retries. Using URL parameters; check startup args or reload."
      );
    } finally {
      vi.useRealTimers();
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("skips fallback messaging without URL parameters", async () => {
    vi.useFakeTimers();
    const harness = renderHarness(async () => {
      throw new Error("boom");
    });
    try {
      await act(async () => {
        await Promise.resolve();
      });
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      expect(harness.spies.onStartupError).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  it("retries startup once after a failure", async () => {
    vi.useFakeTimers();
    const getStartup = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({
        mode: "text",
        text: "hello",
        name: "Doc",
      });
    const harness = renderHarness(getStartup);
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(harness.spies.onSetSingleFile).not.toHaveBeenCalled();
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      expect(harness.spies.onSetSingleFile).toHaveBeenCalledWith({
        name: "Doc",
        contents: "hello",
        key: "Doc",
      });
      expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
    } finally {
      vi.useRealTimers();
      act(() => harness.root.unmount());
      document.body.removeChild(harness.container);
    }
  });

  describe("file mode startup", () => {
    it("sets singleFile when file mode context has text", async () => {
      const mockContext: StartupContext = {
        mode: "file",
        repo: "/home/user/repo",
        file: "/home/user/repo/README.md",
        filePath: "/home/user/repo/README.md",
        name: "README.md",
        text: "# Hello World\n\nThis is the content.",
      };
      const harness = renderHarness(async () => mockContext);
      try {
        await act(async () => {
          await Promise.resolve();
        });
        expect(harness.spies.onSetViewMode).toHaveBeenCalledWith("file");
        expect(harness.spies.onSetRepo).toHaveBeenCalledWith("/home/user/repo");
        expect(harness.spies.onSetSingleFile).toHaveBeenCalledWith({
          name: "README.md",
          contents: "# Hello World\n\nThis is the content.",
          key: "README.md",
        });
        expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
      } finally {
        act(() => harness.root.unmount());
        document.body.removeChild(harness.container);
      }
    });

    it("does NOT set singleFile when file mode context lacks text", async () => {
      const mockContext: StartupContext = {
        mode: "file",
        repo: "/home/user/repo",
        filePath: "/home/user/repo/nonexistent.md",
        name: "nonexistent.md",
        // text is missing - simulates file read failure
      };
      vi.useFakeTimers();
      const harness = renderHarness(async () => mockContext);
      try {
        await act(async () => {
          await Promise.resolve();
        });
        expect(harness.spies.onSetViewMode).toHaveBeenCalledWith("file");
        // singleFile should NOT be called because there's no text
        expect(harness.spies.onSetSingleFile).not.toHaveBeenCalled();
        // appReady should be set by fallback timeout
        await act(async () => {
          await vi.runAllTimersAsync();
        });
      } finally {
        vi.useRealTimers();
        act(() => harness.root.unmount());
        document.body.removeChild(harness.container);
      }
    });
  });

  describe("diff mode startup", () => {
    it("sets repo and refs when diff mode context is provided", async () => {
      vi.useFakeTimers();
      const mockContext: StartupContext = {
        mode: "diff",
        repo: "/home/user/repo",
        base: "abc123",
        head: "def456",
        exportStdout: true,
      };
      const harness = renderHarness(async () => mockContext);
      try {
        await act(async () => {
          await Promise.resolve();
        });
        expect(harness.spies.onSetViewMode).toHaveBeenCalledWith("diff");
        expect(harness.spies.onSetRepo).toHaveBeenCalledWith("/home/user/repo");
        expect(harness.spies.onSetBaseRef).toHaveBeenCalledWith("abc123");
        expect(harness.spies.onSetHeadRef).toHaveBeenCalledWith("def456");
        // For diff mode, appReady is NOT set immediately - it's scheduled as fallback
        // The actual setAppReady(true) should come from useFilesLoader
        await act(async () => {
          await vi.runAllTimersAsync();
        });
        expect(harness.spies.onSetAppReady).toHaveBeenCalledWith(true);
      } finally {
        vi.useRealTimers();
        act(() => harness.root.unmount());
        document.body.removeChild(harness.container);
      }
    });

    it("does NOT set singleFile for diff mode without text", async () => {
      vi.useFakeTimers();
      const mockContext: StartupContext = {
        mode: "diff",
        repo: "/home/user/repo",
        base: "main",
        head: "HEAD",
      };
      const harness = renderHarness(async () => mockContext);
      try {
        await act(async () => {
          await Promise.resolve();
        });
        expect(harness.spies.onSetSingleFile).not.toHaveBeenCalled();
        await act(async () => {
          await vi.runAllTimersAsync();
        });
      } finally {
        vi.useRealTimers();
        act(() => harness.root.unmount());
        document.body.removeChild(harness.container);
      }
    });
  });
});
