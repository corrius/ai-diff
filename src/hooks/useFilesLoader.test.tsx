import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useFilesLoader } from "./useFilesLoader";
import type { DiffFile } from "../types";

vi.mock("../api/client", () => ({
  getDiffFiles: vi.fn(),
}));

describe("useFilesLoader", () => {
  const mockSetAppReady = vi.fn();
  const mockSelectFile = vi.fn();
  const mockDispatchDiff = vi.fn();
  const mockDispatchComment = vi.fn();
  const mockOnError = vi.fn();
  const mockOnClearError = vi.fn();

  const defaultParams = {
    enabled: true,
    repo: "/test/repo",
    baseRef: "main",
    headRef: "feature",
    refreshToken: 0,
    startupFilePath: null,
    setAppReady: mockSetAppReady,
    selectFile: mockSelectFile,
    dispatchDiff: mockDispatchDiff,
    dispatchComment: mockDispatchComment,
    onError: mockOnError,
    onClearError: mockOnClearError,
  };

  const createMockFile = (path: string): DiffFile => ({
    path,
    status: "M",
  });

  const mockFilesResponse = [
    createMockFile("src/app.ts"),
    createMockFile("src/index.ts"),
    createMockFile("package.json"),
  ];

  let getDiffFilesMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    const client = await import("../api/client");
    getDiffFilesMock = client.getDiffFiles as ReturnType<typeof vi.fn>;
    getDiffFilesMock.mockResolvedValue(mockFilesResponse);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("loading conditions", () => {
    it("does nothing when disabled", () => {
      renderHook(() => useFilesLoader({ ...defaultParams, enabled: false }));

      expect(getDiffFilesMock).not.toHaveBeenCalled();
    });

    it("loads files when enabled", async () => {
      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(getDiffFilesMock).toHaveBeenCalled();
      });
    });
  });

  describe("successful loading", () => {
    it("calls getDiffFiles with correct parameters", async () => {
      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(getDiffFilesMock).toHaveBeenCalledWith(
          "/test/repo",
          "main",
          "feature",
          expect.objectContaining({ signal: expect.any(AbortSignal) })
        );
      });
    });

    it("uses default refs when empty", async () => {
      renderHook(() =>
        useFilesLoader({ ...defaultParams, baseRef: "", headRef: "" })
      );

      await waitFor(() => {
        expect(getDiffFilesMock).toHaveBeenCalledWith(
          "/test/repo",
          "main", // DEFAULT_BASE_REF
          "HEAD", // DEFAULT_HEAD_REF
          expect.any(Object)
        );
      });
    });

    it("sets loading state during fetch", async () => {
      let resolveFetch: (value: DiffFile[]) => void;
      getDiffFilesMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setLoadingFiles",
          value: true,
        });
      });

      await act(async () => {
        resolveFetch!(mockFilesResponse);
      });

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setLoadingFiles",
          value: false,
        });
      });
    });

    it("dispatches files to state", async () => {
      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setFiles",
          files: mockFilesResponse,
        });
      });
    });

    it("selects first file by default", async () => {
      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockSelectFile).toHaveBeenCalledWith(mockFilesResponse[0]);
      });
    });

    it("selects null when no files", async () => {
      getDiffFilesMock.mockResolvedValue([]);

      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockSelectFile).toHaveBeenCalledWith(null);
      });
    });

    it("clears patch after loading", async () => {
      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setPatch",
          patch: "",
        });
      });
    });

    it("clears draft line and body", async () => {
      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setDraftLine",
          line: null,
        });
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setDraftBody",
          body: "",
        });
      });
    });

    it("clears comments when no files", async () => {
      getDiffFilesMock.mockResolvedValue([]);

      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setComments",
          comments: [],
        });
      });
    });

    it("does not clear comments when files exist", async () => {
      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setFiles",
          files: mockFilesResponse,
        });
      });

      expect(
        mockDispatchComment.mock.calls.filter(
          (call) => call[0].type === "setComments"
        )
      ).toHaveLength(0);
    });

    it("sets appReady on success", async () => {
      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetAppReady).toHaveBeenCalledWith(true);
      });
    });

    it("clears error on success", async () => {
      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnClearError).toHaveBeenCalled();
      });
    });
  });

  describe("startup file path selection", () => {
    it("selects file matching startupFilePath", async () => {
      renderHook(() =>
        useFilesLoader({
          ...defaultParams,
          startupFilePath: "src/index.ts",
        })
      );

      await waitFor(() => {
        expect(mockSelectFile).toHaveBeenCalledWith(mockFilesResponse[1]);
      });
    });

    it("handles absolute path with repo prefix", async () => {
      renderHook(() =>
        useFilesLoader({
          ...defaultParams,
          startupFilePath: "/test/repo/src/app.ts",
        })
      );

      await waitFor(() => {
        expect(mockSelectFile).toHaveBeenCalledWith(mockFilesResponse[0]);
      });
    });

    it("handles repo with trailing slash", async () => {
      renderHook(() =>
        useFilesLoader({
          ...defaultParams,
          repo: "/test/repo/",
          startupFilePath: "/test/repo/src/app.ts",
        })
      );

      await waitFor(() => {
        expect(mockSelectFile).toHaveBeenCalledWith(mockFilesResponse[0]);
      });
    });

    it("falls back to first file when startupFilePath not found", async () => {
      renderHook(() =>
        useFilesLoader({
          ...defaultParams,
          startupFilePath: "nonexistent.ts",
        })
      );

      await waitFor(() => {
        expect(mockSelectFile).toHaveBeenCalledWith(mockFilesResponse[0]);
      });
    });

    it("falls back to null when startupFilePath not found and no files", async () => {
      getDiffFilesMock.mockResolvedValue([]);

      renderHook(() =>
        useFilesLoader({
          ...defaultParams,
          startupFilePath: "nonexistent.ts",
        })
      );

      await waitFor(() => {
        expect(mockSelectFile).toHaveBeenCalledWith(null);
      });
    });

    it("ignores startupFilePath when repo is empty", async () => {
      renderHook(() =>
        useFilesLoader({
          ...defaultParams,
          repo: "",
          startupFilePath: "src/app.ts",
        })
      );

      await waitFor(() => {
        // Should select first file, not match by startupFilePath
        expect(mockSelectFile).toHaveBeenCalledWith(mockFilesResponse[0]);
      });
    });
  });

  describe("error handling", () => {
    it("reports error on fetch failure", async () => {
      const error = new Error("Network error");
      getDiffFilesMock.mockRejectedValue(error);

      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Network error");
      });
    });

    it("handles non-Error exceptions", async () => {
      getDiffFilesMock.mockRejectedValue(undefined);

      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Unexpected error");
      });
    });

    it("sets loading to false after error", async () => {
      getDiffFilesMock.mockRejectedValue(new Error("Failed"));

      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setLoadingFiles",
          value: false,
        });
      });
    });

    it("sets appReady even on error", async () => {
      getDiffFilesMock.mockRejectedValue(new Error("Failed"));

      renderHook(() => useFilesLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetAppReady).toHaveBeenCalledWith(true);
      });
    });
  });

  describe("cleanup and abort", () => {
    it("aborts request on unmount", async () => {
      let aborted = false;
      getDiffFilesMock.mockImplementation(
        (_repo, _base, _head, options) =>
          new Promise((_, reject) => {
            options?.signal?.addEventListener("abort", () => {
              aborted = true;
              reject(new Error("aborted"));
            });
          })
      );

      const { unmount } = renderHook(() => useFilesLoader(defaultParams));

      unmount();

      await waitFor(() => {
        expect(aborted).toBe(true);
      });
    });

    it("does not update state after unmount", async () => {
      let resolveFetch: (value: DiffFile[]) => void;
      getDiffFilesMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      const { unmount } = renderHook(() => useFilesLoader(defaultParams));

      unmount();
      mockSelectFile.mockClear();

      await act(async () => {
        resolveFetch!(mockFilesResponse);
      });

      await new Promise((r) => setTimeout(r, 10));

      expect(mockSelectFile).not.toHaveBeenCalled();
    });
  });

  describe("dependency changes", () => {
    it("refetches when baseRef changes", async () => {
      const { rerender } = renderHook(
        ({ baseRef }) => useFilesLoader({ ...defaultParams, baseRef }),
        { initialProps: { baseRef: "main" } }
      );

      await waitFor(() => {
        expect(getDiffFilesMock).toHaveBeenCalledTimes(1);
      });

      rerender({ baseRef: "develop" });

      await waitFor(() => {
        expect(getDiffFilesMock).toHaveBeenCalledTimes(2);
      });
    });

    it("refetches when headRef changes", async () => {
      const { rerender } = renderHook(
        ({ headRef }) => useFilesLoader({ ...defaultParams, headRef }),
        { initialProps: { headRef: "feature" } }
      );

      await waitFor(() => {
        expect(getDiffFilesMock).toHaveBeenCalledTimes(1);
      });

      rerender({ headRef: "hotfix" });

      await waitFor(() => {
        expect(getDiffFilesMock).toHaveBeenCalledTimes(2);
      });
    });

    it("refetches when refreshToken changes", async () => {
      const { rerender } = renderHook(
        ({ token }) =>
          useFilesLoader({ ...defaultParams, refreshToken: token }),
        { initialProps: { token: 0 } }
      );

      await waitFor(() => {
        expect(getDiffFilesMock).toHaveBeenCalledTimes(1);
      });

      rerender({ token: 1 });

      await waitFor(() => {
        expect(getDiffFilesMock).toHaveBeenCalledTimes(2);
      });
    });
  });
});
