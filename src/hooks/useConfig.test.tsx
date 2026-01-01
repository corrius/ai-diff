import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useConfig } from "./useConfig";

vi.mock("../utils/telemetry", () => ({
  reportError: vi.fn(),
}));

describe("useConfig", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("initial state", () => {
    it("starts with commentsEnabled as false", () => {
      const getConfig = vi.fn(
        () => new Promise<{ commentsEnabled: boolean }>(() => {})
      ); // Never resolves

      const { result } = renderHook(() => useConfig(getConfig));

      expect(result.current.commentsEnabled).toBe(false);
    });
  });

  describe("loading config", () => {
    it("calls getConfig on mount", async () => {
      const getConfig = vi.fn().mockResolvedValue({ commentsEnabled: true });

      renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(getConfig).toHaveBeenCalledTimes(1);
      });
    });

    it("passes abort signal to getConfig", async () => {
      const getConfig = vi.fn().mockResolvedValue({ commentsEnabled: true });

      renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(getConfig).toHaveBeenCalledWith(
          expect.objectContaining({
            signal: expect.any(AbortSignal),
          })
        );
      });
    });

    it("sets commentsEnabled to true when config returns true", async () => {
      const getConfig = vi.fn().mockResolvedValue({ commentsEnabled: true });

      const { result } = renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(result.current.commentsEnabled).toBe(true);
      });
    });

    it("sets commentsEnabled to false when config returns false", async () => {
      const getConfig = vi.fn().mockResolvedValue({ commentsEnabled: false });

      const { result } = renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(result.current.commentsEnabled).toBe(false);
      });
    });

    it("converts truthy values to boolean", async () => {
      const getConfig = vi.fn().mockResolvedValue({ commentsEnabled: "1" });

      const { result } = renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(result.current.commentsEnabled).toBe(true);
      });
    });

    it("converts falsy values to boolean", async () => {
      const getConfig = vi.fn().mockResolvedValue({ commentsEnabled: "" });

      const { result } = renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(result.current.commentsEnabled).toBe(false);
      });
    });
  });

  describe("error handling", () => {
    it("sets commentsEnabled to false on error", async () => {
      const getConfig = vi.fn().mockRejectedValue(new Error("Network error"));

      const { result } = renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(result.current.commentsEnabled).toBe(false);
      });
    });

    it("reports error via telemetry", async () => {
      const { reportError } = await import("../utils/telemetry");
      const error = new Error("Config load failed");
      const getConfig = vi.fn().mockRejectedValue(error);

      renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(reportError).toHaveBeenCalledWith(error, "config.load");
      });
    });

    it("silently handles abort errors", async () => {
      const { reportError } = await import("../utils/telemetry");
      const abortError = new Error("Request aborted");
      const getConfig = vi.fn().mockRejectedValue(abortError);

      renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(reportError).not.toHaveBeenCalled();
      });
    });
  });

  describe("cleanup", () => {
    it("aborts request on unmount", async () => {
      let aborted = false;
      const getConfig = vi.fn().mockImplementation(
        (options) =>
          new Promise((_, reject) => {
            options?.signal?.addEventListener("abort", () => {
              aborted = true;
              reject(new Error("Request aborted"));
            });
          })
      );

      const { unmount } = renderHook(() => useConfig(getConfig));

      unmount();

      await waitFor(() => {
        expect(aborted).toBe(true);
      });
    });

    it("does not update state after unmount", async () => {
      let resolveConfig: (value: { commentsEnabled: boolean }) => void;
      const getConfig = vi.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveConfig = resolve;
          })
      );

      const { result, unmount } = renderHook(() => useConfig(getConfig));

      unmount();

      // Resolve after unmount
      resolveConfig!({ commentsEnabled: true });

      // Wait a tick
      await new Promise((r) => setTimeout(r, 0));

      // State should still be false (initial value)
      expect(result.current.commentsEnabled).toBe(false);
    });
  });

  describe("getConfig dependency", () => {
    it("refetches when getConfig changes", async () => {
      const getConfig1 = vi.fn().mockResolvedValue({ commentsEnabled: true });
      const getConfig2 = vi.fn().mockResolvedValue({ commentsEnabled: false });

      const { result, rerender } = renderHook(
        ({ getConfig }) => useConfig(getConfig),
        { initialProps: { getConfig: getConfig1 } }
      );

      await waitFor(() => {
        expect(result.current.commentsEnabled).toBe(true);
      });

      rerender({ getConfig: getConfig2 });

      await waitFor(() => {
        expect(getConfig2).toHaveBeenCalled();
        expect(result.current.commentsEnabled).toBe(false);
      });
    });
  });

  describe("edge cases", () => {
    it("handles undefined commentsEnabled", async () => {
      const getConfig = vi.fn().mockResolvedValue({});

      const { result } = renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(result.current.commentsEnabled).toBe(false);
      });
    });

    it("handles null commentsEnabled", async () => {
      const getConfig = vi.fn().mockResolvedValue({ commentsEnabled: null });

      const { result } = renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(result.current.commentsEnabled).toBe(false);
      });
    });

    it("handles numeric commentsEnabled", async () => {
      const getConfig = vi.fn().mockResolvedValue({ commentsEnabled: 1 });

      const { result } = renderHook(() => useConfig(getConfig));

      await waitFor(() => {
        expect(result.current.commentsEnabled).toBe(true);
      });
    });
  });
});
