import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { usePatchLoader } from "./usePatchLoader";
import type { DiffFile } from "../types";

vi.mock("../api/client", () => ({
  getDiffFile: vi.fn(),
}));

vi.mock("../utils/patch", () => ({
  normalizePatch: vi.fn((patch: string) => `normalized:${patch}`),
}));

describe("usePatchLoader", () => {
  const mockDispatchDiff = vi.fn();
  const mockOnError = vi.fn();
  const mockOnClearError = vi.fn();
  const mockFile: DiffFile = {
    path: "src/app.ts",
    status: "M",
  };

  const defaultParams = {
    enabled: true,
    repoLoaded: true,
    repo: "/test/repo",
    baseRef: "main",
    headRef: "feature",
    refreshToken: 0,
    selectedFile: mockFile,
    dispatchDiff: mockDispatchDiff,
    onError: mockOnError,
    onClearError: mockOnClearError,
  };

  let getDiffFileMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    const client = await import("../api/client");
    getDiffFileMock = client.getDiffFile as ReturnType<typeof vi.fn>;
    getDiffFileMock.mockResolvedValue({ patch: "mock patch content" });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("loading conditions", () => {
    it("does nothing when disabled", async () => {
      renderHook(() => usePatchLoader({ ...defaultParams, enabled: false }));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setPatch",
          patch: "",
        });
      });
      expect(getDiffFileMock).not.toHaveBeenCalled();
    });

    it("does nothing when repo not loaded", () => {
      renderHook(() =>
        usePatchLoader({ ...defaultParams, repoLoaded: false })
      );

      expect(getDiffFileMock).not.toHaveBeenCalled();
    });

    it("clears patch when no selected file", async () => {
      renderHook(() =>
        usePatchLoader({ ...defaultParams, selectedFile: null })
      );

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setPatch",
          patch: "",
        });
      });
      expect(getDiffFileMock).not.toHaveBeenCalled();
    });

    it("clears patch when selected file has no path", async () => {
      const fileWithoutPath = { ...mockFile, path: "" };
      renderHook(() =>
        usePatchLoader({ ...defaultParams, selectedFile: fileWithoutPath as DiffFile })
      );

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setPatch",
          patch: "",
        });
      });
      expect(getDiffFileMock).not.toHaveBeenCalled();
    });
  });

  describe("successful loading", () => {
    it("calls getDiffFile with correct parameters", async () => {
      renderHook(() => usePatchLoader(defaultParams));

      await waitFor(() => {
        expect(getDiffFileMock).toHaveBeenCalledWith(
          "/test/repo",
          "main",
          "feature",
          "src/app.ts",
          expect.objectContaining({ signal: expect.any(AbortSignal) })
        );
      });
    });

    it("sets loading state during fetch", async () => {
      let resolveFetch: (value: { patch: string }) => void;
      getDiffFileMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      renderHook(() => usePatchLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setLoadingPatch",
          value: true,
        });
      });

      await act(async () => {
        resolveFetch!({ patch: "test" });
      });

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setLoadingPatch",
          value: false,
        });
      });
    });

    it("normalizes and sets patch on success", async () => {
      getDiffFileMock.mockResolvedValue({ patch: "raw patch" });

      renderHook(() => usePatchLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setPatch",
          patch: "normalized:raw patch",
        });
      });
    });

    it("handles empty patch from API", async () => {
      getDiffFileMock.mockResolvedValue({ patch: "" });

      renderHook(() => usePatchLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setPatch",
          patch: "normalized:",
        });
      });
    });

    it("handles null patch from API", async () => {
      getDiffFileMock.mockResolvedValue({ patch: null });

      renderHook(() => usePatchLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setPatch",
          patch: "normalized:",
        });
      });
    });

    it("clears error on success", async () => {
      renderHook(() => usePatchLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnClearError).toHaveBeenCalled();
      });
    });
  });

  describe("error handling", () => {
    it("reports error on fetch failure", async () => {
      const error = new Error("Network error");
      getDiffFileMock.mockRejectedValue(error);

      renderHook(() => usePatchLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Network error");
      });
    });

    it("handles non-Error exceptions", async () => {
      getDiffFileMock.mockRejectedValue("string error");

      renderHook(() => usePatchLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Unexpected error");
      });
    });

    it("sets loading to false after error", async () => {
      getDiffFileMock.mockRejectedValue(new Error("Failed"));

      renderHook(() => usePatchLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchDiff).toHaveBeenCalledWith({
          type: "setLoadingPatch",
          value: false,
        });
      });
    });
  });

  describe("cleanup and abort", () => {
    it("aborts request on unmount", async () => {
      let aborted = false;
      getDiffFileMock.mockImplementation(
        (_repo, _base, _head, _path, options) =>
          new Promise((_, reject) => {
            options?.signal?.addEventListener("abort", () => {
              aborted = true;
              reject(new Error("aborted"));
            });
          })
      );

      const { unmount } = renderHook(() => usePatchLoader(defaultParams));

      unmount();

      await waitFor(() => {
        expect(aborted).toBe(true);
      });
    });

    it("does not update state after unmount", async () => {
      let resolveFetch: (value: { patch: string }) => void;
      getDiffFileMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      const { unmount } = renderHook(() => usePatchLoader(defaultParams));

      unmount();
      mockDispatchDiff.mockClear();

      await act(async () => {
        resolveFetch!({ patch: "test" });
      });

      await new Promise((r) => setTimeout(r, 10));

      // Should not dispatch after unmount
      expect(
        mockDispatchDiff.mock.calls.filter(
          (call) => call[0].type === "setPatch" && call[0].patch !== ""
        )
      ).toHaveLength(0);
    });
  });

  describe("dependency changes", () => {
    it("refetches when selectedFile changes", async () => {
      const { rerender } = renderHook(
        ({ file }) => usePatchLoader({ ...defaultParams, selectedFile: file }),
        { initialProps: { file: mockFile } }
      );

      await waitFor(() => {
        expect(getDiffFileMock).toHaveBeenCalledTimes(1);
      });

      const newFile: DiffFile = { ...mockFile, path: "src/new.ts" };
      rerender({ file: newFile });

      await waitFor(() => {
        expect(getDiffFileMock).toHaveBeenCalledTimes(2);
      });
    });

    it("refetches when baseRef changes", async () => {
      const { rerender } = renderHook(
        ({ baseRef }) => usePatchLoader({ ...defaultParams, baseRef }),
        { initialProps: { baseRef: "main" } }
      );

      await waitFor(() => {
        expect(getDiffFileMock).toHaveBeenCalledTimes(1);
      });

      rerender({ baseRef: "develop" });

      await waitFor(() => {
        expect(getDiffFileMock).toHaveBeenCalledTimes(2);
      });
    });

    it("refetches when refreshToken changes", async () => {
      const { rerender } = renderHook(
        ({ token }) =>
          usePatchLoader({ ...defaultParams, refreshToken: token }),
        { initialProps: { token: 0 } }
      );

      await waitFor(() => {
        expect(getDiffFileMock).toHaveBeenCalledTimes(1);
      });

      rerender({ token: 1 });

      await waitFor(() => {
        expect(getDiffFileMock).toHaveBeenCalledTimes(2);
      });
    });
  });
});
