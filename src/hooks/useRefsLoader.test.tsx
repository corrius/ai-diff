import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useRefsLoader } from "./useRefsLoader";

vi.mock("../api/client", () => ({
  getRefs: vi.fn(),
}));

describe("useRefsLoader", () => {
  const mockSetBranches = vi.fn();
  const mockSetHeadRef = vi.fn();
  const mockSetBaseRef = vi.fn();
  const mockOnError = vi.fn();
  const mockOnClearError = vi.fn();

  const defaultParams = {
    enabled: true,
    repo: "/test/repo",
    refreshToken: 0,
    setBranches: mockSetBranches,
    setHeadRef: mockSetHeadRef,
    setBaseRef: mockSetBaseRef,
    onError: mockOnError,
    onClearError: mockOnClearError,
  };

  const mockRefsResponse = {
    branches: ["main", "develop", "feature/test"],
    head: "feature/test",
    defaultBase: "main",
  };

  let getRefsMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    const client = await import("../api/client");
    getRefsMock = client.getRefs as ReturnType<typeof vi.fn>;
    getRefsMock.mockResolvedValue(mockRefsResponse);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("loading conditions", () => {
    it("does nothing when disabled", () => {
      renderHook(() => useRefsLoader({ ...defaultParams, enabled: false }));

      expect(getRefsMock).not.toHaveBeenCalled();
    });

    it("loads refs when enabled", async () => {
      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(getRefsMock).toHaveBeenCalledWith(
          "/test/repo",
          expect.objectContaining({ signal: expect.any(AbortSignal) })
        );
      });
    });
  });

  describe("successful loading", () => {
    it("sets branches from response", async () => {
      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetBranches).toHaveBeenCalledWith([
          "main",
          "develop",
          "feature/test",
        ]);
      });
    });

    it("sets headRef from response when prev is empty", async () => {
      mockSetHeadRef.mockImplementation((fn) => {
        if (typeof fn === "function") {
          fn("");
        }
      });

      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetHeadRef).toHaveBeenCalled();
      });

      // Get the setter function that was passed
      const setterFn = mockSetHeadRef.mock.calls[0][0];
      expect(typeof setterFn).toBe("function");

      // Test with empty prev
      expect(setterFn("")).toBe("feature/test");
    });

    it("sets headRef from response when prev is HEAD", async () => {
      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetHeadRef).toHaveBeenCalled();
      });

      const setterFn = mockSetHeadRef.mock.calls[0][0];
      expect(setterFn("HEAD")).toBe("feature/test");
    });

    it("preserves existing headRef when not default", async () => {
      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetHeadRef).toHaveBeenCalled();
      });

      const setterFn = mockSetHeadRef.mock.calls[0][0];
      expect(setterFn("custom-branch")).toBe("custom-branch");
    });

    it("falls back to HEAD when response has no head", async () => {
      getRefsMock.mockResolvedValue({
        ...mockRefsResponse,
        head: "",
      });

      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetHeadRef).toHaveBeenCalled();
      });

      const setterFn = mockSetHeadRef.mock.calls[0][0];
      expect(setterFn("")).toBe("HEAD");
    });

    it("sets baseRef from response when empty", async () => {
      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetBaseRef).toHaveBeenCalled();
      });

      const setterFn = mockSetBaseRef.mock.calls[0][0];
      expect(setterFn("")).toBe("main");
    });

    it("preserves existing baseRef", async () => {
      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetBaseRef).toHaveBeenCalled();
      });

      const setterFn = mockSetBaseRef.mock.calls[0][0];
      expect(setterFn("existing-base")).toBe("existing-base");
    });

    it("uses default when response has no defaultBase", async () => {
      getRefsMock.mockResolvedValue({
        ...mockRefsResponse,
        defaultBase: "",
      });

      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetBaseRef).toHaveBeenCalled();
      });

      const setterFn = mockSetBaseRef.mock.calls[0][0];
      // Falls back to DEFAULT_BASE_REF which is "main"
      expect(setterFn("")).toBe("main");
    });

    it("clears error on success", async () => {
      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnClearError).toHaveBeenCalled();
      });
    });
  });

  describe("error handling", () => {
    it("reports error on fetch failure", async () => {
      const error = new Error("Network error");
      getRefsMock.mockRejectedValue(error);

      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Network error");
      });
    });

    it("handles non-Error exceptions", async () => {
      getRefsMock.mockRejectedValue(null);

      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Unexpected error");
      });
    });

    it("does not call setters on error", async () => {
      getRefsMock.mockRejectedValue(new Error("Failed"));

      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled();
      });

      expect(mockSetBranches).not.toHaveBeenCalled();
    });
  });

  describe("cleanup and abort", () => {
    it("aborts request on unmount", async () => {
      let aborted = false;
      getRefsMock.mockImplementation(
        (_repo, options) =>
          new Promise((_, reject) => {
            options?.signal?.addEventListener("abort", () => {
              aborted = true;
              reject(new Error("aborted"));
            });
          })
      );

      const { unmount } = renderHook(() => useRefsLoader(defaultParams));

      unmount();

      await waitFor(() => {
        expect(aborted).toBe(true);
      });
    });

    it("does not update state after unmount", async () => {
      let resolveFetch: (value: typeof mockRefsResponse) => void;
      getRefsMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      const { unmount } = renderHook(() => useRefsLoader(defaultParams));

      unmount();
      mockSetBranches.mockClear();

      await act(async () => {
        resolveFetch!(mockRefsResponse);
      });

      await new Promise((r) => setTimeout(r, 10));

      expect(mockSetBranches).not.toHaveBeenCalled();
    });
  });

  describe("dependency changes", () => {
    it("refetches when repo changes", async () => {
      const { rerender } = renderHook(
        ({ repo }) => useRefsLoader({ ...defaultParams, repo }),
        { initialProps: { repo: "/test/repo" } }
      );

      await waitFor(() => {
        expect(getRefsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ repo: "/other/repo" });

      await waitFor(() => {
        expect(getRefsMock).toHaveBeenCalledTimes(2);
      });
    });

    it("refetches when refreshToken changes", async () => {
      const { rerender } = renderHook(
        ({ token }) =>
          useRefsLoader({ ...defaultParams, refreshToken: token }),
        { initialProps: { token: 0 } }
      );

      await waitFor(() => {
        expect(getRefsMock).toHaveBeenCalledTimes(1);
      });

      rerender({ token: 1 });

      await waitFor(() => {
        expect(getRefsMock).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe("edge cases", () => {
    it("handles empty branches array", async () => {
      getRefsMock.mockResolvedValue({
        branches: [],
        head: "main",
        defaultBase: "main",
      });

      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetBranches).toHaveBeenCalledWith([]);
      });
    });

    it("handles null/undefined in response fields", async () => {
      getRefsMock.mockResolvedValue({
        branches: ["main"],
        head: null,
        defaultBase: undefined,
      });

      renderHook(() => useRefsLoader(defaultParams));

      await waitFor(() => {
        expect(mockSetBranches).toHaveBeenCalledWith(["main"]);
      });
    });
  });
});
