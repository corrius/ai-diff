import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useExportOnClose } from "./useExportOnClose";

vi.mock("../utils/telemetry", () => ({
  reportError: vi.fn(),
}));

vi.mock("../utils/tauri", () => ({
  isTauriRuntime: vi.fn(),
}));

describe("useExportOnClose", () => {
  const mockExportComments = vi.fn();
  const mockOnError = vi.fn();

  const defaultParams = {
    enabled: true,
    repo: "/test/repo",
    commentBase: "main",
    commentHead: "feature",
    commentFilePath: "src/app.ts",
    exportPath: "/output/comments.json",
    exportStdout: false,
    exportAll: false,
    exportComments: mockExportComments,
    onError: mockOnError,
  };

  let isTauriRuntimeMock: ReturnType<typeof vi.fn>;
  let reportErrorMock: ReturnType<typeof vi.fn>;
  let mockWindowHandle: {
    onCloseRequested: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
  };
  let mockGetCurrentWindow: ReturnType<typeof vi.fn>;
  let closeRequestCallback: ((event: { preventDefault: () => void }) => void) | null;

  beforeEach(async () => {
    vi.clearAllMocks();
    closeRequestCallback = null;

    const tauriModule = await import("../utils/tauri");
    isTauriRuntimeMock = tauriModule.isTauriRuntime as ReturnType<typeof vi.fn>;
    isTauriRuntimeMock.mockReturnValue(true);

    const telemetryModule = await import("../utils/telemetry");
    reportErrorMock = telemetryModule.reportError as ReturnType<typeof vi.fn>;

    mockWindowHandle = {
      onCloseRequested: vi.fn().mockImplementation((callback) => {
        closeRequestCallback = callback;
        return vi.fn(); // Return unlisten function
      }),
      close: vi.fn().mockResolvedValue(undefined),
    };

    mockGetCurrentWindow = vi.fn().mockReturnValue(mockWindowHandle);

    // Mock dynamic import
    vi.doMock("@tauri-apps/api/window", () => ({
      getCurrentWindow: mockGetCurrentWindow,
    }));

    mockExportComments.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.doUnmock("@tauri-apps/api/window");
  });

  describe("initialization", () => {
    it("does nothing when disabled", async () => {
      renderHook(() =>
        useExportOnClose({ ...defaultParams, enabled: false })
      );

      await new Promise((r) => setTimeout(r, 50));

      expect(mockGetCurrentWindow).not.toHaveBeenCalled();
    });

    it("shows error when not in Tauri runtime", async () => {
      isTauriRuntimeMock.mockReturnValue(false);

      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith(
          "Export on close is only available in the Tauri app."
        );
      });
    });
  });

  describe("export behavior", () => {
    it("exports comments on close request", async () => {
      renderHook(() => useExportOnClose(defaultParams));

      // Wait for listener to be attached
      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      const mockEvent = { preventDefault: vi.fn() };

      await act(async () => {
        closeRequestCallback!(mockEvent);
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockExportComments).toHaveBeenCalledWith({
        repo: "/test/repo",
        base: "main",
        head: "feature",
        file: "src/app.ts",
        path: "/output/comments.json",
        all: false,
        stdout: false,
      });
    });

    it("uses stdout when exportStdout is true and no exportPath", async () => {
      renderHook(() =>
        useExportOnClose({
          ...defaultParams,
          exportPath: null,
          exportStdout: true,
        })
      );

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockExportComments).toHaveBeenCalledWith(
        expect.objectContaining({
          path: null,
          stdout: true,
        })
      );
    });

    it("does not use stdout when exportPath is set", async () => {
      renderHook(() =>
        useExportOnClose({
          ...defaultParams,
          exportPath: "/output/file.json",
          exportStdout: true,
        })
      );

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockExportComments).toHaveBeenCalledWith(
        expect.objectContaining({
          path: "/output/file.json",
          stdout: false,
        })
      );
    });

    it("sets exportAll flag correctly", async () => {
      renderHook(() =>
        useExportOnClose({
          ...defaultParams,
          exportAll: true,
        })
      );

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockExportComments).toHaveBeenCalledWith(
        expect.objectContaining({
          all: true,
        })
      );
    });

    it("uses empty file when commentFilePath is empty but exportAll is true", async () => {
      renderHook(() =>
        useExportOnClose({
          ...defaultParams,
          commentFilePath: "",
          exportAll: true,
        })
      );

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockExportComments).toHaveBeenCalledWith(
        expect.objectContaining({
          file: "",
          all: true,
        })
      );
    });

    it("skips export when no repo", async () => {
      renderHook(() =>
        useExportOnClose({
          ...defaultParams,
          repo: "",
        })
      );

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockExportComments).not.toHaveBeenCalled();
    });

    it("skips export when no file and not exportAll", async () => {
      renderHook(() =>
        useExportOnClose({
          ...defaultParams,
          commentFilePath: "",
          exportAll: false,
        })
      );

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockExportComments).not.toHaveBeenCalled();
    });

    it("closes window after successful export", async () => {
      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 50));
      });

      expect(mockWindowHandle.close).toHaveBeenCalled();
    });
  });

  describe("error handling", () => {
    it("shows error on export failure", async () => {
      mockExportComments.mockRejectedValue(new Error("Export failed"));

      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockOnError).toHaveBeenCalledWith(
        expect.stringContaining("Export failed")
      );
    });

    it("sanitizes error message whitespace", async () => {
      mockExportComments.mockRejectedValue(new Error("Error\n  with  whitespace"));

      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockOnError).toHaveBeenCalledWith(
        expect.stringContaining("Error with whitespace")
      );
    });

    it("reports error via telemetry", async () => {
      const error = new Error("Export error");
      mockExportComments.mockRejectedValue(error);

      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(reportErrorMock).toHaveBeenCalledWith(
        error,
        "export.onClose",
        expect.objectContaining({ attempt: 1 })
      );
    });

    it("allows exit after MAX_EXPORT_FAILURES", async () => {
      mockExportComments.mockRejectedValue(new Error("Persistent error"));

      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      // First 2 failures - should show retry message
      for (let i = 0; i < 2; i++) {
        mockOnError.mockClear();
        await act(async () => {
          closeRequestCallback!({ preventDefault: vi.fn() });
          await new Promise((r) => setTimeout(r, 0));
        });
        expect(mockOnError).toHaveBeenCalledWith(
          expect.stringContaining("Close again to retry")
        );
      }

      // Third failure - should allow exit
      mockOnError.mockClear();
      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockOnError).toHaveBeenCalledWith(
        expect.stringContaining("Close again to exit without export")
      );
    });

    it("closes without export after max failures", async () => {
      mockExportComments.mockRejectedValue(new Error("Error"));

      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      // Fail 3 times
      for (let i = 0; i < 3; i++) {
        await act(async () => {
          closeRequestCallback!({ preventDefault: vi.fn() });
          await new Promise((r) => setTimeout(r, 0));
        });
      }

      // Fourth close should work without export
      mockExportComments.mockClear();
      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 50));
      });

      expect(mockWindowHandle.close).toHaveBeenCalled();
    });

    it("resets failure count after successful export", async () => {
      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      // Fail twice
      mockExportComments.mockRejectedValueOnce(new Error("Error"));
      mockExportComments.mockRejectedValueOnce(new Error("Error"));

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      // Now succeed
      mockExportComments.mockResolvedValue(undefined);
      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      // Counter should be reset - next failure should say "retry"
      mockExportComments.mockRejectedValue(new Error("New error"));
      mockOnError.mockClear();

      // Re-initialize since window was closed
      renderHook(() =>
        useExportOnClose(defaultParams)
      );

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockOnError).toHaveBeenCalledWith(
        expect.stringContaining("Close again to retry")
      );
    });
  });

  describe("cleanup", () => {
    it("removes listener on unmount", async () => {
      const unlistenFn = vi.fn();
      mockWindowHandle.onCloseRequested.mockResolvedValue(unlistenFn);

      const { unmount } = renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(mockWindowHandle.onCloseRequested).toHaveBeenCalled();
      });

      unmount();

      await new Promise((r) => setTimeout(r, 0));

      expect(unlistenFn).toHaveBeenCalled();
    });

  });

  describe("edge cases", () => {
    it("handles non-Error exceptions", async () => {
      mockExportComments.mockRejectedValue("string error");

      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 0));
      });

      expect(mockOnError).toHaveBeenCalledWith(
        expect.stringContaining("Export failed")
      );
    });

    it("handles window close failure gracefully", async () => {
      mockWindowHandle.close.mockRejectedValue(new Error("Close failed"));

      renderHook(() => useExportOnClose(defaultParams));

      await waitFor(() => {
        expect(closeRequestCallback).not.toBeNull();
      });

      // Should not throw
      await act(async () => {
        closeRequestCallback!({ preventDefault: vi.fn() });
        await new Promise((r) => setTimeout(r, 50));
      });

      expect(reportErrorMock).toHaveBeenCalledWith(
        expect.any(Error),
        "export.onClose.close"
      );
    });
  });
});
