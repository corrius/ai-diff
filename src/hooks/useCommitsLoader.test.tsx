import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useCommitsLoader } from "./useCommitsLoader";
import type { Commit } from "../types";

vi.mock("../api/client", () => ({
  getCommits: vi.fn(),
}));

describe("useCommitsLoader", () => {
  const mockSetCommits = vi.fn();
  const mockOnError = vi.fn();
  const mockOnClearError = vi.fn();

  const defaultParams = {
    enabled: true,
    repo: "/test/repo",
    reference: "main",
    refreshToken: 0,
    setCommits: mockSetCommits,
    onError: mockOnError,
    onClearError: mockOnClearError,
  };

  const createMockCommit = (sha: string): Commit => ({
    sha,
    subject: `Commit ${sha}`,
    date: "2025-01-01T12:00:00Z",
  });

  const mockCommitsResponse = {
    commits: [createMockCommit("abc123"), createMockCommit("def456")],
  };

  let getCommitsMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    const client = await import("../api/client");
    getCommitsMock = client.getCommits as ReturnType<typeof vi.fn>;
    getCommitsMock.mockResolvedValue(mockCommitsResponse);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("loading conditions", () => {
    it("does nothing when disabled", () => {
      renderHook(() => useCommitsLoader({ ...defaultParams, enabled: false }));

      expect(getCommitsMock).not.toHaveBeenCalled();
    });

    it("does nothing when reference is empty", () => {
      renderHook(() =>
        useCommitsLoader({ ...defaultParams, reference: "" })
      );

      expect(getCommitsMock).not.toHaveBeenCalled();
    });

    it("loads commits when enabled with reference", async () => {
      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalled();
      });
    });
  });

  describe("successful loading", () => {
    it("calls getCommits with correct parameters", async () => {
      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledWith(
          "/test/repo",
          "main",
          50,
          expect.objectContaining({ signal: expect.any(AbortSignal) })
        );
      });
    });

    it("sets commits from response", async () => {
      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetCommits).toHaveBeenCalledWith(mockCommitsResponse.commits);
      });
    });

    it("clears error on success", async () => {
      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnClearError).toHaveBeenCalled();
      });
    });

    it("handles empty commits array", async () => {
      getCommitsMock.mockResolvedValue({ commits: [] });

      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetCommits).toHaveBeenCalledWith([]);
      });
    });

    it("handles large number of commits", async () => {
      const manyCommits = Array.from({ length: 50 }, (_, i) =>
        createMockCommit(`sha${i}`)
      );
      getCommitsMock.mockResolvedValue({ commits: manyCommits });

      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetCommits).toHaveBeenCalledWith(manyCommits);
      });
    });
  });

  describe("error handling", () => {
    it("reports error on fetch failure", async () => {
      const error = new Error("Network error");
      getCommitsMock.mockRejectedValue(error);

      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Network error");
      });
    });

    it("handles non-Error exceptions", async () => {
      getCommitsMock.mockRejectedValue(123);

      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Unexpected error");
      });
    });

    it("does not call setCommits on error", async () => {
      getCommitsMock.mockRejectedValue(new Error("Failed"));

      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled();
      });

      expect(mockSetCommits).not.toHaveBeenCalled();
    });
  });

  describe("cleanup and abort", () => {
    it("aborts request on unmount", async () => {
      let aborted = false;
      getCommitsMock.mockImplementation(
        (_repo, _ref, _limit, options) =>
          new Promise((_, reject) => {
            options?.signal?.addEventListener("abort", () => {
              aborted = true;
              reject(new Error("aborted"));
            });
          })
      );

      const { unmount } = renderHook(() => useCommitsLoader(defaultParams));

      unmount();

      await waitFor(() => {
        expect(aborted).toBe(true);
      });
    });

    it("does not update state after unmount", async () => {
      let resolveFetch: (value: typeof mockCommitsResponse) => void;
      getCommitsMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      const { unmount } = renderHook(() => useCommitsLoader(defaultParams));

      unmount();
      mockSetCommits.mockClear();

      await act(async () => {
        resolveFetch!(mockCommitsResponse);
      });

      await new Promise((r) => setTimeout(r, 10));

      expect(mockSetCommits).not.toHaveBeenCalled();
    });
  });

  describe("dependency changes", () => {
    it("refetches when reference changes", async () => {
      const { rerender } = renderHook(
        ({ reference }) => useCommitsLoader({ ...defaultParams, reference }),
        { initialProps: { reference: "main" } }
      );

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ reference: "develop" });

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledTimes(2);
      });
    });

    it("refetches when repo changes", async () => {
      const { rerender } = renderHook(
        ({ repo }) => useCommitsLoader({ ...defaultParams, repo }),
        { initialProps: { repo: "/test/repo" } }
      );

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ repo: "/other/repo" });

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledTimes(2);
      });
    });

    it("refetches when refreshToken changes", async () => {
      const { rerender } = renderHook(
        ({ token }) =>
          useCommitsLoader({ ...defaultParams, refreshToken: token }),
        { initialProps: { token: 0 } }
      );

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ token: 1 });

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledTimes(2);
      });
    });

    it("stops loading when reference becomes empty", async () => {
      const { rerender } = renderHook(
        ({ reference }) => useCommitsLoader({ ...defaultParams, reference }),
        { initialProps: { reference: "main" } }
      );

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ reference: "" });

      // Should not make another call
      await new Promise((r) => setTimeout(r, 50));
      expect(getCommitsMock).toHaveBeenCalledTimes(1);
    });

    it("stops loading when disabled", async () => {
      const { rerender } = renderHook(
        ({ enabled }) => useCommitsLoader({ ...defaultParams, enabled }),
        { initialProps: { enabled: true } }
      );

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ enabled: false });

      // Changing other deps should not trigger fetch
      await new Promise((r) => setTimeout(r, 50));
      expect(getCommitsMock).toHaveBeenCalledTimes(1);
    });
  });

  describe("edge cases", () => {
    it("handles commits with special characters in subject", async () => {
      const specialCommit: Commit = {
        sha: "abc123",
        subject: 'Fix: handle "quotes" & <tags> properly',
        date: "2025-01-01T12:00:00Z",
      };
      getCommitsMock.mockResolvedValue({ commits: [specialCommit] });

      renderHook(() => useCommitsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetCommits).toHaveBeenCalledWith([specialCommit]);
      });
    });

    it("handles reference with special characters", async () => {
      renderHook(() =>
        useCommitsLoader({
          ...defaultParams,
          reference: "feature/JIRA-123",
        })
      );

      await waitFor(() => {
        expect(getCommitsMock).toHaveBeenCalledWith(
          "/test/repo",
          "feature/JIRA-123",
          50,
          expect.any(Object)
        );
      });
    });
  });
});
