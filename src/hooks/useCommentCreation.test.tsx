import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useCommentCreation } from "./useCommentCreation";
import { COMMENT_SIDE } from "../types";
import type { CommentThread } from "../types";

vi.mock("../utils/telemetry", () => ({
  reportError: vi.fn(),
}));

const createMockComment = (overrides: Partial<CommentThread> = {}): CommentThread => ({
  id: "saved-id-123",
  base: "main",
  head: "HEAD",
  file: "src/app.ts",
  side: COMMENT_SIDE.Additions,
  line: 42,
  author: "TestUser",
  body: "Test comment",
  createdAt: "2025-01-01T12:00:00Z",
  ...overrides,
});

describe("useCommentCreation", () => {
  const defaultParams = {
    commentsActive: true,
    repo: "/test/repo",
    commentBase: "main",
    commentHead: "HEAD",
    commentFilePath: "src/app.ts",
    draftLine: { line: 42, side: COMMENT_SIDE.Additions },
    draftBody: "Test comment body",
    author: "TestAuthor",
    getOptimisticId: vi.fn(() => "optimistic-123"),
    addComment: vi.fn(),
    getComments: vi.fn(),
    dispatchComment: vi.fn(),
    onError: vi.fn(),
    onClearError: vi.fn(),
    getErrorMessage: vi.fn((err: unknown) =>
      err instanceof Error ? err.message : "Unknown error"
    ),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    defaultParams.addComment.mockResolvedValue(createMockComment());
    defaultParams.getComments.mockResolvedValue({ threads: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("initial state", () => {
    it("returns createComment function and savingComment state", () => {
      const { result } = renderHook(() => useCommentCreation(defaultParams));

      expect(typeof result.current.createComment).toBe("function");
      expect(result.current.savingComment).toBe(false);
    });
  });

  describe("createComment", () => {
    it("does nothing when comments are not active", async () => {
      const { result } = renderHook(() =>
        useCommentCreation({ ...defaultParams, commentsActive: false })
      );

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.addComment).not.toHaveBeenCalled();
    });

    it("does nothing when commentFilePath is empty", async () => {
      const { result } = renderHook(() =>
        useCommentCreation({ ...defaultParams, commentFilePath: undefined })
      );

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.addComment).not.toHaveBeenCalled();
    });

    it("does nothing when draftLine is null", async () => {
      const { result } = renderHook(() =>
        useCommentCreation({ ...defaultParams, draftLine: null })
      );

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.addComment).not.toHaveBeenCalled();
    });

    it("does nothing when draftBody is empty", async () => {
      const { result } = renderHook(() =>
        useCommentCreation({ ...defaultParams, draftBody: "   " })
      );

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.addComment).not.toHaveBeenCalled();
    });

    it("creates optimistic comment immediately", async () => {
      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        result.current.createComment();
        // Let microtasks run
        await Promise.resolve();
      });

      expect(defaultParams.dispatchComment).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "addComment",
          comment: expect.objectContaining({
            id: "optimistic-123",
            pending: true,
          }),
        })
      );
    });

    it("calls addComment with correct payload", async () => {
      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.addComment).toHaveBeenCalledWith(
        {
          repo: "/test/repo",
          base: "main",
          head: "HEAD",
          file: "src/app.ts",
          side: "additions",
          line: 42,
          body: "Test comment body",
          author: "TestAuthor",
        },
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });

    it("replaces optimistic comment with saved comment", async () => {
      const savedComment = createMockComment({ id: "real-saved-id" });
      defaultParams.addComment.mockResolvedValue(savedComment);

      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.dispatchComment).toHaveBeenCalledWith({
        type: "replaceComment",
        tempId: "optimistic-123",
        comment: savedComment,
      });
    });

    it("clears draft after successful save", async () => {
      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.dispatchComment).toHaveBeenCalledWith({
        type: "setDraftLine",
        line: null,
      });
      expect(defaultParams.dispatchComment).toHaveBeenCalledWith({
        type: "setDraftBody",
        body: "",
      });
    });

    it("clears error before saving", async () => {
      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.onClearError).toHaveBeenCalled();
    });

    it("sets savingComment to true while saving", async () => {
      let resolveAdd: (value: CommentThread) => void;
      defaultParams.addComment.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveAdd = resolve;
          })
      );

      const { result } = renderHook(() => useCommentCreation(defaultParams));

      act(() => {
        result.current.createComment();
      });

      await waitFor(() => {
        expect(result.current.savingComment).toBe(true);
      });

      await act(async () => {
        resolveAdd!(createMockComment());
      });

      await waitFor(() => {
        expect(result.current.savingComment).toBe(false);
      });
    });

    it("prevents concurrent saves", async () => {
      let resolveFirst: () => void;
      defaultParams.addComment.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFirst = () => resolve(createMockComment());
          })
      );

      const { result } = renderHook(() => useCommentCreation(defaultParams));

      // Start first save
      act(() => {
        result.current.createComment();
      });

      // Try to start second save
      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.onError).toHaveBeenCalledWith(
        "A comment save is already in progress. Please wait."
      );

      // Resolve first save
      await act(async () => {
        resolveFirst!();
      });
    });
  });

  describe("error handling", () => {
    it("removes optimistic comment on error", async () => {
      defaultParams.addComment.mockRejectedValue(new Error("Network error"));

      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.dispatchComment).toHaveBeenCalledWith({
        type: "removeComment",
        id: "optimistic-123",
      });
    });

    it("calls onError with error message", async () => {
      defaultParams.addComment.mockRejectedValue(new Error("Server error"));

      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.onError).toHaveBeenCalledWith("Server error");
    });

    it("silently handles abort errors", async () => {
      defaultParams.addComment.mockRejectedValue(new Error("Request aborted"));

      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.onError).not.toHaveBeenCalled();
      expect(defaultParams.dispatchComment).toHaveBeenCalledWith({
        type: "removeComment",
        id: "optimistic-123",
      });
    });

    it("handles invalid response from server", async () => {
      defaultParams.addComment.mockRejectedValue(
        new Error("Invalid API response (add-comment)")
      );

      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.onError).toHaveBeenCalledWith(
        "Invalid API response (add-comment)"
      );
    });

    it("handles getComments refresh error gracefully", async () => {
      defaultParams.getComments.mockRejectedValue(new Error("Refresh failed"));

      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.onError).toHaveBeenCalledWith(
        "Comment saved, but refresh failed: Refresh failed"
      );
    });
  });

  describe("cleanup", () => {
    it("aborts pending requests on unmount", async () => {
      let aborted = false;
      defaultParams.addComment.mockImplementation(
        (_payload, options) =>
          new Promise((_, reject) => {
            options?.signal?.addEventListener("abort", () => {
              aborted = true;
              reject(new Error("Request aborted"));
            });
          })
      );

      const { result, unmount } = renderHook(() =>
        useCommentCreation(defaultParams)
      );

      act(() => {
        result.current.createComment();
      });

      unmount();

      await waitFor(() => {
        expect(aborted).toBe(true);
      });
    });
  });

  describe("comment refresh", () => {
    it("refreshes comments after successful save", async () => {
      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.getComments).toHaveBeenCalledWith(
        "/test/repo",
        "main",
        "HEAD",
        "src/app.ts",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });

    it("dispatches setComments with refreshed data", async () => {
      const threads = [createMockComment({ id: "1" }), createMockComment({ id: "2" })];
      defaultParams.getComments.mockResolvedValue({ threads });

      const { result } = renderHook(() => useCommentCreation(defaultParams));

      await act(async () => {
        await result.current.createComment();
      });

      expect(defaultParams.dispatchComment).toHaveBeenCalledWith({
        type: "setComments",
        comments: threads,
      });
    });
  });
});
