import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useCommentsLoader } from "./useCommentsLoader";
import type { CommentThread } from "../types";
import { COMMENT_SIDE } from "../types";

vi.mock("../api/client", () => ({
  getComments: vi.fn(),
}));

describe("useCommentsLoader", () => {
  const mockDispatchComment = vi.fn();
  const mockOnError = vi.fn();
  const mockOnClearError = vi.fn();

  const createMockThread = (id: string): CommentThread => ({
    id,
    base: "main",
    head: "feature",
    file: "src/app.ts",
    side: COMMENT_SIDE.Additions,
    line: 42,
    author: "TestUser",
    body: "Test comment",
    createdAt: "2025-01-01T12:00:00Z",
  });

  const defaultParams = {
    enabled: true,
    repo: "/test/repo",
    base: "main",
    head: "feature",
    filePath: "src/app.ts",
    refreshToken: 0,
    dispatchComment: mockDispatchComment,
    onError: mockOnError,
    onClearError: mockOnClearError,
  };

  let getCommentsMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    const client = await import("../api/client");
    getCommentsMock = client.getComments as ReturnType<typeof vi.fn>;
    getCommentsMock.mockResolvedValue({ threads: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("loading conditions", () => {
    it("clears comments when disabled", async () => {
      renderHook(() =>
        useCommentsLoader({ ...defaultParams, enabled: false })
      );

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setComments",
          comments: [],
        });
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setLoadingComments",
          value: false,
        });
      });
      expect(getCommentsMock).not.toHaveBeenCalled();
    });

    it("clears comments when filePath is empty", async () => {
      renderHook(() =>
        useCommentsLoader({ ...defaultParams, filePath: "" })
      );

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setComments",
          comments: [],
        });
      });
      expect(getCommentsMock).not.toHaveBeenCalled();
    });

    it("does not clear again with same reset conditions", async () => {
      const { rerender } = renderHook(
        ({ enabled, filePath }) =>
          useCommentsLoader({ ...defaultParams, enabled, filePath }),
        { initialProps: { enabled: false, filePath: "" } }
      );

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setComments",
          comments: [],
        });
      });

      const clearCalls = mockDispatchComment.mock.calls.filter(
        (call) => call[0].type === "setComments"
      ).length;

      // Rerender with same conditions
      rerender({ enabled: false, filePath: "" });

      await new Promise((r) => setTimeout(r, 10));

      // Should not have additional clear calls
      const newClearCalls = mockDispatchComment.mock.calls.filter(
        (call) => call[0].type === "setComments"
      ).length;
      expect(newClearCalls).toBe(clearCalls);
    });

    it("clears again when reset conditions change", async () => {
      const { rerender } = renderHook(
        ({ enabled, filePath }) =>
          useCommentsLoader({ ...defaultParams, enabled, filePath }),
        { initialProps: { enabled: false, filePath: "" } }
      );

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setComments",
          comments: [],
        });
      });

      mockDispatchComment.mockClear();

      // Change filePath while still disabled
      rerender({ enabled: false, filePath: "other.ts" });

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setComments",
          comments: [],
        });
      });
    });
  });

  describe("successful loading", () => {
    it("calls getComments with correct parameters", async () => {
      renderHook(() => useCommentsLoader(defaultParams));

      await waitFor(() => {
        expect(getCommentsMock).toHaveBeenCalledWith(
          "/test/repo",
          "main",
          "feature",
          "src/app.ts",
          expect.objectContaining({ signal: expect.any(AbortSignal) })
        );
      });
    });

    it("sets loading state during fetch", async () => {
      let resolveFetch: (value: { threads: CommentThread[] }) => void;
      getCommentsMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      renderHook(() => useCommentsLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setLoadingComments",
          value: true,
        });
      });

      await act(async () => {
        resolveFetch!({ threads: [] });
      });

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setLoadingComments",
          value: false,
        });
      });
    });

    it("dispatches loaded comments", async () => {
      const threads = [createMockThread("1"), createMockThread("2")];
      getCommentsMock.mockResolvedValue({ threads });

      renderHook(() => useCommentsLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setComments",
          comments: threads,
        });
      });
    });

    it("clears error on success", async () => {
      renderHook(() => useCommentsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnClearError).toHaveBeenCalled();
      });
    });

    it("handles empty threads array", async () => {
      getCommentsMock.mockResolvedValue({ threads: [] });

      renderHook(() => useCommentsLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setComments",
          comments: [],
        });
      });
    });
  });

  describe("error handling", () => {
    it("reports error on fetch failure", async () => {
      const error = new Error("Network error");
      getCommentsMock.mockRejectedValue(error);

      renderHook(() => useCommentsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Network error");
      });
    });

    it("handles non-Error exceptions", async () => {
      getCommentsMock.mockRejectedValue({ message: "object error" });

      renderHook(() => useCommentsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Unexpected error");
      });
    });

    it("sets loading to false after error", async () => {
      getCommentsMock.mockRejectedValue(new Error("Failed"));

      renderHook(() => useCommentsLoader(defaultParams));

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setLoadingComments",
          value: false,
        });
      });
    });
  });

  describe("cleanup and abort", () => {
    it("aborts request on unmount", async () => {
      let aborted = false;
      getCommentsMock.mockImplementation(
        (_repo, _base, _head, _path, options) =>
          new Promise((_, reject) => {
            options?.signal?.addEventListener("abort", () => {
              aborted = true;
              reject(new Error("aborted"));
            });
          })
      );

      const { unmount } = renderHook(() => useCommentsLoader(defaultParams));

      unmount();

      await waitFor(() => {
        expect(aborted).toBe(true);
      });
    });

    it("does not dispatch after unmount", async () => {
      let resolveFetch: (value: { threads: CommentThread[] }) => void;
      getCommentsMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      const { unmount } = renderHook(() => useCommentsLoader(defaultParams));

      // Wait for loading to start
      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setLoadingComments",
          value: true,
        });
      });

      unmount();
      mockDispatchComment.mockClear();

      await act(async () => {
        resolveFetch!({ threads: [createMockThread("1")] });
      });

      await new Promise((r) => setTimeout(r, 10));

      // Should not dispatch setComments after unmount
      expect(
        mockDispatchComment.mock.calls.filter(
          (call) =>
            call[0].type === "setComments" && call[0].comments.length > 0
        )
      ).toHaveLength(0);
    });
  });

  describe("dependency changes", () => {
    it("refetches when filePath changes", async () => {
      const { rerender } = renderHook(
        ({ filePath }) =>
          useCommentsLoader({ ...defaultParams, filePath }),
        { initialProps: { filePath: "src/app.ts" } }
      );

      await waitFor(() => {
        expect(getCommentsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ filePath: "src/new.ts" });

      await waitFor(() => {
        expect(getCommentsMock).toHaveBeenCalledTimes(2);
      });
    });

    it("refetches when base changes", async () => {
      const { rerender } = renderHook(
        ({ base }) => useCommentsLoader({ ...defaultParams, base }),
        { initialProps: { base: "main" } }
      );

      await waitFor(() => {
        expect(getCommentsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ base: "develop" });

      await waitFor(() => {
        expect(getCommentsMock).toHaveBeenCalledTimes(2);
      });
    });

    it("refetches when refreshToken changes", async () => {
      const { rerender } = renderHook(
        ({ token }) =>
          useCommentsLoader({ ...defaultParams, refreshToken: token }),
        { initialProps: { token: 0 } }
      );

      await waitFor(() => {
        expect(getCommentsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ token: 1 });

      await waitFor(() => {
        expect(getCommentsMock).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe("reset key behavior", () => {
    it("resets resetKey when loading starts", async () => {
      const { rerender } = renderHook(
        ({ enabled, filePath }) =>
          useCommentsLoader({ ...defaultParams, enabled, filePath }),
        { initialProps: { enabled: false, filePath: "" } }
      );

      // First disabled state
      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalled();
      });

      mockDispatchComment.mockClear();

      // Enable and set filePath - should start loading
      rerender({ enabled: true, filePath: "src/app.ts" });

      await waitFor(() => {
        expect(getCommentsMock).toHaveBeenCalled();
      });

      // Disable again - should clear because resetKey was nullified
      mockDispatchComment.mockClear();
      rerender({ enabled: false, filePath: "" });

      await waitFor(() => {
        expect(mockDispatchComment).toHaveBeenCalledWith({
          type: "setComments",
          comments: [],
        });
      });
    });
  });
});
